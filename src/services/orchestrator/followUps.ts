import type { AppLanguage } from '@/types/chat'

const FOLLOW_UPS_EN: Record<string, string[]> = {
  'emi-amount': ['Can I pay it early?', 'When is my next EMI due?', 'What happens if I miss this EMI?'],
  'emis-remaining': ['What is my outstanding balance?', 'Can I foreclose my loan now?'],
  'next-payment': ['What is my EMI amount?', 'What happens if I miss this payment?'],
  'outstanding-balance': ['Can I close my loan now?', 'What are the foreclosure charges?'],
  'loan-status': ['What documents are required to reapply?', 'How can I update my KYC?'],
  'credit-limit': ['What is my current outstanding balance?', 'Am I eligible for a loan top-up?'],
  'customer-profile': ['How do I update my KYC?', 'How do I change my bank account?'],
  'loan-details': ['What is my outstanding balance?', 'How is my EMI calculated?'],
  foreclosure: ['What are the foreclosure charges?', 'How many EMIs have I paid so far?'],
  'kyc-update': ['What documents are required?', 'Why was my KYC rejected?'],
  'documents-required': ['How do I update my KYC?', 'How long does approval take?'],
  'missed-emi': ['What is my outstanding balance?', 'Can I restructure my repayment?'],
  'charges-fees': ['What are the foreclosure charges?', 'What is my outstanding balance?'],
  'emi-calculation': ['What is my EMI?', 'Can I change my EMI due date?'],
  'application-tracking': ['What documents are required?', 'Why was my application rejected?'],
  'credit-score-impact': ['Am I eligible for a loan top-up?', 'What is my loan status?'],
  'bank-account-update': ['How do I update my KYC?', 'When is my next payment due?'],
  'top-up-eligibility': ['What is my credit limit?', 'What is my outstanding balance?'],
  'security-verification': ['How do I contact official support?', 'What happens if I miss an EMI?'],
  greeting: ['What is my EMI?', 'What is my loan status?', 'What is my outstanding balance?'],
  fallback: ['What is my EMI?', 'What is my loan status?', 'How do I close my loan?'],
}

const FOLLOW_UPS_HI: Record<string, string[]> = {
  'emi-amount': ['क्या मैं इसे जल्दी चुका सकता हूँ?', 'मेरी अगली ईएमआई कब देय है?', 'अगर मैं यह ईएमआई चूक जाऊं तो क्या होगा?'],
  'emis-remaining': ['मेरा बकाया कितना है?', 'क्या मैं अभी अपना लोन फोरक्लोज़ कर सकता हूँ?'],
  'next-payment': ['मेरी ईएमआई राशि कितनी है?', 'अगर मैं यह भुगतान चूक जाऊं तो क्या होगा?'],
  'outstanding-balance': ['क्या मैं अभी अपना लोन बंद कर सकता हूँ?', 'फोरक्लोज़र चार्ज क्या हैं?'],
  'loan-status': ['दोबारा आवेदन के लिए कौन से दस्तावेज़ चाहिए?', 'मैं अपना केवाईसी कैसे अपडेट करूं?'],
  'credit-limit': ['मेरा वर्तमान बकाया कितना है?', 'क्या मैं लोन टॉप-अप के लिए योग्य हूँ?'],
  'customer-profile': ['मैं अपना केवाईसी कैसे अपडेट करूं?', 'मैं अपना बैंक खाता कैसे बदलूं?'],
  'loan-details': ['मेरा बकाया कितना है?', 'मेरी ईएमआई की गणना कैसे होती है?'],
  foreclosure: ['फोरक्लोज़र चार्ज क्या हैं?', 'मैंने अब तक कितनी ईएमआई चुकाई हैं?'],
  'kyc-update': ['कौन से दस्तावेज़ चाहिए?', 'मेरा केवाईसी क्यों अस्वीकृत हुआ?'],
  'documents-required': ['मैं अपना केवाईसी कैसे अपडेट करूं?', 'अनुमोदन में कितना समय लगता है?'],
  'missed-emi': ['मेरा बकाया कितना है?', 'क्या मैं अपना रीपेमेंट पुनर्गठित कर सकता हूँ?'],
  'charges-fees': ['फोरक्लोज़र चार्ज क्या हैं?', 'मेरा बकाया कितना है?'],
  'emi-calculation': ['मेरी ईएमआई कितनी है?', 'क्या मैं अपनी ईएमआई तारीख बदल सकता हूँ?'],
  'application-tracking': ['कौन से दस्तावेज़ चाहिए?', 'मेरा आवेदन क्यों अस्वीकृत हुआ?'],
  'credit-score-impact': ['क्या मैं लोन टॉप-अप के लिए योग्य हूँ?', 'मेरे लोन की स्थिति क्या है?'],
  'bank-account-update': ['मैं अपना केवाईसी कैसे अपडेट करूं?', 'मेरा अगला भुगतान कब देय है?'],
  'top-up-eligibility': ['मेरी क्रेडिट लिमिट क्या है?', 'मेरा बकाया कितना है?'],
  'security-verification': ['मैं आधिकारिक सपोर्ट से कैसे संपर्क करूं?', 'अगर मैं ईएमआई चूक जाऊं तो क्या होगा?'],
  greeting: ['मेरी ईएमआई कितनी है?', 'मेरे लोन की स्थिति क्या है?', 'मेरा बकाया कितना है?'],
  fallback: ['मेरी ईएमआई कितनी है?', 'मेरे लोन की स्थिति क्या है?', 'मैं अपना लोन कैसे बंद करूं?'],
}

const NO_FOLLOW_UP_INTENTS = new Set(['human-request', 'thanks'])

export function getFollowUps(intentId: string | null, language: AppLanguage): string[] {
  if (intentId && NO_FOLLOW_UP_INTENTS.has(intentId)) return []
  const table = language === 'hi' ? FOLLOW_UPS_HI : FOLLOW_UPS_EN
  return table[intentId ?? 'fallback'] ?? table.fallback
}
