import { describe, expect, it } from 'vitest'
import { classifyIntent } from './intentClassifier'

// The brief's own example customer questions — every one of these should resolve to a
// specific, correct intent. This is the single most important regression suite in the repo:
// if this drifts, the assistant's basic routing has broken.
describe('classifyIntent — brief example questions', () => {
  const cases: [string, string][] = [
    ['What is my EMI?', 'emi-amount'],
    ['How many EMIs are remaining?', 'emis-remaining'],
    ['Why was my loan application rejected?', 'loan-status'],
    ['How do I close my loan?', 'foreclosure'],
    ['How can I update my KYC?', 'kyc-update'],
    ['What documents are required?', 'documents-required'],
    ['When is my next payment due?', 'next-payment'],
    ['What is my outstanding balance?', 'outstanding-balance'],
    ['Can I increase my credit limit?', 'credit-limit'],
    ['What happens if I miss an EMI?', 'missed-emi'],
  ]

  for (const [question, expectedIntent] of cases) {
    it(`"${question}" -> ${expectedIntent}`, () => {
      const result = classifyIntent(question)
      expect(result.primary?.rule.id).toBe(expectedIntent)
    })
  }
})

describe('classifyIntent — Hindi phrasing', () => {
  const cases: [string, string][] = [
    ['मेरी ईएमआई कितनी है?', 'emi-amount'],
    ['मेरा लोन बकाया कितना है?', 'outstanding-balance'],
    ['केवाईसी अपडेट कैसे करें?', 'kyc-update'],
    ['मेरा आवेदन क्यों अस्वीकार हुआ?', 'loan-status'],
  ]

  for (const [question, expectedIntent] of cases) {
    it(`"${question}" -> ${expectedIntent}`, () => {
      expect(classifyIntent(question).primary?.rule.id).toBe(expectedIntent)
    })
  }
})

describe('classifyIntent — escalation and chitchat', () => {
  it('routes an explicit human request to the escalation intent', () => {
    expect(classifyIntent('I want to talk to a human agent').primary?.rule.id).toBe('human-request')
  })

  it('routes a greeting to chitchat', () => {
    expect(classifyIntent('Hi there').primary?.rule.id).toBe('greeting')
  })

  it('routes thanks to chitchat', () => {
    expect(classifyIntent('Thanks, that helps!').primary?.rule.id).toBe('thanks')
  })
})

describe('classifyIntent — compound questions', () => {
  it('recognizes a strong second intent alongside the primary one', () => {
    const result = classifyIntent('What is my EMI and what is my outstanding balance?')
    expect(result.primary?.rule.id).toBe('emi-amount')
    expect(result.secondary?.rule.id).toBe('outstanding-balance')
  })
})

describe('classifyIntent — no match', () => {
  it('returns a null primary for text with no meaningful phrase overlap', () => {
    const result = classifyIntent('asdkj qwoeiu random gibberish')
    expect(result.primary).toBeNull()
  })
})

describe('classifyIntent — coreference-adjacent phrasing', () => {
  it('recognizes "pay it early" as a foreclosure intent even without the word "loan"', () => {
    // This is the exact phrase produced by coreference resolution splicing memory into the
    // text (see coreference.test.ts) — it must classify correctly on its own.
    expect(classifyIntent('Can I pay it early? (regarding emi)').primary?.rule.id).toBe('foreclosure')
  })
})
