import type { KnowledgeDoc } from '@/types/knowledge'

export const collectionsDoc: KnowledgeDoc = {
  id: 'doc-collections',
  title: 'Collections & Delinquency Policy',
  version: 'v1.5',
  category: 'collections',
  updatedAt: '2026-05-05',
  sections: [
    {
      heading: 'What Happens Immediately After a Missed EMI',
      body:
        'If an EMI is not paid by the due date, a 3-day grace period applies with no penalty. After the grace period, the loan is marked "overdue", a late payment charge of ₹590 (inclusive of GST) is applied, and reminders begin via SMS, email, and in-app notifications. The next EMI still falls due on its own regular schedule — missed EMIs do not delay the rest of the repayment calendar, they simply add to the overdue amount.',
    },
    {
      heading: 'Credit Bureau Reporting',
      body:
        'Loan repayment status, including missed or delayed EMIs, is reported to credit bureaus (CIBIL, Experian, Equifax, CRIF High Mark) on a monthly cycle. An EMI more than 30 days overdue is typically reflected as a delinquency ("DPD 30+") on your credit report, which can lower your credit score and affect future loan or credit card eligibility. Paying the overdue amount promptly and staying current afterward helps limit the impact.',
    },
    {
      heading: 'Collections Contact Process',
      body:
        'Between 3 and 30 days overdue, contact is limited to automated SMS/email/app reminders and courtesy calls during 8am-7pm on business days, in line with RBI fair-practice guidelines. Beyond 30 days overdue, the account may be assigned to a collections specialist for a structured recovery conversation, who can also discuss settlement or restructuring options. Customers can always proactively reach support before this stage to avoid escalation.',
    },
    {
      heading: 'Settlement and Restructuring Options',
      body:
        'Customers facing genuine financial hardship can request a repayment restructuring (revised EMI schedule, typically extending tenure to lower the EMI) or, in qualifying long-overdue cases, a one-time settlement for less than the full outstanding amount. Both require a request via Support and case-by-case approval; a settlement is reported to credit bureaus as "settled" rather than "closed", which can still affect future credit applications.',
    },
    {
      heading: 'Legal Action (Last Resort)',
      body:
        'Legal recovery action (demand notices, arbitration, or filing under applicable recovery laws) is considered only for accounts overdue beyond 90 days with no response to repeated contact and no active resolution in progress. The vast majority of overdue accounts are resolved through reminders, calls, or restructuring long before this stage.',
    },
  ],
}
