/** Fixed "today" for the demo so seeded due dates (overdue/upcoming) stay deterministic. */
export const TODAY = '2026-08-05'

/** Below this confidence, the assistant offers a human handoff alongside its best-effort answer. */
export const ESCALATION_CONFIDENCE_THRESHOLD = 0.6

/** Minimum TF-IDF cosine similarity for a KB chunk to be considered "grounded" evidence. */
export const RETRIEVAL_SIMILARITY_THRESHOLD = 0.12

export const TOP_K_CHUNKS = 4
