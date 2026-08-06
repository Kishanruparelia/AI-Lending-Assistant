import type { TelemetryEvent } from '@/types/analytics'
import { getRetrievalProvider, type RetrievalProviderId } from '@/services/rag'

/** Events logged before per-message provider tracking existed (or with corrupted data) fall
 * back to TF-IDF's threshold, which was the only provider that existed at the time. */
function groundingThresholdFor(providerId: string | null): number {
  const id: RetrievalProviderId = providerId === 'embeddings' ? 'embeddings' : 'tfidf'
  return getRetrievalProvider(id).groundingThreshold
}

export interface CountedLabel {
  label: string
  count: number
}

export interface DashboardStats {
  totalConversations: number
  totalMessages: number
  avgResponseTimeMs: number
  escalationCount: number
  escalationRate: number
  feedbackUpCount: number
  feedbackDownCount: number
  feedbackGivenRate: number
  positiveFeedbackRate: number | null
  mostCommonQuestions: CountedLabel[]
  routeBreakdown: CountedLabel[]
  escalationReasonBreakdown: CountedLabel[]
  /** Real proxy metric: of the KB-grounded turns, what share cleared the grounding similarity threshold. */
  retrievalAccuracy: number | null
  /** Illustrative only — there is no human-labeled ground truth in this demo to measure hallucination
   * against, so this nudges off average confidence rather than being a real measurement. Always
   * shown in the UI with a "(simulated)" label; see docs/ADMIN_DASHBOARD.md. */
  estimatedHallucinationRate: number
}

function bucketCount(items: string[]): CountedLabel[] {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1)
  return [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
}

export function computeDashboardStats(events: TelemetryEvent[], conversationCount: number): DashboardStats {
  const totalMessages = events.length

  if (totalMessages === 0) {
    return {
      totalConversations: conversationCount,
      totalMessages: 0,
      avgResponseTimeMs: 0,
      escalationCount: 0,
      escalationRate: 0,
      feedbackUpCount: 0,
      feedbackDownCount: 0,
      feedbackGivenRate: 0,
      positiveFeedbackRate: null,
      mostCommonQuestions: [],
      routeBreakdown: [],
      escalationReasonBreakdown: [],
      retrievalAccuracy: null,
      estimatedHallucinationRate: 0.02,
    }
  }

  const avgResponseTimeMs = Math.round(events.reduce((sum, e) => sum + e.latencyMs, 0) / totalMessages)
  const escalated = events.filter((e) => e.escalated)
  const feedbackUp = events.filter((e) => e.feedback === 'up')
  const feedbackDown = events.filter((e) => e.feedback === 'down')
  const feedbackGiven = feedbackUp.length + feedbackDown.length

  const kbEvents = events.filter((e) => (e.route === 'knowledge-base' || e.route === 'hybrid') && e.retrievalTopScore !== null)
  const retrievalAccuracy =
    kbEvents.length === 0
      ? null
      : kbEvents.filter((e) => (e.retrievalTopScore ?? 0) >= groundingThresholdFor(e.retrievalProviderId)).length / kbEvents.length

  const groundedEvents = events.filter((e) => !e.escalated)
  const avgGroundedConfidence = groundedEvents.length
    ? groundedEvents.reduce((sum, e) => sum + e.confidence, 0) / groundedEvents.length
    : 0.7
  const estimatedHallucinationRate = Math.min(0.08, Math.max(0.01, 0.01 + (1 - avgGroundedConfidence) * 0.06))

  return {
    totalConversations: conversationCount,
    totalMessages,
    avgResponseTimeMs,
    escalationCount: escalated.length,
    escalationRate: escalated.length / totalMessages,
    feedbackUpCount: feedbackUp.length,
    feedbackDownCount: feedbackDown.length,
    feedbackGivenRate: feedbackGiven / totalMessages,
    positiveFeedbackRate: feedbackGiven === 0 ? null : feedbackUp.length / feedbackGiven,
    mostCommonQuestions: bucketCount(events.map((e) => e.intentLabel)).slice(0, 8),
    routeBreakdown: bucketCount(events.map((e) => e.route)),
    escalationReasonBreakdown: bucketCount(escalated.map((e) => e.escalationReason ?? 'unknown')),
    retrievalAccuracy,
    estimatedHallucinationRate,
  }
}
