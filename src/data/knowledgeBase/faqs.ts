import type { KnowledgeDoc } from '@/types/knowledge'

export const faqsDoc: KnowledgeDoc = {
  id: 'doc-faq',
  title: 'Customer Support FAQs',
  version: 'v5.0',
  category: 'faq',
  updatedAt: '2026-06-18',
  sections: [
    {
      heading: 'How do I check my loan application status?',
      body:
        'Open the app and go to Applications > Track Status — it shows a live progress bar (Submitted, KYC Verified, Under Review, Approved/Rejected, Disbursed). Most decisions are made within a few minutes to a few hours; applications needing manual underwriting review can take up to 2 business days. You will also get an SMS and push notification the moment your status changes.',
    },
    {
      heading: 'What documents are required to apply for a loan?',
      body:
        'You need one Proof of Identity and one Proof of Address for KYC (see KYC & Onboarding Policy for the full accepted list), PAN card, and — for self-employed applicants — the last 6 months of bank statements. Salaried applicants may occasionally be asked for the last 3 months of salary slips if income cannot be verified automatically from bank statement analysis.',
    },
    {
      heading: 'How do I change my registered bank account?',
      body:
        'Go to Profile > Bank Details > Add/Change Account. The new account must be in your own name (verified via a ₹1 penny-drop transaction) and match the name on your KYC documents. This updates the account used for both future disbursals and EMI auto-debit; it does not affect EMIs already scheduled for the current cycle.',
    },
    {
      heading: 'Does applying for a loan affect my credit score?',
      body:
        'Checking your eligibility (the initial offer you see before formally applying) uses a "soft" credit check, which does not affect your credit score. Formally submitting a full application triggers a "hard" credit inquiry, which can cause a small, temporary dip in your credit score — this is standard across all lenders and typically recovers within a few months with on-time repayment.',
    },
    {
      heading: 'Am I eligible for a loan top-up or a credit limit increase?',
      body:
        'Existing customers with at least 6 months of on-time repayment history and no currently overdue EMIs are periodically evaluated for a top-up loan or a credit limit increase, shown under Offers in the app if eligible. Eligibility is re-evaluated monthly using updated repayment history, income signals, and bureau data — there is no manual application needed to be considered, though you can also request a review from Offers > Request Review.',
    },
    {
      heading: 'How do I contact customer support, and how do I know a call is genuinely from you?',
      body:
        'In-app chat (this assistant, with human escalation available anytime) is the fastest channel, available 24/7. Phone support is available 9am-9pm daily. Official calls and SMS only ever come from the phone numbers and sender IDs listed on the official website/app — we never ask for your PIN, OTP, CVV, or full card number over a call, SMS, or chat. If a contact seems suspicious, do not share any details and report it via Support > Report Suspicious Activity.',
    },
  ],
}
