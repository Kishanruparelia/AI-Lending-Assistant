import type { Customer, CustomerProfile, CreditLine, Loan } from '@/types/customer'
import { TODAY } from '@/lib/constants'
import { buildSchedule, calculateEmi, outstandingPrincipalAfter } from '@/lib/finance'

interface PersonaSeed {
  customer: Customer
  loanSeed: {
    id: string
    productType: Loan['productType']
    status: Loan['status']
    principal: number
    appliedDate: string
    disbursedDate: string | null
    tenureMonths: number
    interestRateAnnual: number
    emisPaid: number
    nextDueDate: string | null
    rejectionReason: string | null
    lateFeesAccrued: number
  }
  creditLine: CreditLine
}

const seeds: PersonaSeed[] = [
  {
    customer: {
      id: 'cust-001',
      name: 'Rohit Sharma',
      phone: '+91 98200 11234',
      email: 'rohit.sharma@example.com',
      city: 'Mumbai',
      segment: 'salaried',
      kycStatus: 'verified',
      customerSince: '2025-02-10',
      avatarColor: '#4f46e5',
    },
    loanSeed: {
      id: 'loan-001',
      productType: 'personal-loan',
      status: 'active',
      principal: 300000,
      appliedDate: '2025-02-08',
      disbursedDate: '2025-02-12',
      tenureMonths: 24,
      interestRateAnnual: 14.5,
      emisPaid: 9,
      nextDueDate: '2026-08-15',
      rejectionReason: null,
      lateFeesAccrued: 0,
    },
    creditLine: {
      customerId: 'cust-001',
      creditLimit: 150000,
      creditLimitUsed: 42000,
      minDueAmount: 2100,
      nextDueDate: '2026-08-18',
    },
  },
  {
    customer: {
      id: 'cust-002',
      name: 'Anjali Verma',
      phone: '+91 98765 44321',
      email: 'anjali.verma@example.com',
      city: 'Pune',
      segment: 'self-employed',
      kycStatus: 'verified',
      customerSince: '2024-11-02',
      avatarColor: '#db2777',
    },
    loanSeed: {
      id: 'loan-002',
      productType: 'personal-loan',
      status: 'overdue',
      principal: 150000,
      appliedDate: '2024-10-29',
      disbursedDate: '2024-11-04',
      tenureMonths: 18,
      interestRateAnnual: 16,
      emisPaid: 6,
      nextDueDate: '2026-07-20',
      rejectionReason: null,
      lateFeesAccrued: 590,
    },
    creditLine: {
      customerId: 'cust-002',
      creditLimit: 60000,
      creditLimitUsed: 58000,
      minDueAmount: 3200,
      nextDueDate: '2026-08-12',
    },
  },
  {
    customer: {
      id: 'cust-003',
      name: 'Vikram Malhotra',
      phone: '+91 99100 87654',
      email: 'vikram.malhotra@example.com',
      city: 'Bengaluru',
      segment: 'salaried',
      kycStatus: 'verified',
      customerSince: '2023-09-18',
      avatarColor: '#059669',
    },
    loanSeed: {
      id: 'loan-003',
      productType: 'personal-loan',
      status: 'active',
      principal: 500000,
      appliedDate: '2023-09-15',
      disbursedDate: '2023-09-20',
      tenureMonths: 36,
      interestRateAnnual: 13.5,
      emisPaid: 30,
      nextDueDate: '2026-08-10',
      rejectionReason: null,
      lateFeesAccrued: 0,
    },
    creditLine: {
      customerId: 'cust-003',
      creditLimit: 200000,
      creditLimitUsed: 30000,
      minDueAmount: 1500,
      nextDueDate: '2026-08-16',
    },
  },
  {
    customer: {
      id: 'cust-004',
      name: 'Sana Khan',
      phone: '+91 97170 22110',
      email: 'sana.khan@example.com',
      city: 'Delhi',
      segment: 'salaried',
      kycStatus: 'pending',
      customerSince: '2026-07-01',
      avatarColor: '#d97706',
    },
    loanSeed: {
      id: 'loan-004',
      productType: 'personal-loan',
      status: 'rejected',
      principal: 400000,
      appliedDate: '2026-07-28',
      disbursedDate: null,
      tenureMonths: 24,
      interestRateAnnual: 15,
      emisPaid: 0,
      nextDueDate: null,
      rejectionReason:
        'Debt-to-income ratio exceeded the internal risk threshold used at underwriting, based on the bank statements and income documents submitted',
      lateFeesAccrued: 0,
    },
    creditLine: {
      customerId: 'cust-004',
      creditLimit: 15000,
      creditLimitUsed: 0,
      minDueAmount: 0,
      nextDueDate: null,
    },
  },
  {
    customer: {
      id: 'cust-005',
      name: 'Arjun Nair',
      phone: '+91 90080 55678',
      email: 'arjun.nair@example.com',
      city: 'Hyderabad',
      segment: 'self-employed',
      kycStatus: 'verified',
      customerSince: '2025-05-22',
      avatarColor: '#0891b2',
    },
    loanSeed: {
      id: 'loan-005',
      productType: 'instant-cash',
      status: 'active',
      principal: 100000,
      appliedDate: '2025-05-20',
      disbursedDate: '2025-05-24',
      tenureMonths: 12,
      interestRateAnnual: 18,
      emisPaid: 7,
      nextDueDate: '2026-08-22',
      rejectionReason: null,
      lateFeesAccrued: 0,
    },
    creditLine: {
      customerId: 'cust-005',
      creditLimit: 80000,
      creditLimitUsed: 74000,
      minDueAmount: 4000,
      nextDueDate: '2026-08-14',
    },
  },
]

