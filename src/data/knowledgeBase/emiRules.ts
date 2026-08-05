import type { KnowledgeDoc } from '@/types/knowledge'

export const emiRulesDoc: KnowledgeDoc = {
  id: 'doc-emi-rules',
  title: 'EMI & Repayment Rules',
  version: 'v1.8',
  category: 'emi-rules',
  updatedAt: '2026-02-15',
  sections: [
    {
      heading: 'How Your EMI is Calculated',
      body:
        'EMI is calculated on a reducing balance basis using the standard formula EMI = P × r × (1+r)^n / ((1+r)^n − 1), where P is the principal, r is the monthly interest rate (annual rate ÷ 12 ÷ 100), and n is the tenure in months. Each EMI is split into an interest component (calculated on the outstanding balance) and a principal component; early in the loan the interest component is larger, and it shrinks as the outstanding balance reduces over time.',
    },
    {
      heading: 'EMI Due Date and Auto-Debit',
      body:
        'The EMI due date is fixed at loan disbursal, typically the same date each month. EMIs are collected via NACH e-mandate or UPI Autopay set up during onboarding; the system attempts auto-debit on the due date, with one retry the following business day if the first attempt fails. You can also pay manually anytime from Loan Details > Pay Now before the auto-debit runs.',
    },
    {
      heading: 'Grace Period',
      body:
        'A grace period of 3 days from the due date is provided before a missed EMI is treated as delinquent and a late payment charge is applied. Paying within the grace period avoids any late fee, though it may still be shown as "payment pending" during those 3 days. After the grace period, see the Collections & Delinquency Policy for what happens next.',
    },
    {
      heading: 'Changing Your EMI Due Date',
      body:
        'The EMI due date can be changed once per loan, typically to align with salary credit dates, via Loan Details > Manage EMI Date. Changing the date may result in one shorter or longer "bridge" period before the new cycle starts, with interest adjusted proportionally for that period. This does not change your total tenure or number of EMIs.',
    },
    {
      heading: 'Partial Prepayment Impact on EMI',
      body:
        'When a partial prepayment is made (see Personal Loan Policy for eligibility), you can choose to either (a) keep the EMI amount the same and reduce the number of remaining EMIs, or (b) keep the tenure the same and reduce the EMI amount going forward. Option (a) saves more on total interest paid over the life of the loan.',
    },
  ],
}
