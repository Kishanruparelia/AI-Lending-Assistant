import type { Customer, CreditLine } from '@/types/customer'
import { CUSTOMER_PROFILES } from '@/data/customers'
import { withLatency, NotFoundError, type ApiResult } from './mockApiClient'

function lookup(customerId: string) {
  const profile = CUSTOMER_PROFILES[customerId]
  if (!profile) throw new NotFoundError(`No customer found for id "${customerId}"`)
  return profile
}

export async function getCustomerProfile(customerId: string): Promise<ApiResult<Customer>> {
  return withLatency(() => lookup(customerId).customer)
}

export async function getCreditLimit(customerId: string): Promise<ApiResult<CreditLine>> {
  return withLatency(() => lookup(customerId).creditLine)
}
