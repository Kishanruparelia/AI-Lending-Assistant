import { describe, expect, it } from 'vitest'
import type { TopicMemory } from '@/types/chat'
import { resolveCoreference } from './coreference'

const noMemory: TopicMemory = { lastIntentId: null, lastEntity: null, lastLoanQuestion: null }
const emiMemory: TopicMemory = { lastIntentId: 'emi-amount', lastEntity: 'emi', lastLoanQuestion: 'What is my EMI?' }

describe('resolveCoreference', () => {
  it('leaves text unchanged when there is no remembered topic', () => {
    const result = resolveCoreference('Can I pay it early?', noMemory)
    expect(result.usedMemory).toBe(false)
    expect(result.resolvedText).toBe('Can I pay it early?')
  })

  it('splices the remembered topic into a pronoun-leaning follow-up', () => {
    const result = resolveCoreference('Can I pay it early?', emiMemory)
    expect(result.usedMemory).toBe(true)
    expect(result.resolvedEntity).toBe('emi')
    expect(result.resolvedText).toContain('emi')
  })

  it('splices the remembered topic into a short follow-up even without an explicit pronoun', () => {
    const result = resolveCoreference('why though?', emiMemory)
    expect(result.usedMemory).toBe(true)
  })

  it('leaves a long, self-contained question alone even with a remembered topic', () => {
    const standalone = 'Please explain the complete foreclosure process including charges and eligibility criteria'
    const result = resolveCoreference(standalone, emiMemory)
    expect(result.usedMemory).toBe(false)
    expect(result.resolvedText).toBe(standalone)
  })
})
