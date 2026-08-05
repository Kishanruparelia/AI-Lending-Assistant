import { describe, expect, it } from 'vitest'
import { foreclosureEmisRequired, isForeclosureEligible } from './policy'

describe('foreclosureEmisRequired', () => {
  it('caps at 12 for long tenures (the "lower of 12 EMIs" half of the rule)', () => {
    expect(foreclosureEmisRequired(24)).toBe(12)
    expect(foreclosureEmisRequired(36)).toBe(12)
  })

  it('uses half the tenure for short tenures (the "50% of tenure" half of the rule)', () => {
    expect(foreclosureEmisRequired(12)).toBe(6)
    expect(foreclosureEmisRequired(18)).toBe(9)
  })

  it('rounds up for odd tenures rather than under-requiring', () => {
    expect(foreclosureEmisRequired(9)).toBe(5)
  })
})

describe('isForeclosureEligible', () => {
  it('matches the Rohit persona: 9 of 24 EMIs paid is not yet eligible (needs 12)', () => {
    expect(isForeclosureEligible(9, 24)).toBe(false)
  })

  it('matches the Vikram persona: 30 of 36 EMIs paid is eligible (needs 12)', () => {
    expect(isForeclosureEligible(30, 36)).toBe(true)
  })

  it('is eligible exactly at the boundary, not just above it', () => {
    expect(isForeclosureEligible(12, 24)).toBe(true)
    expect(isForeclosureEligible(11, 24)).toBe(false)
  })
})
