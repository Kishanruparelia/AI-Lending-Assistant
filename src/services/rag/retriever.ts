import type { KnowledgeChunk, RetrievedChunk } from '@/types/knowledge'
import { KNOWLEDGE_BASE } from '@/data/knowledgeBase'
import { chunkKnowledgeBase } from './chunker'
import { buildTfidfIndex, cosineSimilarity, tokenize, vectorize, type SparseVector, type TfidfIndex } from './tfidf'
import { TOP_K_CHUNKS } from '@/lib/constants'

interface RetrieverState {
  chunks: KnowledgeChunk[]
  vectors: SparseVector[]
  tfidfIndex: TfidfIndex
}

let state: RetrieverState | null = null

/** Built once, lazily, from the whole knowledge base — this is the "vector store" (see docs/RAG.md). */
function getState(): RetrieverState {
  if (state) return state
  const chunks = chunkKnowledgeBase(KNOWLEDGE_BASE)
  const tokenized = chunks.map((c) => tokenize(c.text))
  const tfidfIndex = buildTfidfIndex(tokenized)
  const vectors = tokenized.map((tokens) => vectorize(tokens, tfidfIndex))
  state = { chunks, vectors, tfidfIndex }
  return state
}

/** Ranks every KB chunk against the query and returns the top K, regardless of score —
 * callers decide what counts as "grounded" (see RETRIEVAL_SIMILARITY_THRESHOLD). Returning
 * weak matches too lets the explainability panel show *why* confidence was low instead of
 * just an empty result. */
export function searchKnowledgeBase(query: string, topK: number = TOP_K_CHUNKS): RetrievedChunk[] {
  const { chunks, vectors, tfidfIndex } = getState()
  const queryVector = vectorize(tokenize(query), tfidfIndex)

  const scored: RetrievedChunk[] = chunks.map((chunk, i) => ({
    ...chunk,
    score: cosineSimilarity(queryVector, vectors[i]),
  }))

  return scored.sort((a, b) => b.score - a.score).slice(0, topK)
}
