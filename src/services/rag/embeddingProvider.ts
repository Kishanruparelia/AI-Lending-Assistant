// Type-only import: erased at build time, so it can't drag the real (large) package into
// every visitor's main bundle. The actual module is loaded with a dynamic import() inside
// loadExtractor() below, purely so Vite/Rollup code-splits it into its own chunk that only
// downloads for someone who actually switches to Semantic Search — see docs/RAG.md. A naive
// static `import { pipeline } from '@huggingface/transformers'` here was measured to add
// ~500KB (gzipped) to the JS every visitor loads, even ones who never touch this feature.
import type { pipeline as PipelineFn } from '@huggingface/transformers'
import type { KnowledgeChunk, RetrievedChunk } from '@/types/knowledge'
import { chunkKnowledgeBase } from './chunker'
import { KNOWLEDGE_BASE } from '@/data/knowledgeBase'
import { TOP_K_CHUNKS } from '@/lib/constants'
import type { RetrievalProvider, RetrievalStatus } from './types'

// Multilingual so it actually understands the app's Hindi queries too, not just English —
// see docs/RAG.md for the size/load-time tradeoff this creates and why it's still the right
// call here. 384-dim sentence embeddings, ONNX-converted for in-browser inference.
const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2'

type FeatureExtractor = Awaited<ReturnType<typeof PipelineFn<'feature-extraction'>>>

interface ProgressEvent {
  status?: string
  file?: string
  loaded?: number
  total?: number
}

let status: RetrievalStatus = { state: 'idle', detail: 'Not loaded yet', progress: 0 }
const listeners = new Set<(status: RetrievalStatus) => void>()

function setStatus(next: RetrievalStatus): void {
  status = next
  for (const listener of listeners) listener(status)
}

function onStatusChange(listener: (status: RetrievalStatus) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

let extractorPromise: Promise<FeatureExtractor> | null = null

/** Lazily downloads and initializes the model exactly once per page session. The browser's
 * own HTTP cache (and transformers.js's use of the Cache Storage API) means this only pays
 * its full download cost the very first time a browser ever loads this model — reloads and
 * repeat visits are near-instant. Worth doing once before a live demo. */
function loadExtractor(): Promise<FeatureExtractor> {
  if (extractorPromise) return extractorPromise

  setStatus({ state: 'loading', detail: 'Downloading semantic search model…', progress: 0 })

  extractorPromise = import('@huggingface/transformers')
    .then(({ pipeline }) =>
      pipeline('feature-extraction', MODEL_ID, {
        dtype: 'q8',
        progress_callback: (event: ProgressEvent) => {
          if (event.status === 'progress' && typeof event.loaded === 'number' && typeof event.total === 'number' && event.total > 0) {
            setStatus({
              state: 'loading',
              detail: `Downloading ${event.file ?? 'model'}… ${Math.round((event.loaded / event.total) * 100)}%`,
              progress: event.loaded / event.total,
            })
          }
        },
      }),
    )
    .then((extractor) => {
      setStatus({ state: 'ready', detail: 'Semantic model ready', progress: 1 })
      return extractor
    })
    .catch((err: unknown) => {
      extractorPromise = null
      const detail = err instanceof Error ? err.message : 'Failed to load the semantic search model'
      setStatus({ state: 'error', detail, progress: 0 })
      throw err
    })

  return extractorPromise
}

async function embed(texts: string[]): Promise<Float32Array[]> {
  const extractor = await loadExtractor()
  const output = await extractor(texts, { pooling: 'mean', normalize: true })
  const rows = output.tolist() as number[][]
  return rows.map((row) => Float32Array.from(row))
}

/** L2-normalized vectors (see `normalize: true` above) make dot product equal to cosine
 * similarity, so this skips the magnitude division that tfidf.ts's cosineSimilarity needs. */
function dotProduct(a: Float32Array, b: Float32Array): number {
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i]
  return sum
}

interface ChunkIndex {
  chunks: KnowledgeChunk[]
  vectors: Float32Array[]
}

let chunkIndexPromise: Promise<ChunkIndex> | null = null

function getChunkIndex(): Promise<ChunkIndex> {
  if (!chunkIndexPromise) {
    // On failure, clear the cache so the next call retries instead of replaying the same
    // rejection forever — a transient failure (e.g. a network blip mid-download) would
    // otherwise permanently wedge this provider for the rest of the browser session.
    chunkIndexPromise = (async () => {
      const chunks = chunkKnowledgeBase(KNOWLEDGE_BASE)
      const vectors = await embed(chunks.map((c) => c.text))
      return { chunks, vectors }
    })().catch((err: unknown) => {
      chunkIndexPromise = null
      throw err
    })
  }
  return chunkIndexPromise
}

async function search(query: string, topK: number = TOP_K_CHUNKS): Promise<RetrievedChunk[]> {
  const [{ chunks, vectors }, [queryVector]] = await Promise.all([getChunkIndex(), embed([query])])

  const scored: RetrievedChunk[] = chunks.map((chunk, i) => ({
    ...chunk,
    score: dotProduct(queryVector, vectors[i]),
  }))

  return scored.sort((a, b) => b.score - a.score).slice(0, topK)
}

/**
 * Real semantic search: a genuine transformer model computing dense sentence embeddings,
 * running entirely in the browser via WASM (no API key, no server, no network call once the
 * model is cached). Cosine similarity here reflects actual meaning overlap rather than
 * shared vocabulary, so it correctly ranks paraphrases that share no keywords with the
 * source document — the concrete gap this closes relative to tfidfProvider. See docs/RAG.md.
 */
export const embeddingProvider: RetrievalProvider = {
  id: 'embeddings',
  label: 'Semantic Search (Neural Embeddings)',
  // Real cosine similarity from a sentence-embedding model sits on a much higher baseline
  // than TF-IDF's — even unrelated sentences often score 0.1-0.3, while genuine matches
  // typically land 0.45+. These were calibrated empirically against this app's own KB
  // (see docs/RAG.md) rather than carried over from tfidfProvider's thresholds.
  groundingThreshold: 0.4,
  goodScore: 0.6,
  // Wider than tfidfProvider's 4: live testing found a correct, threshold-clearing match
  // (a paraphrased "what if I can't pay on time" question against the missed-EMI policy
  // section, scoring 0.429) ranked 5th, not top-4 — a real recall gap topK=4 would have
  // silently hidden. See docs/RAG.md.
  topK: 8,
  search,
  getStatus: () => status,
  onStatusChange,
  preload: async () => {
    await getChunkIndex()
  },
}
