import type { ResponseRoute } from '@/types/chat'

/** Fallback "fully confident" retrieval score, used only if a caller doesn't specify
 * retrievalGoodScore. TF-IDF and embedding scores sit on genuinely different scales (see
 * docs/RAG.md), so agentOrchestrator.ts always passes the active provider's own goodScore
 * explicitly — this constant only matters for callers (like older tests) that don't. */
const DEFAULT_RETRIEVAL_GOOD_SCORE = 0.3
const FRUSTRATION_PENALTY = 0.25

export type ToolOutcome = 'all-ok' | 'partial' | 'all-failed' | 'not-applicable'

export interface ConfidenceInput {
  route: ResponseRoute
  intentMatchStrength: number
  retrievalTopScore: number | null
  /** The active retrieval provider's "fully confident" score. Defaults to 0.3 (TF-IDF's
   * calibration) when omitted. */
  retrievalGoodScore?: number
  toolOutcome: ToolOutcome
  isFrustrated: boolean
}

export interface ConfidenceFactor {
  label: string
  value: number
  weight: number
}

export interface ConfidenceResult {
  confidence: number
  factors: ConfidenceFactor[]
}

/**
 * Confidence is a transparent weighted blend of three signals — how sure the intent
 * classifier was, how strong the best knowledge-base match was, and whether the backend
 * actually returned the customer data needed — with a flat penalty if the customer reads
 * as frustrated. Every factor that contributed is returned alongside the score so the UI's
 * "How I answered this" panel can show the exact math, not just a number. This is the
 * single gate the whole app uses to decide whether to offer a human handoff
 * (see ESCALATION_CONFIDENCE_THRESHOLD in lib/constants.ts).
 */
export function computeConfidence(input: ConfidenceInput): ConfidenceResult {
  if (input.route === 'chitchat') {
    return { confidence: 0.95, factors: [{ label: 'Casual greeting / closing — no grounding needed', value: 0.95, weight: 1 }] }
  }
  if (input.route === 'escalation') {
    return { confidence: 0.5, factors: [{ label: 'Customer explicitly asked for a human', value: 0.5, weight: 1 }] }
  }

  const factors: ConfidenceFactor[] = []
  let weightedSum = 0
  let totalWeight = 0

  const intentWeight = input.route === 'knowledge-base' ? 0.3 : input.route === 'tool-call' ? 0.35 : 0.25
  factors.push({ label: 'Intent classification strength', value: round(input.intentMatchStrength), weight: intentWeight })
  weightedSum += input.intentMatchStrength * intentWeight
  totalWeight += intentWeight

  if (input.retrievalTopScore !== null) {
    const goodScore = input.retrievalGoodScore ?? DEFAULT_RETRIEVAL_GOOD_SCORE
    const normalized = Math.min(1, input.retrievalTopScore / goodScore)
    const weight = input.route === 'hybrid' ? 0.35 : 0.65
    factors.push({ label: 'Knowledge base retrieval strength', value: round(normalized), weight })
    weightedSum += normalized * weight
    totalWeight += weight
  }

  if (input.toolOutcome !== 'not-applicable') {
    const value = input.toolOutcome === 'all-ok' ? 1 : input.toolOutcome === 'partial' ? 0.5 : 0
    const weight = input.route === 'hybrid' ? 0.4 : 0.65
    factors.push({ label: 'Backend data availability', value, weight })
    weightedSum += value * weight
    totalWeight += weight
  }

  let confidence = totalWeight > 0 ? weightedSum / totalWeight : 0.4

  if (input.isFrustrated) {
    factors.push({ label: 'Frustration signal detected (penalty)', value: -FRUSTRATION_PENALTY, weight: 1 })
    confidence -= FRUSTRATION_PENALTY
  }

  confidence = Math.max(0, Math.min(1, confidence))

  return { confidence: round(confidence), factors }
}

function round(n: number): number {
  return Math.round(n * 100) / 100
}
