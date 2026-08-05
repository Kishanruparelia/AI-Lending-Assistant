import type { TopicMemory } from '@/types/chat'
import { tokenize } from '@/services/rag/tfidf'

const PRONOUN_PATTERN = /\b(it|that|this|them|those|these|the same)\b/i
const SHORT_MESSAGE_TOKEN_LIMIT = 5

export interface CoreferenceResult {
  /** The text actually handed to the intent classifier & retriever — original text, optionally
   * augmented with the remembered topic so a pronoun-only follow-up still routes correctly. */
  resolvedText: string
  usedMemory: boolean
  resolvedEntity: string | null
}

/**
 * A full coreference-resolution model is overkill for a support bot where "it" almost always
 * means "the thing we were just discussing". So: if the message is short or leans on a pronoun,
 * and we have a remembered topic from the last turn, splice that topic's keyword into the text
 * before classification/retrieval run. It's a heuristic, not a parser — documented as such in
 * docs/ORCHESTRATOR.md — but it correctly handles the canonical "What's my EMI?" -> "Can I pay it
 * early?" case this project is built to demonstrate.
 */
export function resolveCoreference(userText: string, memory: TopicMemory): CoreferenceResult {
  if (!memory.lastEntity) {
    return { resolvedText: userText, usedMemory: false, resolvedEntity: null }
  }

  const hasPronoun = PRONOUN_PATTERN.test(userText)
  const isShort = tokenize(userText).length <= SHORT_MESSAGE_TOKEN_LIMIT

  if (hasPronoun || isShort) {
    return {
      resolvedText: `${userText} (regarding ${memory.lastEntity})`,
      usedMemory: true,
      resolvedEntity: memory.lastEntity,
    }
  }

  return { resolvedText: userText, usedMemory: false, resolvedEntity: null }
}
