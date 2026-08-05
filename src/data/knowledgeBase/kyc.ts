import type { KnowledgeDoc } from '@/types/knowledge'

export const kycDoc: KnowledgeDoc = {
  id: 'doc-kyc',
  title: 'KYC & Onboarding Policy',
  version: 'v2.4',
  category: 'kyc',
  updatedAt: '2026-03-12',
  sections: [
    {
      heading: 'Documents Required',
      body:
        'KYC requires one Proof of Identity (Aadhaar, PAN, Passport, Voter ID, or Driving Licence) and one Proof of Address (Aadhaar, Passport, utility bill less than 3 months old, or rent agreement). PAN is mandatory for every applicant regardless of loan amount. Self-employed applicants additionally submit the last 6 months of bank statements and, where applicable, GST registration or business registration proof.',
    },
    {
      heading: 'KYC Verification Process',
      body:
        'KYC is verified digitally: Aadhaar via OTP-based e-KYC or Digilocker, PAN via NSDL/UTIITSL validation, and a live selfie matched against the ID photo for liveness/face-match. Verification is usually instant to a few minutes; manual review (up to 24 hours) is triggered if the face-match confidence is low or submitted documents are unclear/mismatched.',
    },
    {
      heading: 'Re-KYC / Periodic Update',
      body:
        'Per RBI guidance, periodic re-KYC is required every 2 years for medium-risk customers and every 8 years for low-risk customers, or sooner if there is a change in registered address, name, or if any submitted document has expired. Customers are notified in-app and via SMS/email at least 30 days before re-KYC is due; failing to complete it can result in temporary account restrictions.',
    },
    {
      heading: 'How to Update Your KYC Details',
      body:
        'Go to Profile > KYC Details in the app, select the field to update (address, document, phone-linked Aadhaar, etc.), and upload the new supporting document. Most updates (address, document refresh) are auto-approved within a few minutes after successful OCR and face-match; name changes or document-type changes are queued for manual review, typically resolved within 1-2 business days.',
    },
    {
      heading: 'Why KYC May Be Rejected',
      body:
        'Common rejection reasons include: blurred or partially visible document images, a name/DOB mismatch between the ID and PAN, an expired document, a failed face-match (poor lighting, mismatched selfie), or an Aadhaar not linked to the mobile number used for OTP. If KYC is rejected, the specific reason is shown in-app under KYC Status, and the customer can re-submit immediately at no charge.',
    },
  ],
}
