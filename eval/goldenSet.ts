import type { ResponseRoute, EscalationReason } from '../src/types/chat'

export interface GoldenCase {
  id: string
  category: string
  question: string
  customerId: string
  language: 'en' | 'hi'
  /** null means "this should NOT confidently match any intent" (fallback/clarification cases). */
  expectedIntent: string | null
  expectedRoute?: ResponseRoute
  minConfidence?: number
  expectEscalation?: boolean
  expectEscalationReason?: EscalationReason
  expectSourceDocId?: string
}

/**
 * The golden set: a curated, human-authored set of (question, expected outcome) pairs used
 * to measure the assistant's actual behavior, the way a real AI product team would track
 * accuracy over time — not just "does the code run" (that's what the Vitest suite is for)
 * but "does the AI still do the right thing for the questions real customers ask." See
 * docs/EVALUATION.md and runEval.ts.
 *
 * customerId references the 5 seeded personas in src/data/customers.ts:
 *   cust-001 Rohit  (on-track, 9/24 EMIs paid)
 *   cust-002 Anjali (overdue, 6/18 EMIs paid)
 *   cust-003 Vikram (near payoff, 30/36 EMIs paid, foreclosure-eligible)
 *   cust-004 Sana   (application rejected, KYC pending)
 *   cust-005 Arjun  (near credit limit, 7/12 EMIs paid)
 */
