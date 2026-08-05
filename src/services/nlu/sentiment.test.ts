import { describe, expect, it } from 'vitest'
import { analyzeSentiment } from './sentiment'

describe('analyzeSentiment', () => {
  it('does not flag a neutral, ordinary question as frustrated', () => {
    const result = analyzeSentiment('What is my EMI amount this month?')
    expect(result.isFrustrated).toBe(false)
  })

  it('flags a message with several frustration phrases as frustrated', () => {
    const result = analyzeSentiment(
      "This is ridiculous, I've called three times and no one is helping me!!! I want to talk to a human",
    )
    expect(result.isFrustrated).toBe(true)
    expect(result.matchedSignals.length).toBeGreaterThanOrEqual(3)
  })

  it('treats repeated exclamation marks as a frustration signal', () => {
    const result = analyzeSentiment('why is this happening again!!!')
    expect(result.matchedSignals).toContain('multiple exclamation marks')
  })

  it('treats sustained ALL CAPS as a frustration signal', () => {
    const result = analyzeSentiment('THIS IS COMPLETELY UNACCEPTABLE')
    expect(result.matchedSignals).toContain('all-caps text')
  })

  it('detects urgency independently of frustration', () => {
    const result = analyzeSentiment('I need this resolved immediately please')
    expect(result.isUrgent).toBe(true)
  })

  it('produces a frustration score between 0 and 1', () => {
    const result = analyzeSentiment('worst service ever, absolutely useless, totally fed up')
    expect(result.frustrationScore).toBeGreaterThan(0)
    expect(result.frustrationScore).toBeLessThanOrEqual(1)
  })
})
