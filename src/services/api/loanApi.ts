import type { Loan, LoanStatus } from '@/types/customer'
import { CUSTOMER_PROFILES } from '@/data/customers'
import { withLatency, NotFoundError, type ApiResult } from './mockApiClient'

function lookup(customerId: string) {
  const profile = CUSTOMER_PROFILES[customerId]
  if (!profile) throw new NotFoundError(`No customer found for id "${customerId}"`)
  return profile
}

export async function getLoanDetails(customerId: string): Promise<ApiResult<Loan>> {
  return withLatency(() => lookup(customerId).loan)
}

export interface LoanStatusResult {
  status: LoanStatus
  rejectionReason: string | null
  productType: Loan['productType']
}

export async function getLoanStatus(customerId: string): Promise<ApiResult<LoanStatusResult>> {
  return withLatency(() => {
    const { loan } = lookup(customerId)
    return { status: loan.status, rejectionReason: loan.rejectionReason, productType: loan.productType }
  })
}

export interface OutstandingBalanceResult {
  outstandingPrincipal: number
  outstandingTotal: number
  lateFeesAccrued: number
  asOfDate: string
}

export async function getOutstandingBalance(customerId: string): Promise<ApiResult<OutstandingBalanceResult>> {
  return withLatency(() => {
    const { loan } = lookup(customerId)
    return {
      outstandingPrincipal: loan.outstandingPrincipal,
      outstandingTotal: loan.outstandingTotal,
      lateFeesAccrued: loan.lateFeesAccrued,
      asOfDate: new Date().toISOString().slice(0, 10),
    }
  })
}
