import { tfidfProvider } from './tfidfProvider'
import { embeddingProvider } from './embeddingProvider'
import type { RetrievalProvider, RetrievalProviderId } from './types'

const PROVIDERS: Record<RetrievalProviderId, RetrievalProvider> = {
  tfidf: tfidfProvider,
  embeddings: embeddingProvider,
}

export function getRetrievalProvider(id: RetrievalProviderId): RetrievalProvider {
  return PROVIDERS[id]
}

export { tfidfProvider, embeddingProvider }
export type { RetrievalProvider, RetrievalProviderId, RetrievalStatus, RetrievalLoadState } from './types'
