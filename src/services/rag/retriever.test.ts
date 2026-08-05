import { describe, expect, it } from 'vitest'
import { searchKnowledgeBase } from './retriever'

// These lock in the real retrieval behavior over the real 7-document knowledge base — if a
// future edit to the KB content or the tokenizer regresses retrieval quality for the brief's
// own example questions, this is what should catch it.
describe('searchKnowledgeBase', () => {
  it('surfaces the foreclosure policy in the top matches for a foreclosure-process question', () => {
    // The Charges doc's own "Foreclosure / Prepayment Charges" section is a legitimate,
    // closely-scored top match for this exact phrasing too (both are genuinely about
    // foreclosure) — asserting "in the top 3" rather than "is #1" reflects real, validated
    // ranking behavior instead of an arbitrary single-winner expectation.
    const results = searchKnowledgeBase('What is the foreclosure process?', 3)
    expect(results.some((r) => r.docId === 'doc-foreclosure')).toBe(true)
  })

  it('finds the KYC update section for a KYC question', () => {
    const [top] = searchKnowledgeBase('How do I update my KYC?', 3)
    expect(top.docId).toBe('doc-kyc')
    expect(top.heading).toMatch(/update/i)
  })

  it('finds the collections policy for a missed-EMI question', () => {
    const [top] = searchKnowledgeBase('What happens if I miss an EMI?', 3)
    expect(top.docId).toBe('doc-collections')
  })

  it('finds the FAQ credit-limit entry for a credit-limit question', () => {
    const [top] = searchKnowledgeBase('Can I increase my credit limit?', 3)
    expect(top.docId).toBe('doc-faq')
  })

  it('returns results sorted by descending score', () => {
    const results = searchKnowledgeBase('foreclosure charges eligibility', 5)
    for (let i = 1; i < results.length; i++) {
      expect(results[i].score).toBeLessThanOrEqual(results[i - 1].score)
    }
  })

  it('returns a near-zero top score for a query unrelated to anything in the corpus', () => {
    const [top] = searchKnowledgeBase('quantum astrophysics banana spaceship', 3)
    expect(top.score).toBeLessThan(0.05)
  })

  it('respects the requested topK count', () => {
    expect(searchKnowledgeBase('loan', 2)).toHaveLength(2)
    expect(searchKnowledgeBase('loan', 5)).toHaveLength(5)
  })
})
