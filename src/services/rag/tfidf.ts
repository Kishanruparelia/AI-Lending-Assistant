/**
 * A small, dependency-free TF-IDF + cosine-similarity engine — the "semantic search" layer
 * for this project's RAG pipeline. It stands in for a real embedding model + vector database
 * (e.g. OpenAI/Voyage embeddings in pgvector or Pinecone) so the demo needs no API key and no
 * network call, while still doing genuine relevance ranking rather than a keyword `includes()`
 * check. See docs/RAG.md for the full walkthrough of why this is a reasonable stand-in and
 * where it would fall short in production.
 */

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'may', 'might', 'must', 'can', 'could',
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
  'this', 'that', 'these', 'those', 'and', 'or', 'but', 'if', 'then', 'so', 'of', 'at', 'by',
  'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after',
  'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under',
  'again', 'further', 'once', 'here', 'there', 'all', 'any', 'both', 'each', 'few', 'more',
  'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'than', 'too',
  'very', 'just', 'am', 'me', 'please', 'im',
])

// Domain terms where naive suffix-stripping would produce the wrong root (e.g. "status" -> "statu").
const STEM_EXCEPTIONS = new Set(['status', 'address', 'business', 'process', 'across'])

function normalize(token: string): string {
  if (STEM_EXCEPTIONS.has(token)) return token
  if (token.length > 4 && token.endsWith('ies')) return token.slice(0, -3) + 'y'
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1)
  return token
}

// Keeps Devanagari (U+0900-U+097F) alongside Latin/digits so Hindi-typed queries tokenize
// instead of being scrubbed to nothing — see intentRules.ts for the Hindi phrase lists this feeds.
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9%₹ऀ-ॿ\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1)
    .map(normalize)
    .filter((t) => !STOPWORDS.has(t))
}

export type SparseVector = Map<string, number>

function termFrequencies(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>()
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1)
  const max = Math.max(1, ...tf.values())
  for (const [term, count] of tf) tf.set(term, count / max)
  return tf
}

export interface TfidfIndex {
  idf: Map<string, number>
  documentCount: number
}

/** Smoothed IDF: log((N+1)/(df+1)) + 1, so every term keeps a small positive weight even if it appears everywhere. */
export function buildTfidfIndex(tokenizedDocs: string[][]): TfidfIndex {
  const documentFrequency = new Map<string, number>()
  for (const tokens of tokenizedDocs) {
    for (const term of new Set(tokens)) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1)
    }
  }
  const documentCount = tokenizedDocs.length
  const idf = new Map<string, number>()
  for (const [term, df] of documentFrequency) {
    idf.set(term, Math.log((documentCount + 1) / (df + 1)) + 1)
  }
  return { idf, documentCount }
}

export function vectorize(tokens: string[], index: TfidfIndex): SparseVector {
  const tf = termFrequencies(tokens)
  const vector: SparseVector = new Map()
  for (const [term, freq] of tf) {
    const weight = freq * (index.idf.get(term) ?? 0)
    if (weight > 0) vector.set(term, weight)
  }
  return vector
}

export function cosineSimilarity(a: SparseVector, b: SparseVector): number {
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a]
  let dot = 0
  for (const [term, weight] of smaller) {
    const other = larger.get(term)
    if (other) dot += weight * other
  }
  let magA = 0
  for (const w of a.values()) magA += w * w
  let magB = 0
  for (const w of b.values()) magB += w * w
  if (magA === 0 || magB === 0) return 0
  return dot / (Math.sqrt(magA) * Math.sqrt(magB))
}
