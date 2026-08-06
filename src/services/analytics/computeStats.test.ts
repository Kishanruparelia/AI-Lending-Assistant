import { describe, expect, it } from 'vitest'
import type { TelemetryEvent } from '@/types/analytics'
import { computeDashboardStats } from './computeStats'

let counter = 0
function makeEvent(overrides: Partial<TelemetryEvent> = {}): TelemetryEvent {
  counter += 1
  return {
    id: `evt-${counter}`,
    conversationId: 'conv-1',
    messageId: `msg-${counter}`,
    timestamp: Date.now(),
    customerId: 'cust-001',
    questionText: 'What is my EMI?',
    intentLabel: 'EMI Amount Inquiry',
    route: 'tool-call',
    confidence: 0.9,
    retrievalTopScore: null,
    retrievalProviderId: null,
    latencyMs: 500,
    escalated: false,
    escalationReason: null,
    feedback: null,
    language: 'en',
    ...overrides,
  }
}

describe('computeDashboardStats — empty state', () => {
  it('returns sensible zero/null defaults with no events', () => {
    const stats = computeDashboardStats([], 0)
    expect(stats.totalMessages).toBe(0)
    expect(stats.avgResponseTimeMs).toBe(0)
    expect(stats.escalationRate).toBe(0)
    expect(stats.positiveFeedbackRate).toBeNull()
    expect(stats.retrievalAccuracy).toBeNull()
    expect(stats.mostCommonQuestions).toEqual([])
  })
})

describe('computeDashboardStats — basic aggregation', () => {
  it('averages response time across all events', () => {
    const stats = computeDashboardStats([makeEvent({ latencyMs: 400 }), makeEvent({ latencyMs: 600 })], 1)
    expect(stats.avgResponseTimeMs).toBe(500)
  })

  it('counts and rates escalations', () => {
    const stats = computeDashboardStats(
      [makeEvent({ escalated: true }), makeEvent({ escalated: true }), makeEvent({ escalated: false }), makeEvent({ escalated: false })],
      1,
    )
    expect(stats.escalationCount).toBe(2)
    expect(stats.escalationRate).toBe(0.5)
  })

  it('passes through the conversation count unchanged', () => {
    const stats = computeDashboardStats([makeEvent()], 7)
    expect(stats.totalConversations).toBe(7)
  })
})

describe('computeDashboardStats — feedback', () => {
  it('computes positive feedback rate only from rated turns', () => {
    const stats = computeDashboardStats(
      [makeEvent({ feedback: 'up' }), makeEvent({ feedback: 'up' }), makeEvent({ feedback: 'down' }), makeEvent({ feedback: null })],
      1,
    )
    expect(stats.feedbackUpCount).toBe(2)
    expect(stats.feedbackDownCount).toBe(1)
    expect(stats.positiveFeedbackRate).toBeCloseTo(2 / 3, 5)
  })

  it('is null, not zero, when nothing has been rated', () => {
    const stats = computeDashboardStats([makeEvent({ feedback: null })], 1)
    expect(stats.positiveFeedbackRate).toBeNull()
  })
})

describe('computeDashboardStats — most common questions', () => {
  it('groups by intent label and sorts descending', () => {
    const stats = computeDashboardStats(
      [
        makeEvent({ intentLabel: 'EMI Amount Inquiry' }),
        makeEvent({ intentLabel: 'EMI Amount Inquiry' }),
        makeEvent({ intentLabel: 'EMI Amount Inquiry' }),
        makeEvent({ intentLabel: 'KYC Update' }),
      ],
      1,
    )
    expect(stats.mostCommonQuestions[0]).toEqual({ label: 'EMI Amount Inquiry', count: 3 })
    expect(stats.mostCommonQuestions[1]).toEqual({ label: 'KYC Update', count: 1 })
  })
})

describe('computeDashboardStats — RAG retrieval accuracy (real proxy metric)', () => {
  it('is the share of KB/hybrid turns whose top score cleared the grounding threshold', () => {
    const stats = computeDashboardStats(
      [
        makeEvent({ route: 'knowledge-base', retrievalTopScore: 0.5 }), // clears threshold (0.12)
        makeEvent({ route: 'knowledge-base', retrievalTopScore: 0.5 }),
        makeEvent({ route: 'knowledge-base', retrievalTopScore: 0.01 }), // below threshold
        makeEvent({ route: 'tool-call', retrievalTopScore: null }), // not a KB turn, excluded
      ],
      1,
    )
    expect(stats.retrievalAccuracy).toBeCloseTo(2 / 3, 5)
  })

  it('is null when no turn used the knowledge base', () => {
    const stats = computeDashboardStats([makeEvent({ route: 'tool-call', retrievalTopScore: null })], 1)
    expect(stats.retrievalAccuracy).toBeNull()
  })
})

describe('computeDashboardStats — simulated hallucination estimate', () => {
  it('always stays within its documented illustrative bounds', () => {
    const highConfidence = computeDashboardStats(
      Array.from({ length: 5 }, () => makeEvent({ confidence: 0.95, escalated: false })),
      1,
    )
    const lowConfidence = computeDashboardStats(
      Array.from({ length: 5 }, () => makeEvent({ confidence: 0.2, escalated: false })),
      1,
    )
    for (const stats of [highConfidence, lowConfidence]) {
      expect(stats.estimatedHallucinationRate).toBeGreaterThanOrEqual(0.01)
      expect(stats.estimatedHallucinationRate).toBeLessThanOrEqual(0.08)
    }
    // Directionally, lower average confidence should never produce a *lower* illustrative estimate.
    expect(lowConfidence.estimatedHallucinationRate).toBeGreaterThanOrEqual(highConfidence.estimatedHallucinationRate)
  })
})
