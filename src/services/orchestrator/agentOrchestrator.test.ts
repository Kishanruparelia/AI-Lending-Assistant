import { describe, expect, it } from 'vitest'
import type { TopicMemory } from '@/types/chat'
import { orchestrate } from './agentOrchestrator'

const emptyMemory: TopicMemory = { lastIntentId: null, lastEntity: null, lastLoanQuestion: null }

function ask(userText: string, customerId: string, memory: TopicMemory = emptyMemory, language: 'en' | 'hi' = 'en') {
  // Deliberately omitting the onToken callback skips the artificial per-word streaming
  // delay in the Simulated provider, so these integration tests run at real API-latency
  // speed only, not streaming speed. Retrieval provider is fixed to 'tfidf' — it's instant
  // and deterministic, unlike 'embeddings', which needs a real model download and is
  // exercised separately (see embeddingProvider.test.ts) with the model mocked out.
  return orchestrate({ userText, customerId, memory, language, providerId: 'simulated', retrievalProviderId: 'tfidf' })
}

describe('orchestrate — tool-call route (EMI)', () => {
  it('answers with the real, math-consistent EMI for the persona', async () => {
    const result = await ask('What is my EMI?', 'cust-001')
    expect(result.meta.route).toBe('tool-call')
    expect(result.content).toContain('₹14,475')
    expect(result.content).toContain('9 of 24')
    expect(result.meta.escalationOffered).toBe(false)
    expect(result.meta.confidence).toBeGreaterThan(0.6)
  })

  it('logs the specific tool that was called', async () => {
    const result = await ask('What is my EMI?', 'cust-001')
    expect(result.meta.toolCalls.map((t) => t.name)).toEqual(['getEMI'])
    expect(result.meta.toolCalls[0].ok).toBe(true)
  })

  it('updates conversation memory with the resolved topic', async () => {
    const result = await ask('What is my EMI?', 'cust-001')
    expect(result.updatedMemory.lastEntity).toBe('emi')
    expect(result.updatedMemory.lastIntentId).toBe('emi-amount')
  })
})

describe('orchestrate — coreference across turns', () => {
  it('resolves "it" in a follow-up using memory from the previous turn', async () => {
    const first = await ask('What is my EMI?', 'cust-001')
    const second = await ask('Can I pay it early?', 'cust-001', first.updatedMemory)

    expect(second.meta.route).toBe('hybrid')
    expect(second.meta.intent).toBe('foreclosure')
    // Rohit has paid 9/24 EMIs — below the 12-EMI foreclosure threshold.
    expect(second.content).toContain('not yet eligible')
  })
})

describe('orchestrate — hybrid foreclosure eligibility, by persona', () => {
  it('says eligible for a persona who has paid enough EMIs (Vikram: 30/36)', async () => {
    const result = await ask('How do I close my loan?', 'cust-003')
    expect(result.content).toContain('eligible')
    expect(result.content).not.toContain('not yet eligible')
    expect(result.meta.escalationOffered).toBe(false)
  })

  it('says not yet eligible for a persona who has not (Rohit: 9/24)', async () => {
    const result = await ask('How do I close my loan?', 'cust-001')
    expect(result.content).toContain('not yet eligible')
  })

  it('blocks foreclosure and escalates for a persona who is overdue (Anjali)', async () => {
    const result = await ask('How do I close my loan?', 'cust-002')
    expect(result.meta.escalationOffered).toBe(true)
    expect(result.meta.escalationReason).toBe('compliance-sensitive')
    expect(result.content).toMatch(/cleared first|overdue/i)
  })

  it('cites the Loan Closure Policy as a source for every persona', async () => {
    for (const customerId of ['cust-001', 'cust-002', 'cust-003']) {
      const result = await ask('How do I close my loan?', customerId)
      expect(result.meta.sources.some((s) => s.docId === 'doc-foreclosure')).toBe(true)
    }
  })
})

describe('orchestrate — rejected application (Sana)', () => {
  it('surfaces the real rejection reason with no formatting artifacts', async () => {
    const result = await ask('Why was my loan application rejected?', 'cust-004')
    expect(result.content).toContain('not approved')
    expect(result.content).toContain('Debt-to-income ratio')
    expect(result.content).not.toMatch(/\.\./) // regression check for a double-period bug fixed during development
  })
})

describe('orchestrate — escalation and chitchat routes', () => {
  it('routes an explicit human request straight to escalation', async () => {
    const result = await ask('I want to talk to a human agent please', 'cust-001')
    expect(result.meta.route).toBe('escalation')
    expect(result.meta.escalationOffered).toBe(true)
    expect(result.meta.escalationReason).toBe('explicit-request')
  })

  it('greets by first name only, not full name', async () => {
    const result = await ask('Hi there!', 'cust-001')
    expect(result.meta.route).toBe('chitchat')
    expect(result.content).toContain('Rohit')
    expect(result.content).not.toContain('Rohit Sharma')
  })

  it('handles an unmatched message as a low-confidence clarification, not a crash', async () => {
    const result = await ask('asdkj qwoeiu random gibberish', 'cust-001')
    expect(result.meta.route).toBe('clarification')
    expect(result.meta.escalationOffered).toBe(true)
    expect(result.meta.escalationReason).toBe('low-confidence')
  })
})

describe('orchestrate — knowledge-base route', () => {
  it('grounds a policy question in real cited sources', async () => {
    // "How do I update my KYC?" has no meaningful secondary-intent overlap with any
    // tool-call intent, so it's a clean example of a pure (non-hybrid) KB route — unlike
    // "What happens if I miss an EMI?", which legitimately also triggers a weak secondary
    // "emi-amount" match (shared vocabulary: "emi") and correctly becomes 'hybrid'.
    const result = await ask('How do I update my KYC?', 'cust-001')
    expect(result.meta.route).toBe('knowledge-base')
    expect(result.meta.sources.length).toBeGreaterThan(0)
    expect(result.meta.sources[0].docId).toBe('doc-kyc')
  })
})

describe('orchestrate — Hindi language', () => {
  it('understands a Hindi-typed question and answers correctly in Hindi', async () => {
    const result = await ask('मेरी ईएमआई कितनी है?', 'cust-001', emptyMemory, 'hi')
    expect(result.meta.intent).toBe('emi-amount')
    expect(result.content).toContain('₹14,475')
    expect(result.content).toMatch(/[ऀ-ॿ]/) // response is actually in Devanagari, not just English with a Hindi label
  })
})

describe('orchestrate — every turn produces a usable workflow trace', () => {
  it('always starts with thinking and ends with responding', async () => {
    const result = await ask('What is my EMI?', 'cust-001')
    expect(result.meta.workflow[0].stage).toBe('thinking')
    expect(result.meta.workflow.at(-1)?.stage).toBe('responding')
  })

  it('every confidence score is within [0, 1]', async () => {
    const questions = ['What is my EMI?', 'How do I close my loan?', 'gibberish nonsense', 'Hi']
    for (const q of questions) {
      const result = await ask(q, 'cust-001')
      expect(result.meta.confidence).toBeGreaterThanOrEqual(0)
      expect(result.meta.confidence).toBeLessThanOrEqual(1)
    }
  })
})
