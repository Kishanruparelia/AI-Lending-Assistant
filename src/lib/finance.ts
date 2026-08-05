import type { PaymentScheduleEntry, PaymentStatus } from '@/types/customer'

export function calculateEmi(principal: number, annualRatePercent: number, tenureMonths: number): number {
  const r = annualRatePercent / 12 / 100
  if (r === 0) return Math.round(principal / tenureMonths)
  const factor = Math.pow(1 + r, tenureMonths)
  return Math.round((principal * r * factor) / (factor - 1))
}

export function addMonths(dateIso: string, months: number): string {
  // Built entirely from UTC components — mixing a local-time `new Date(...)` parse with a
  // `.toISOString()` (always UTC) read-back is off by a day for anyone in a positive UTC
  // offset (IST included), which is exactly this app's target market. Caught by a test run
  // in the Asia/Calcutta timezone; see finance.test.ts.
  const [year, month, day] = dateIso.split('-').map(Number)
  const clampedDay = Math.min(day, 28)
  const d = new Date(Date.UTC(year, month - 1 + months, clampedDay))
  return d.toISOString().slice(0, 10)
}

export function monthsBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso + 'T00:00:00')
  const b = new Date(toIso + 'T00:00:00')
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
}

interface BuildScheduleParams {
  tenureMonths: number
  emiAmount: number
  emisPaid: number
  nextDueDate: string
  today: string
}

/** Anchors the whole schedule on nextDueDate (installment #emisPaid+1), which is the
 * one piece of narrative-authoritative data each persona defines directly. */
export function buildSchedule({ tenureMonths, emiAmount, emisPaid, nextDueDate, today }: BuildScheduleParams): PaymentScheduleEntry[] {
  const schedule: PaymentScheduleEntry[] = []
  for (let n = 1; n <= tenureMonths; n++) {
    const offset = n - (emisPaid + 1)
    const dueDate = addMonths(nextDueDate, offset)
    let status: PaymentStatus
    let paidDate: string | null = null
    if (n <= emisPaid) {
      status = 'paid'
      paidDate = dueDate
    } else if (dueDate < today) {
      status = 'overdue'
    } else {
      status = 'upcoming'
    }
    schedule.push({ installmentNumber: n, dueDate, amount: emiAmount, status, paidDate })
  }
  return schedule
}

export function outstandingPrincipalAfter(principal: number, annualRatePercent: number, emiAmount: number, installmentsPaid: number): number {
  const r = annualRatePercent / 12 / 100
  let balance = principal
  for (let i = 0; i < installmentsPaid; i++) {
    const interest = balance * r
    const principalComponent = emiAmount - interest
    balance = Math.max(0, balance - principalComponent)
  }
  return Math.round(balance)
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatCurrency(amount: number): string {
  return inr.format(amount)
}

export function formatDate(dateIso: string, locale: 'en' | 'hi' = 'en'): string {
  const d = new Date(dateIso + 'T00:00:00')
  return d.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso + 'T00:00:00').getTime()
  const b = new Date(toIso + 'T00:00:00').getTime()
  return Math.round((b - a) / 86_400_000)
}
