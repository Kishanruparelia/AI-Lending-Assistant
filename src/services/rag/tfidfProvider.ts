import { searchKnowledgeBase } from './retriever'
import { RETRIEVAL_SIMILARITY_THRESHOLD, TOP_K_CHUNKS } from '@/lib/constants'
import type { RetrievalProvider } from './types'

/** Wraps the existing synchronous TF-IDF retriever as a RetrievalProvider — see retriever.ts
 * and retriever.test.ts, which this deliberately leaves untouched. */
export const tfidfProvider: RetrievalProvider = {
  id: 'tfidf',
  label: 'Keyword Search (TF-IDF)',
  groundingThreshold: RETRIEVAL_SIMILARITY_THRESHOLD,
  goodScore: 0.3,
  topK: TOP_K_CHUNKS,
  async search(query, topK = TOP_K_CHUNKS) {
    return searchKnowledgeBase(query, topK)
  },
}