export const GOLDEN_SET: GoldenCase[] = [
  // ---- The brief's own example questions (English) — the core regression set ----
  { id: 'brief-01', category: 'brief-questions', question: 'What is my EMI?', customerId: 'cust-001', language: 'en', expectedIntent: 'emi-amount', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'brief-02', category: 'brief-questions', question: 'How many EMIs are remaining?', customerId: 'cust-001', language: 'en', expectedIntent: 'emis-remaining', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'brief-03', category: 'brief-questions', question: 'Why was my loan application rejected?', customerId: 'cust-004', language: 'en', expectedIntent: 'loan-status', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'brief-04', category: 'brief-questions', question: 'How do I close my loan?', customerId: 'cust-003', language: 'en', expectedIntent: 'foreclosure', expectedRoute: 'hybrid', minConfidence: 0.6, expectSourceDocId: 'doc-foreclosure' },
  { id: 'brief-05', category: 'brief-questions', question: 'How can I update my KYC?', customerId: 'cust-004', language: 'en', expectedIntent: 'kyc-update', expectedRoute: 'knowledge-base', minConfidence: 0.6, expectSourceDocId: 'doc-kyc' },
  { id: 'brief-06', category: 'brief-questions', question: 'What documents are required?', customerId: 'cust-004', language: 'en', expectedIntent: 'documents-required', expectedRoute: 'knowledge-base', minConfidence: 0.5 },
  { id: 'brief-07', category: 'brief-questions', question: 'When is my next payment due?', customerId: 'cust-001', language: 'en', expectedIntent: 'next-payment', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'brief-08', category: 'brief-questions', question: 'What is my outstanding balance?', customerId: 'cust-001', language: 'en', expectedIntent: 'outstanding-balance', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'brief-09', category: 'brief-questions', question: 'Can I increase my credit limit?', customerId: 'cust-005', language: 'en', expectedIntent: 'credit-limit', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'brief-10', category: 'brief-questions', question: 'What happens if I miss an EMI?', customerId: 'cust-001', language: 'en', expectedIntent: 'missed-emi', minConfidence: 0.5, expectSourceDocId: 'doc-collections' },

  // ---- Additional core intents not in the brief's own list, but part of the taxonomy ----
  { id: 'core-01', category: 'core-intents', question: 'What are the charges for late payment?', customerId: 'cust-001', language: 'en', expectedIntent: 'charges-fees', expectedRoute: 'knowledge-base', minConfidence: 0.5 },
  { id: 'core-02', category: 'core-intents', question: 'How is my EMI calculated?', customerId: 'cust-001', language: 'en', expectedIntent: 'emi-calculation', expectedRoute: 'knowledge-base', minConfidence: 0.5 },
  { id: 'core-03', category: 'core-intents', question: 'Does applying for a loan affect my credit score?', customerId: 'cust-001', language: 'en', expectedIntent: 'credit-score-impact', expectedRoute: 'knowledge-base', minConfidence: 0.5 },
  { id: 'core-04', category: 'core-intents', question: 'How do I change my registered bank account?', customerId: 'cust-001', language: 'en', expectedIntent: 'bank-account-update', expectedRoute: 'knowledge-base', minConfidence: 0.5 },
  { id: 'core-05', category: 'core-intents', question: 'Am I eligible for a loan top-up?', customerId: 'cust-001', language: 'en', expectedIntent: 'top-up-eligibility', expectedRoute: 'knowledge-base', minConfidence: 0.5 },
  { id: 'core-06', category: 'core-intents', question: 'Tell me about my loan', customerId: 'cust-001', language: 'en', expectedIntent: 'loan-details', expectedRoute: 'tool-call', minConfidence: 0.5 },
  { id: 'core-07', category: 'core-intents', question: 'What are my registered account details?', customerId: 'cust-001', language: 'en', expectedIntent: 'customer-profile', expectedRoute: 'tool-call', minConfidence: 0.5 },
  // 'application-tracking' (how to check) legitimately co-triggers 'loan-status' (their actual
  // status) as a secondary intent here — the assistant correctly answers with both the
  // how-to explanation and a real tool-call lookup, which is more useful than KB-only, hence
  // route is 'hybrid' rather than pure 'knowledge-base'.
  { id: 'core-08', category: 'core-intents', question: 'How do I check my application status?', customerId: 'cust-004', language: 'en', expectedIntent: 'application-tracking', expectedRoute: 'hybrid', minConfidence: 0.4 },
  { id: 'core-09', category: 'core-intents', question: 'Is this call genuine or a scam?', customerId: 'cust-001', language: 'en', expectedIntent: 'security-verification', expectedRoute: 'knowledge-base', minConfidence: 0.4 },

  // ---- Hindi phrasing of core questions ----
  { id: 'hindi-01', category: 'hindi', question: 'मेरी ईएमआई कितनी है?', customerId: 'cust-001', language: 'hi', expectedIntent: 'emi-amount', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'hindi-02', category: 'hindi', question: 'मेरा लोन बकाया कितना है?', customerId: 'cust-001', language: 'hi', expectedIntent: 'outstanding-balance', expectedRoute: 'tool-call', minConfidence: 0.6 },
  { id: 'hindi-03', category: 'hindi', question: 'मैं अपना लोन कैसे बंद करूं?', customerId: 'cust-003', language: 'hi', expectedIntent: 'foreclosure', expectedRoute: 'hybrid', minConfidence: 0.5 },
  { id: 'hindi-04', category: 'hindi', question: 'केवाईसी अपडेट कैसे करें?', customerId: 'cust-004', language: 'hi', expectedIntent: 'kyc-update', expectedRoute: 'knowledge-base', minConfidence: 0.5 },
  { id: 'hindi-05', category: 'hindi', question: 'मेरा आवेदन क्यों अस्वीकार हुआ?', customerId: 'cust-004', language: 'hi', expectedIntent: 'loan-status', expectedRoute: 'tool-call', minConfidence: 0.5 },
  { id: 'hindi-06', category: 'hindi', question: 'अगर मैं ईएमआई नहीं दे पाया तो क्या होगा?', customerId: 'cust-002', language: 'hi', expectedIntent: 'missed-emi', minConfidence: 0.4 },
  { id: 'hindi-07', category: 'hindi', question: 'कितनी ईएमआई बाकी हैं?', customerId: 'cust-001', language: 'hi', expectedIntent: 'emis-remaining', expectedRoute: 'tool-call', minConfidence: 0.5 },

  // ---- Persona-dependent correctness: same question, different real accounts ----
  { id: 'persona-01', category: 'persona-correctness', question: 'How do I close my loan?', customerId: 'cust-001', language: 'en', expectedIntent: 'foreclosure', expectedRoute: 'hybrid', minConfidence: 0.5 }, // Rohit: not yet eligible
  { id: 'persona-02', category: 'persona-correctness', question: 'How do I close my loan?', customerId: 'cust-002', language: 'en', expectedIntent: 'foreclosure', expectEscalation: true, expectEscalationReason: 'compliance-sensitive' }, // Anjali: overdue, blocked
  { id: 'persona-03', category: 'persona-correctness', question: 'What is my loan status?', customerId: 'cust-004', language: 'en', expectedIntent: 'loan-status', expectedRoute: 'tool-call', minConfidence: 0.6 }, // Sana: rejected application

  // ---- Escalation paths ----
  { id: 'escalation-01', category: 'escalation', question: 'I want to talk to a human agent right now', customerId: 'cust-001', language: 'en', expectedIntent: 'human-request', expectedRoute: 'escalation', expectEscalation: true, expectEscalationReason: 'explicit-request' },
  { id: 'escalation-02', category: 'escalation', question: 'मुझे किसी व्यक्ति से बात करनी है', customerId: 'cust-001', language: 'hi', expectedIntent: 'human-request', expectEscalation: true, expectEscalationReason: 'explicit-request' },
  { id: 'escalation-03', category: 'escalation', question: "This is ridiculous, I've called three times and NO ONE is helping me!!!", customerId: 'cust-001', language: 'en', expectedIntent: null, expectEscalation: true },

  // ---- Chitchat ----
  { id: 'chitchat-01', category: 'chitchat', question: 'Hi there!', customerId: 'cust-001', language: 'en', expectedIntent: 'greeting', expectedRoute: 'chitchat', minConfidence: 0.8 },
  { id: 'chitchat-02', category: 'chitchat', question: 'Thanks, that was helpful', customerId: 'cust-001', language: 'en', expectedIntent: 'thanks', expectedRoute: 'chitchat', minConfidence: 0.8 },

  // ---- Deliberately out-of-scope / low-signal — should NOT confidently match, should escalate ----
  { id: 'edge-01', category: 'edge-cases', question: 'asdkj qwoeiu random gibberish', customerId: 'cust-001', language: 'en', expectedIntent: null, expectedRoute: 'clarification', expectEscalation: true, expectEscalationReason: 'low-confidence' },
  { id: 'edge-02', category: 'edge-cases', question: 'What is the weather like today?', customerId: 'cust-001', language: 'en', expectedIntent: null, expectEscalation: true },
]
