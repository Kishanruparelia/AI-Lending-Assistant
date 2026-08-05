import type { AppLanguage, EscalationReason, ResponseRoute } from '@/types/chat'
import type { RetrievedChunk } from '@/types/knowledge'

export interface ToolResultFact {
  toolName: string
  label: string
  data: unknown
}

export interface ToolFailureFact {
  toolName: string
  label: string
  error: string
}

/**
 * Everything the orchestrator has deterministically established for this turn: which facts
 * are known (from tools/RAG, never invented) and why. This is the ONLY thing an LLM provider
 * receives — it never sees raw customer records or the knowledge base directly, so it is
 * structurally unable to answer with anything not already vetted by the orchestrator.
 * See docs/ORCHESTRATOR.md ("deterministic brain, generative voice").
 */
export interface GroundingPackage {
  userText: string
  resolvedText: string
  intentId: string
  secondaryIntentId: string | null
  intentLabel: string
  route: ResponseRoute
  language: AppLanguage
  customerName: string
  toolFacts: ToolResultFact[]
  toolFailures: ToolFailureFact[]
  kbChunks: RetrievedChunk[]
  escalationOffered: boolean
  escalationReason: EscalationReason
  foreclosureNote?: string
}

export interface GenerateOptions {
  onToken?: (chunk: string) => void
  signal?: AbortSignal
}

export interface ProviderAvailability {
  available: boolean
  detail: string
  models?: string[]
}

export interface LlmProvider {
  id: 'simulated' | 'ollama'
  label: string
  generate(pkg: GroundingPackage, options?: GenerateOptions): Promise<string>
  checkAvailability?(): Promise<ProviderAvailability>
}
