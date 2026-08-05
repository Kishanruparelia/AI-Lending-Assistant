import { describe, expect, it } from 'vitest'
import { addMonths, buildSchedule, calculateEmi, daysBetween, formatCurrency, monthsBetween, outstandingPrincipalAfter } from './finance'

describe('calculateEmi', () => {
  it('matches the textbook reference value for ₹1,00,000 at 12% p.a. over 12 months', () => {
    // Standard reference EMI figure for this exact input, independently verifiable by hand.
    expect(calculateEmi(100_000, 12, 12)).toBe(8885)
  })

  it('divides evenly with zero interest', () => {
    expect(calculateEmi(120_000, 0, 12)).toBe(10_000)
  })

  it('produces a larger EMI for a shorter tenure at the same principal and rate', () => {
    const short = calculateEmi(300_000, 14.5, 12)
    const long = calculateEmi(300_000, 14.5, 24)
    expect(short).toBeGreaterThan(long)
  })
})

describe('addMonths', () => {
  it('adds whole months', () => {
    expect(addMonths('2026-01-15', 1)).toBe('2026-02-15')
    expect(addMonths('2026-01-15', 12)).toBe('2027-01-15')
  })

  it('clamps day-of-month to 28 to avoid month-length overflow bugs', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
  })

  it('supports negative offsets', () => {
    expect(addMonths('2026-03-15', -2)).toBe('2026-01-15')
  })
})

describe('monthsBetween', () => {
  it('counts whole calendar months', () => {
    expect(monthsBetween('2026-01-15', '2026-04-15')).toBe(3)
  })

  it('is negative when the second date is earlier', () => {
    expect(monthsBetween('2026-04-15', '2026-01-15')).toBe(-3)
  })
})

describe('buildSchedule', () => {
  const schedule = buildSchedule({
    tenureMonths: 6,
    emiAmount: 5000,
    emisPaid: 2,
    nextDueDate: '2026-08-15',
    today: '2026-08-05',
  })

  it('produces one entry per tenure month', () => {
    expect(schedule).toHaveLength(6)
  })

  it('marks exactly the paid count as paid, in order', () => {
    expect(schedule.filter((s) => s.status === 'paid')).toHaveLength(2)
    expect(schedule[0].status).toBe('paid')
    expect(schedule[1].status).toBe('paid')
  })

  it('anchors the next installment on nextDueDate', () => {
    expect(schedule[2].dueDate).toBe('2026-08-15')
    expect(schedule[2].status).toBe('upcoming')
  })

  it('marks a past-due unpaid installment as overdue, not upcoming', () => {
    const overdue = buildSchedule({
      tenureMonths: 3,
      emiAmount: 5000,
      emisPaid: 0,
      nextDueDate: '2026-07-20',
      today: '2026-08-05',
    })
    expect(overdue[0].status).toBe('overdue')
  })
})

describe('outstandingPrincipalAfter', () => {
  it('equals the full principal when nothing has been paid', () => {
    expect(outstandingPrincipalAfter(300_000, 14.5, 14_475, 0)).toBe(300_000)
  })

  it('decreases monotonically as more installments are paid', () => {
    const after1 = outstandingPrincipalAfter(300_000, 14.5, 14_475, 1)
    const after10 = outstandingPrincipalAfter(300_000, 14.5, 14_475, 10)
    expect(after10).toBeLessThan(after1)
    expect(after1).toBeLessThan(300_000)
  })

  it('reaches (near) zero once the full tenure has been paid off', () => {
    const emi = calculateEmi(300_000, 14.5, 24)
    const remaining = outstandingPrincipalAfter(300_000, 14.5, emi, 24)
    expect(remaining).toBeLessThanOrEqual(50) // rounding slack, not a real remaining balance
  })
})

describe('formatCurrency', () => {
  it('renders as rupees with no decimal places', () => {
    const formatted = formatCurrency(1_450_000)
    expect(formatted).toContain('₹')
    expect(formatted).not.toContain('.')
  })
})

describe('daysBetween', () => {
  it('counts whole days', () => {
    expect(daysBetween('2026-08-01', '2026-08-05')).toBe(4)
  })

  it('is negative for a date in the past relative to "from"', () => {
    expect(daysBetween('2026-08-05', '2026-07-20')).toBe(-16)
  })
})
