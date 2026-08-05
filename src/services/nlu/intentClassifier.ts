import { tokenize } from '@/services/rag/tfidf'
import { INTENT_RULES, type IntentRule } from './intentRules'

export interface IntentMatch {
  rule: IntentRule
  score: number
  /** 0-1, how strongly the message matched relative to a "fully confident" match. Feeds confidence.ts. */
  matchStrength: number
  matchedPhrases: string[]
}

const FULL_CONFIDENCE_SCORE = 4 // a match this strong (in summed phrase-word-units) is treated as maximal certainty

function scoreRule(rule: IntentRule, textTokens: string[]): { score: number; matchedPhrases: string[] } {
  const tokenSet = new Set(textTokens)
  let score = 0
  const matchedPhrases: string[] = []
  const allPhrases = rule.phrasesHi ? [...rule.phrases, ...rule.phrasesHi] : rule.phrases
  for (const phrase of allPhrases) {
    const phraseTokens = tokenize(phrase)
    if (phraseTokens.length === 0) continue
    if (phraseTokens.every((t) => tokenSet.has(t))) {
      score += phraseTokens.length
      matchedPhrases.push(phrase)
    }
  }
  return { score, matchedPhrases }
}

export interface ClassificationResult {
  primary: IntentMatch | null
  secondary: IntentMatch | null
  all: IntentMatch[]
}

/**
 * Rule-based intent router: scores every intent by bag-of-words phrase overlap and returns
 * the best match(es). This is the one decision in the whole pipeline that a production system
 * might instead delegate to an LLM's own function-calling choice — it's kept as explicit,
 * auditable code here on purpose (see docs/ORCHESTRATOR.md: "deterministic brain, generative voice").
 */
export function classifyIntent(text: string): ClassificationResult {
  const textTokens = tokenize(text)
  const matches: IntentMatch[] = INTENT_RULES.map((rule) => {
    const { score, matchedPhrases } = scoreRule(rule, textTokens)
    return { rule, score, matchStrength: Math.min(1, score / FULL_CONFIDENCE_SCORE), matchedPhrases }
  })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score)

  if (matches.length === 0) {
    return { primary: null, secondary: null, all: [] }
  }

  const primary = matches[0]
  // A second intent only counts as "also asked" if it's a meaningfully strong match in its own
  // right, not just a stray keyword overlap — this is what lets "what's my EMI and when's it due"
  // trigger two tool calls instead of one.
  const secondary = matches[1] && matches[1].score >= Math.max(2, primary.score * 0.6) ? matches[1] : null

  return { primary, secondary, all: matches }
}
