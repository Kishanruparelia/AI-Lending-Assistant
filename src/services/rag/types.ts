import type { RetrievedChunk } from '@/types/knowledge'

export type RetrievalProviderId = 'tfidf' | 'embeddings'

export type RetrievalLoadState = 'idle' | 'loading' | 'ready' | 'error'

export interface RetrievalStatus {
  state: RetrievalLoadState
  detail: string
  /** 0-1 during 'loading' (model download progress); meaningless otherwise. */
  progress: number
}

/**
 * A retrieval provider is anything that can rank the knowledge base against a query and
 * return scored chunks — mirrors the pluggable LlmProvider pattern in services/llm/ (see
 * that module's docs/ORCHESTRATOR.md writeup for why this shape). Two implementations ship
 * here: TF-IDF (instant, zero-download, keyword-based) and real neural embeddings (a genuine
 * transformer model running in-browser, slower first load, actual semantic understanding).
 * Both are "real" RAG in the sense that matters for this project — deterministic ranking
 * code, not an LLM guessing what's relevant — they differ in *how* relevance is computed.
 * See docs/RAG.md.
 */
export interface RetrievalProvider {
  id: RetrievalProviderId
  label: string
  /** Cosine-similarity score at/above which a chunk counts as grounded evidence fed to the
   * LLM. The two providers' scores live on different scales (see docs/RAG.md), so this is
   * per-provider rather than a single global constant. */
  groundingThreshold: number
  /** Score treated as "fully confident" retrieval, for confidence.ts's normalization. */
  goodScore: number
  /** How many chunks agentOrchestrator.ts asks for by default. Per-provider (not a single
   * shared constant) because it was empirically tuned per provider — see docs/RAG.md's
   * "Real-world validation" section for the specific query that motivated embeddings' wider
   * value: a correct, threshold-clearing match that TF-IDF's topK (4) would have needed too,
   * but that only showed up at rank 5 for the embeddings ranking of that same query. */
  topK: number
  search(query: string, topK?: number): Promise<RetrievedChunk[]>
  getStatus?(): RetrievalStatus
  onStatusChange?(listener: (status: RetrievalStatus) => void): () => void
  /** Kicks off model loading without waiting on an actual search — lets the UI show a
   * progress bar the moment the user picks this provider, rather than during their first
   * real query. No-op for providers with nothing to preload. */
  preload?(): Promise<void>
}
