import type { ResponseRoute } from './chat'

export interface TelemetryEvent {
  id: string
  conversationId: string
  messageId: string
  timestamp: number
  customerId: string
  questionText: string
  intentLabel: string
  route: ResponseRoute
  confidence: number
  retrievalTopScore: number | null
  /** Which retrieval provider produced retrievalTopScore — see AssistantMeta.retrievalProviderId. */
  retrievalProviderId: string | null
  latencyMs: number
  escalated: boolean
  escalationReason: string | null
  feedback: 'up' | 'down' | null
  language: 'en' | 'hi'
}

export interface FeedbackRecord {
  id: string
  conversationId: string
  messageId: string
  timestamp: number
  value: 'up' | 'down'
  questionText: string
  intentLabel: string
}
