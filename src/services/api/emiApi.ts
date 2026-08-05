import { CUSTOMER_PROFILES } from '@/data/customers'
import { TODAY } from '@/lib/constants'
import { daysBetween } from '@/lib/finance'
import { withLatency, NotFoundError, type ApiResult } from './mockApiClient'

function lookup(customerId: string) {
  const profile = CUSTOMER_PROFILES[customerId]
  if (!profile) throw new NotFoundError(`No customer found for id "${customerId}"`)
  return profile
}

export interface EmiResult {
  emiAmount: number
  tenureMonths: number
  interestRateAnnual: number
  emisPaid: number
  emisRemaining: number
}

export async function getEMI(customerId: string): Promise<ApiResult<EmiResult>> {
  return withLatency(() => {
    const { loan } = lookup(customerId)
    return {
      emiAmount: loan.emiAmount,
      tenureMonths: loan.tenureMonths,
      interestRateAnnual: loan.interestRateAnnual,
      emisPaid: loan.emisPaid,
      emisRemaining: loan.emisRemaining,
    }
  })
}

export interface NextPaymentResult {
  nextDueDate: string | null
  amount: number
  isOverdue: boolean
  daysUntilDue: number | null
  daysOverdue: number | null
}

export async function getNextPayment(customerId: string): Promise<ApiResult<NextPaymentResult>> {
  return withLatency(() => {
    const { loan } = lookup(customerId)
    if (!loan.nextDueDate) {
      return { nextDueDate: null, amount: 0, isOverdue: false, daysUntilDue: null, daysOverdue: null }
    }
    const diff = daysBetween(TODAY, loan.nextDueDate)
    const isOverdue = diff < 0
    return {
      nextDueDate: loan.nextDueDate,
      amount: loan.emiAmount + loan.lateFeesAccrued,
      isOverdue,
      daysUntilDue: isOverdue ? null : diff,
      daysOverdue: isOverdue ? Math.abs(diff) : null,
    }
  })
}

export interface RemainingEmisResult {
  emisPaid: number
  emisRemaining: number
  tenureMonths: number
}

export async function getRemainingEMIs(customerId: string): Promise<ApiResult<RemainingEmisResult>> {
  return withLatency(() => {
    const { loan } = lookup(customerId)
    return { emisPaid: loan.emisPaid, emisRemaining: loan.emisRemaining, tenureMonths: loan.tenureMonths }
  })
}
