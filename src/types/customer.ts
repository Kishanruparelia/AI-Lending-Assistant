export type KycStatus = 'verified' | 'pending' | 'rejected'
export type LoanStatus = 'active' | 'overdue' | 'closed' | 'rejected'
export type ProductType = 'personal-loan' | 'instant-cash' | 'credit-line'
export type CustomerSegment = 'salaried' | 'self-employed'

export interface Customer {
  id: string
  name: string
  phone: string
  email: string
  city: string
  segment: CustomerSegment
  kycStatus: KycStatus
  customerSince: string
  avatarColor: string
}

export interface Loan {
  id: string
  customerId: string
  productType: ProductType
  status: LoanStatus
  principal: number
  appliedDate: string
  disbursedDate: string | null
  tenureMonths: number
  interestRateAnnual: number
  emiAmount: number
  emisPaid: number
  emisRemaining: number
  nextDueDate: string | null
  outstandingPrincipal: number
  outstandingTotal: number
  lateFeesAccrued: number
  rejectionReason: string | null
}

export interface CreditLine {
  customerId: string
  creditLimit: number
  creditLimitUsed: number
  minDueAmount: number
  nextDueDate: string | null
}

export type PaymentStatus = 'paid' | 'upcoming' | 'overdue'

export interface PaymentScheduleEntry {
  installmentNumber: number
  dueDate: string
  amount: number
  status: PaymentStatus
  paidDate: string | null
}

export interface CustomerProfile {
  customer: Customer
  loan: Loan
  creditLine: CreditLine
  schedule: PaymentScheduleEntry[]
}
