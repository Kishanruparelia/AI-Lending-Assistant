import type { KnowledgeDoc } from '@/types/knowledge'

export const loanPoliciesDoc: KnowledgeDoc = {
  id: 'doc-loan-policy',
  title: 'Personal Loan Policy',
  version: 'v3.0',
  category: 'loan-policy',
  updatedAt: '2026-04-01',
  sections: [
    {
      heading: 'Eligibility Criteria',
      body:
        'Applicants must be Indian residents aged 21-58 years, with a minimum monthly income of ₹18,000 for salaried applicants or ₹25,000 average monthly turnover for self-employed applicants. A CIBIL score of 650 or above is generally required, though first-time borrowers with limited credit history may be evaluated using alternate data (bank statements, UPI transaction history, employment tenure). Applicants must have an active bank account and a valid PAN card.',
    },
    {
      heading: 'Loan Amount and Tenure',
      body:
        'Personal loans range from ₹10,000 to ₹5,00,000, with tenures from 3 to 36 months. The exact amount and tenure offered depend on income, credit score, existing obligations, and repayment capacity as assessed by our underwriting engine. Instant Cash products (shorter-term, smaller-ticket loans) range from ₹5,000 to ₹1,00,000 with tenures of 3 to 12 months.',
    },
    {
      heading: 'Interest Rates',
      body:
        'Interest rates are risk-based and range from 12% to 27% per annum, depending on credit profile, loan amount, and tenure. The exact rate offered is shown before loan acceptance and stays fixed for the life of the loan (no floating-rate personal loans are offered). Interest is calculated on a reducing balance basis — see the EMI & Repayment Rules document for the calculation method.',
    },
    {
      heading: 'Disbursal Process',
      body:
        'Once an application is approved and the loan agreement is e-signed, funds are disbursed directly to the applicant\'s verified bank account, typically within 24 hours on business days. A processing fee (see Schedule of Charges) is deducted upfront from the disbursed amount; the EMI is calculated on the full sanctioned principal, not the post-fee disbursed amount.',
    },
    {
      heading: 'Prepayment and Part-Payment',
      body:
        'Borrowers may make a partial prepayment (over and above the regular EMI) after the first 3 EMIs have been paid, up to twice per loan year. Partial prepayments reduce the outstanding principal and, at the borrower\'s choice, either shorten the remaining tenure or reduce the EMI amount for future installments. A part-payment charge may apply — see Schedule of Charges.',
    },
    {
      heading: 'Loan Cancellation / Cooling-off Period',
      body:
        'Borrowers may cancel a loan within 3 calendar days of disbursal ("cooling-off period") by repaying the full principal plus interest accrued for the days the loan was outstanding, with no cancellation penalty. Requests after the cooling-off period are treated as a foreclosure and follow the Loan Closure Policy instead.',
    },
  ],
}
