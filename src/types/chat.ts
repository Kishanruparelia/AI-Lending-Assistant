import type { RetrievedChunk } from './knowledge'

export type MessageRole = 'user' | 'assistant' | 'system'

export type ResponseRoute = 'knowledge-base' | 'tool-call' | 'hybrid' | 'escalation' | 'clarification' | 'chitchat'

export type WorkflowStage = 'thinking' | 'searching-kb' | 'calling-api' | 'escalating' | 'composing' | 'responding'

export interface WorkflowStep {
  stage: WorkflowStage
  label: string
  detail?: string
  durationMs: number
}

export interface ToolCallTrace {
  name: string
  label: string
  args: Record<string, unknown>
  result: unknown
  latencyMs: number
  ok: boolean
}

export interface SourceCitation {
  docId: string
  title: string
  version: string
  heading: string
  similarity: number
}

export type EscalationReason =
  | 'low-confidence'
  | 'frustration-detected'
  | 'explicit-request'
  | 'compliance-sensitive'
  | 'no-data-found'
  | null

export interface AssistantMeta {
  route: ResponseRoute
  intent: string
  intentLabel: string
  confidence: number
  confidenceFactors: { label: string; value: number; weight: number }[]
  sources: SourceCitation[]
  toolCalls: ToolCallTrace[]
  workflow: WorkflowStep[]
  followUps: string[]
  escalationOffered: boolean
  escalationReason: EscalationReason
  latencyMs: number
  retrievedChunks?: RetrievedChunk[]
  /** Which retrieval provider produced `sources`/`retrievedChunks` — stored per-message
   * (rather than read from the live settings toggle) so history stays correct even if the
   * user switches providers mid-session. 'tfidf' | 'embeddings', typed loosely here to avoid
   * a chat-types -> rag-services import; see services/rag/types.ts for the real union. */
  retrievalProviderId?: string
}

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  createdAt: number
  meta?: AssistantMeta
  feedback?: 'up' | 'down' | null
  streaming?: boolean
  isEscalationHandoff?: boolean
}

export type AppLanguage = 'en' | 'hi'

export interface TopicMemory {
  lastIntentId: string | null
  lastEntity: string | null
  lastLoanQuestion: string | null
}

export interface Conversation {
  id: string
  title: string
  customerId: string
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
  memory: TopicMemory
  escalated: boolean
  language: AppLanguage
}
