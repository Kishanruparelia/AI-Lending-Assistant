import { describe, expect, it } from 'vitest'
import { computeConfidence } from './confidence'

describe('computeConfidence — special-cased routes', () => {
  it('is always high for chitchat, regardless of other inputs', () => {
    const result = computeConfidence({
      route: 'chitchat',
      intentMatchStrength: 0,
      retrievalTopScore: null,
      toolOutcome: 'not-applicable',
      isFrustrated: true,
    })
    expect(result.confidence).toBe(0.95)
  })

  it('is confidence-neutral for an explicit escalation request', () => {
    const result = computeConfidence({
      route: 'escalation',
      intentMatchStrength: 0,
      retrievalTopScore: null,
      toolOutcome: 'not-applicable',
      isFrustrated: false,
    })
    expect(result.confidence).toBe(0.5)
  })
})

describe('computeConfidence — tool-call route', () => {
  it('is 1.0 for a perfect intent match with all tool calls succeeding', () => {
    const result = computeConfidence({
      route: 'tool-call',
      intentMatchStrength: 1,
      retrievalTopScore: null,
      toolOutcome: 'all-ok',
      isFrustrated: false,
    })
    expect(result.confidence).toBe(1)
  })

  it('drops substantially when every tool call fails', () => {
    const ok = computeConfidence({ route: 'tool-call', intentMatchStrength: 1, retrievalTopScore: null, toolOutcome: 'all-ok', isFrustrated: false })
    const failed = computeConfidence({ route: 'tool-call', intentMatchStrength: 1, retrievalTopScore: null, toolOutcome: 'all-failed', isFrustrated: false })
    expect(failed.confidence).toBeLessThan(ok.confidence)
  })

  it('scores a partial tool failure between all-ok and all-failed', () => {
    const ok = computeConfidence({ route: 'tool-call', intentMatchStrength: 1, retrievalTopScore: null, toolOutcome: 'all-ok', isFrustrated: false })
    const partial = computeConfidence({ route: 'tool-call', intentMatchStrength: 1, retrievalTopScore: null, toolOutcome: 'partial', isFrustrated: false })
    const failed = computeConfidence({ route: 'tool-call', intentMatchStrength: 1, retrievalTopScore: null, toolOutcome: 'all-failed', isFrustrated: false })
    expect(partial.confidence).toBeLessThan(ok.confidence)
    expect(partial.confidence).toBeGreaterThan(failed.confidence)
  })
})

describe('computeConfidence — knowledge-base route', () => {
  it('is high when retrieval strength is at or above the "good" threshold', () => {
    const result = computeConfidence({
      route: 'knowledge-base',
      intentMatchStrength: 1,
      retrievalTopScore: 0.3, // matches RETRIEVAL_GOOD_SCORE in confidence.ts
      toolOutcome: 'not-applicable',
      isFrustrated: false,
    })
    expect(result.confidence).toBe(1)
  })

  it('is low when nothing was retrieved', () => {
    const result = computeConfidence({
      route: 'knowledge-base',
      intentMatchStrength: 0,
      retrievalTopScore: 0,
      toolOutcome: 'not-applicable',
      isFrustrated: false,
    })
    expect(result.confidence).toBeLessThan(0.3)
  })
})

describe('computeConfidence — frustration penalty', () => {
  it('subtracts a flat penalty from an otherwise-perfect score', () => {
    const calm = computeConfidence({ route: 'tool-call', intentMatchStrength: 1, retrievalTopScore: null, toolOutcome: 'all-ok', isFrustrated: false })
    const frustrated = computeConfidence({ route: 'tool-call', intentMatchStrength: 1, retrievalTopScore: null, toolOutcome: 'all-ok', isFrustrated: true })
    expect(calm.confidence - frustrated.confidence).toBeCloseTo(0.25, 5)
  })

  it('never goes below 0 even when the penalty would push it negative', () => {
    const result = computeConfidence({
      route: 'tool-call',
      intentMatchStrength: 0,
      retrievalTopScore: null,
      toolOutcome: 'all-failed',
      isFrustrated: true,
    })
    expect(result.confidence).toBeGreaterThanOrEqual(0)
  })

  it('includes a visible negative factor for the penalty, not a hidden adjustment', () => {
    const result = computeConfidence({
      route: 'tool-call',
      intentMatchStrength: 1,
      retrievalTopScore: null,
      toolOutcome: 'all-ok',
      isFrustrated: true,
    })
    const penaltyFactor = result.factors.find((f) => f.value < 0)
    expect(penaltyFactor).toBeDefined()
  })
})

describe('computeConfidence — always returns explainable factors', () => {
  it('returns at least one factor for every route', () => {
    const routes = ['tool-call', 'knowledge-base', 'hybrid', 'chitchat', 'escalation', 'clarification'] as const
    for (const route of routes) {
      const result = computeConfidence({ route, intentMatchStrength: 0.5, retrievalTopScore: 0.2, toolOutcome: 'partial', isFrustrated: false })
      expect(result.factors.length).toBeGreaterThan(0)
    }
  })
})