function buildProfile(seed: PersonaSeed): CustomerProfile {
  const { loanSeed } = seed
  const isLive = loanSeed.status !== 'rejected'
  const emiAmount = isLive ? calculateEmi(loanSeed.principal, loanSeed.interestRateAnnual, loanSeed.tenureMonths) : 0
  const schedule = isLive && loanSeed.nextDueDate
    ? buildSchedule({
        tenureMonths: loanSeed.tenureMonths,
        emiAmount,
        emisPaid: loanSeed.emisPaid,
        nextDueDate: loanSeed.nextDueDate,
        today: TODAY,
      })
    : []
  const outstandingPrincipal = isLive
    ? outstandingPrincipalAfter(loanSeed.principal, loanSeed.interestRateAnnual, emiAmount, loanSeed.emisPaid)
    : 0
  const emisRemaining = isLive ? loanSeed.tenureMonths - loanSeed.emisPaid : 0

  const loan: Loan = {
    id: loanSeed.id,
    customerId: seed.customer.id,
    productType: loanSeed.productType,
    status: loanSeed.status,
    principal: loanSeed.principal,
    appliedDate: loanSeed.appliedDate,
    disbursedDate: loanSeed.disbursedDate,
    tenureMonths: loanSeed.tenureMonths,
    interestRateAnnual: loanSeed.interestRateAnnual,
    emiAmount,
    emisPaid: loanSeed.emisPaid,
    emisRemaining,
    nextDueDate: loanSeed.nextDueDate,
    outstandingPrincipal,
    outstandingTotal: outstandingPrincipal + loanSeed.lateFeesAccrued,
    lateFeesAccrued: loanSeed.lateFeesAccrued,
    rejectionReason: loanSeed.rejectionReason,
  }

  return {
    customer: seed.customer,
    loan,
    creditLine: seed.creditLine,
    schedule,
  }
}

export const CUSTOMER_PROFILES: Record<string, CustomerProfile> = Object.fromEntries(
  seeds.map((seed) => [seed.customer.id, buildProfile(seed)]),
)

export const CUSTOMER_LIST: Customer[] = seeds.map((s) => s.customer)

export const DEFAULT_CUSTOMER_ID = 'cust-001'
