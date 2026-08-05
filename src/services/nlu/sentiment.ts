/**
 * Lightweight frustration/urgency detector used as one input to confidence scoring — a
 * frustrated customer should be offered a human sooner, even if the assistant is technically
 * able to answer. Keyword/pattern-based on purpose: cheap, deterministic, and easy to extend
 * with real transcript phrases once this were ever backed by real conversation logs.
 */

const FRUSTRATION_PHRASES = [
  'angry', 'frustrated', 'annoyed', 'annoying', 'ridiculous', 'unacceptable', 'useless',
  'worst', 'terrible', 'horrible', 'pathetic', 'scam', 'fraud', 'cheat', 'cheating',
  'harassing', 'harassment', 'again and again', 'every time', 'so many times', 'still not',
  'not working', 'not helpful', 'no one is helping', 'nobody is helping', 'waste of time',
  'fed up', 'sick of', 'done with', 'last time', 'final warning', 'legal action', 'complaint',
  'complain', 'disappointed', 'unhappy', 'upset',
]

const URGENCY_PHRASES = ['urgent', 'immediately', 'right now', 'asap', 'emergency', 'today itself']

export interface SentimentResult {
  isFrustrated: boolean
  isUrgent: boolean
  /** 0 (neutral) to 1 (strong frustration signal) */
  frustrationScore: number
  matchedSignals: string[]
}

function isShouting(text: string): boolean {
  const letters = text.replace(/[^a-zA-Z]/g, '')
  if (letters.length < 8) return false
  const upper = letters.replace(/[^A-Z]/g, '')
  return upper.length / letters.length > 0.7
}

export function analyzeSentiment(text: string): SentimentResult {
  const lower = text.toLowerCase()
  const matchedSignals: string[] = []

  for (const phrase of FRUSTRATION_PHRASES) {
    if (lower.includes(phrase)) matchedSignals.push(phrase)
  }

  const exclamationCount = (text.match(/!/g) ?? []).length
  if (exclamationCount >= 2) matchedSignals.push('multiple exclamation marks')
  if (isShouting(text)) matchedSignals.push('all-caps text')

  const isUrgent = URGENCY_PHRASES.some((p) => lower.includes(p))

  const frustrationScore = Math.min(1, matchedSignals.length / 3)
  const isFrustrated = frustrationScore >= 0.34

  return { isFrustrated, isUrgent, frustrationScore, matchedSignals }
}
