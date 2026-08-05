import type { KnowledgeDoc } from '@/types/knowledge'

export const chargesDoc: KnowledgeDoc = {
  id: 'doc-charges',
  title: 'Schedule of Charges',
  version: 'v4.2',
  category: 'charges',
  updatedAt: '2026-06-01',
  sections: [
    {
      heading: 'Processing Fee',
      body:
        'A one-time processing fee of 2% of the sanctioned principal (minimum ₹499), plus 18% GST on the fee, is deducted upfront from the disbursed amount. The EMI is always calculated on the full sanctioned principal, not the post-fee disbursed amount, so the processing fee does not change your EMI.',
    },
    {
      heading: 'Late Payment / Penal Charges',
      body:
        'If an EMI is not paid by its due date, a flat late payment charge of ₹500 plus 18% GST (₹590 total) is applied per missed EMI, added on the 1st day after the due date once the grace period (see EMI & Repayment Rules) has passed. Penal charges accrue per missed EMI and are shown separately from the principal and interest in your outstanding balance.',
    },
    {
      heading: 'Foreclosure / Prepayment Charges',
      body:
        'Full foreclosure carries a charge of 2% plus GST on the outstanding principal (waived after 75% of tenure has elapsed). Partial prepayments carry a charge of 1% plus GST on the amount prepaid. See the Loan Closure Policy for the full foreclosure process.',
    },
    {
      heading: 'Cheque / NACH / UPI Autopay Bounce Charges',
      body:
        'If an auto-debit (NACH) or UPI Autopay attempt fails due to insufficient funds or mandate issues, a bounce charge of ₹350 plus GST is applied per failed attempt, in addition to any late payment charge that may separately apply if the EMI remains unpaid past its due date.',
    },
    {
      heading: 'Loan Cancellation Charges',
      body:
        'Loans cancelled within the 3-day cooling-off period (see Personal Loan Policy) carry no cancellation charge — only interest for the days the loan was outstanding is payable. Cancellation requests after the cooling-off period are treated as foreclosure and the foreclosure charge applies instead.',
    },
    {
      heading: 'Taxes',
      body:
        '18% GST (Goods and Services Tax) applies to all fees and charges listed in this schedule, as mandated by Indian tax law. GST does not apply to the principal or interest components of your EMI. All amounts shown in the app are inclusive of applicable GST unless stated otherwise.',
    },
  ],
}
