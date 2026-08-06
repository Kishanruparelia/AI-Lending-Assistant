import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Mocks @huggingface/transformers entirely — this file tests *this project's* logic (cosine
 * ranking, caching, status transitions, retry-after-failure) against a fake, deterministic
 * embedding function, not the real model's semantic quality. Deliberately kept out of the
 * eval harness / CI-run model downloads; see docs/EVALUATION.md for why real-model behavior
 * is validated interactively instead.
 */

// A tiny hand-rolled "embedding": one dimension per topic keyword, weighted by how many
// times that topic's words appear (not just whether they appear), so a chunk that's
// substantively *about* a topic outscores one with a single passing mention — the same
// property a real embedding model has. Real semantic understanding isn't the point here —
// deterministic, inspectable ranking behavior is.
function countMatches(text: string, keywords: string[]): number {
  return keywords.reduce((count, kw) => count + text.split(kw).length - 1, 0)
}

function fakeEmbed(text: string): number[] {
  const lower = text.toLowerCase()
  const vec = [
    countMatches(lower, ['foreclosure', 'closure']),
    countMatches(lower, ['kyc', 'identity']),
    countMatches(lower, ['emi', 'payment']),
    0.1,
  ]
  const magnitude = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0))
  return magnitude === 0 ? vec : vec.map((v) => v / magnitude)
}

const mockExtractor = vi.fn(async (texts: string[]) => ({
  tolist: () => texts.map(fakeEmbed),
}))
const mockPipeline = vi.fn(async (..._args: unknown[]) => mockExtractor)

vi.mock('@huggingface/transformers', () => ({
  pipeline: (...args: unknown[]) => mockPipeline(...args),
}))

beforeEach(() => {
  vi.resetModules()
  mockPipeline.mockClear()
  mockExtractor.mockClear()
})

describe('embeddingProvider — lifecycle', () => {
  it('starts idle before anything is loaded', async () => {
    const { embeddingProvider } = await import('./embeddingProvider')
    expect(embeddingProvider.getStatus?.().state).toBe('idle')
  })

  it('preload() downloads the model once and ends ready', async () => {
    const { embeddingProvider } = await import('./embeddingProvider')
    await embeddingProvider.preload?.()
    expect(embeddingProvider.getStatus?.().state).toBe('ready')
    expect(mockPipeline).toHaveBeenCalledTimes(1)
  })

  it('reports a loading state before settling to ready', async () => {
    const { embeddingProvider } = await import('./embeddingProvider')
    const seenStates: string[] = []
    embeddingProvider.onStatusChange?.((s) => seenStates.push(s.state))
    await embeddingProvider.preload?.()
    expect(seenStates).toContain('loading')
    expect(seenStates.at(-1)).toBe('ready')
  })

  it('only ever loads the model once, no matter how many searches run', async () => {
    const { embeddingProvider } = await import('./embeddingProvider')
    await embeddingProvider.search('kyc')
    await embeddingProvider.search('foreclosure')
    await embeddingProvider.search('emi payment')
    expect(mockPipeline).toHaveBeenCalledTimes(1)
    // 1 batched call to embed every KB chunk + 1 call per query = 4.
    expect(mockExtractor).toHaveBeenCalledTimes(4)
  })
})

describe('embeddingProvider — retry after failure', () => {
  it('surfaces a failed load as the error state', async () => {
    mockPipeline.mockRejectedValueOnce(new Error('network down'))
    const { embeddingProvider } = await import('./embeddingProvider')
    await expect(embeddingProvider.preload?.()).rejects.toThrow('network down')
    expect(embeddingProvider.getStatus?.().state).toBe('error')
  })

  it('a transient failure does not permanently wedge the provider — the next call retries', async () => {
    mockPipeline.mockRejectedValueOnce(new Error('network down'))
    const { embeddingProvider } = await import('./embeddingProvider')
    await expect(embeddingProvider.preload?.()).rejects.toThrow()
    // Second attempt: the mock no longer rejects, so this should succeed rather than
    // replaying the same cached rejection.
    await embeddingProvider.preload?.()
    expect(embeddingProvider.getStatus?.().state).toBe('ready')
  })
})

describe('embeddingProvider — search ranking', () => {
  // Comparing *average* score for the on-topic doc against an unrelated doc, rather than
  // asserting an exact top-1 winner: with L2-normalized vectors, cosine similarity rewards
  // directional purity over raw keyword count, so one short, single-topic chunk can
  // legitimately out-rank a longer chunk that's substantively on-topic but touches other
  // subjects too — a real property of embeddings, not fixture noise. The averaged
  // comparison still proves the ranking captures genuine topical signal.
  async function avgScoreForDoc(query: string, docId: string) {
    const { embeddingProvider } = await import('./embeddingProvider')
    const results = await embeddingProvider.search(query, 50)
    const docResults = results.filter((r) => r.docId === docId)
    return docResults.reduce((sum, r) => sum + r.score, 0) / docResults.length
  }

  it('scores the foreclosure doc higher than an unrelated doc for a foreclosure query', async () => {
    const query = 'how do I close my loan through foreclosure'
    const foreclosureAvg = await avgScoreForDoc(query, 'doc-foreclosure')
    const unrelatedAvg = await avgScoreForDoc(query, 'doc-kyc')
    expect(foreclosureAvg).toBeGreaterThan(unrelatedAvg)
  })

  it('scores the KYC doc higher than an unrelated doc for a KYC query', async () => {
    const query = 'update my kyc identity documents'
    const kycAvg = await avgScoreForDoc(query, 'doc-kyc')
    const unrelatedAvg = await avgScoreForDoc(query, 'doc-foreclosure')
    expect(kycAvg).toBeGreaterThan(unrelatedAvg)
  })

  it('returns results sorted by descending score', async () => {
    const { embeddingProvider } = await import('./embeddingProvider')
    const results = await embeddingProvider.search('emi payment', 6)
    for (let i = 1; i < results.length; i++) {
      expect(results[i].score).toBeLessThanOrEqual(results[i - 1].score)
    }
  })

  it('respects the requested topK count', async () => {
    const { embeddingProvider } = await import('./embeddingProvider')
    expect(await embeddingProvider.search('loan', 2)).toHaveLength(2)
    expect(await embeddingProvider.search('loan', 5)).toHaveLength(5)
  })
})

describe('embeddingProvider — provider metadata', () => {
  it('is calibrated with its own (higher) thresholds, distinct from tfidf', async () => {
    const { embeddingProvider } = await import('./embeddingProvider')
    const { tfidfProvider } = await import('./tfidfProvider')
    expect(embeddingProvider.groundingThreshold).toBeGreaterThan(tfidfProvider.groundingThreshold)
    expect(embeddingProvider.goodScore).toBeGreaterThan(tfidfProvider.goodScore)
  })
})
