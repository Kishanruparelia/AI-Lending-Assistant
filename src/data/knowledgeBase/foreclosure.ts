import type { KnowledgeDoc } from '@/types/knowledge'

export const foreclosureDoc: KnowledgeDoc = {
  id: 'doc-foreclosure',
  title: 'Loan Closure Policy',
  version: 'v2.1',
  category: 'foreclosure',
  updatedAt: '2026-05-20',
  sections: [
    {
      heading: 'What is Foreclosure',
      body:
        'Foreclosure (also called full prepayment or early closure) means repaying the entire outstanding principal, along with any accrued interest and applicable charges, in a single payment before the loan\'s scheduled tenure ends. Once foreclosed, no further EMIs are due and the loan account is marked Closed.',
    },
    {
      heading: 'Eligibility for Foreclosure',
      body:
        'A loan becomes eligible for foreclosure once the borrower has paid the lower of (a) 12 EMIs, or (b) 50% of the original tenure. Loans that are currently overdue must first clear all pending EMIs and late fees before a foreclosure request can be accepted — outstanding dues cannot be rolled into the foreclosure amount.',
    },
    {
      heading: 'Foreclosure Charges',
      body:
        'A foreclosure charge of 2% plus applicable GST is levied on the outstanding principal at the time of closure. There is no foreclosure charge for loans foreclosed after 75% of the tenure has elapsed. The exact foreclosure amount (outstanding principal + accrued interest till the closure date + foreclosure charge) is generated as a fresh quote valid for 3 days, since it changes daily with interest accrual.',
    },
    {
      heading: 'Steps to Foreclose Your Loan',
      body:
        'Go to Loan Details > Close Loan in the app to generate a foreclosure quote. Pay the quoted amount via UPI, net banking, or debit card within the 3-day validity window. Once payment is confirmed (usually instant for UPI/cards, up to 1 business day for net banking), the loan status updates to Closed automatically — no separate request or paperwork is needed.',
    },
    {
      heading: 'Timeline and NOC Issuance',
      body:
        'A No-Objection Certificate (NOC) / Loan Closure Certificate is generated automatically and emailed within 2 business days of a confirmed foreclosure payment, and is also downloadable anytime from Loan Details > Documents. Any lien or hypothecation recorded with the credit bureau is updated to "Closed" within 30 days of foreclosure, in line with credit bureau reporting timelines.',
    },
  ],
}
