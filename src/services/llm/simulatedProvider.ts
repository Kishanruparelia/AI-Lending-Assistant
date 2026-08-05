import type { AppLanguage } from '@/types/chat'
import type { Customer, CreditLine } from '@/types/customer'
import type { EmiResult, NextPaymentResult, RemainingEmisResult } from '@/services/api/emiApi'
import type { LoanStatusResult, OutstandingBalanceResult } from '@/services/api/loanApi'
import type { Loan } from '@/types/customer'
import { formatCurrency, formatDate } from '@/lib/finance'
import { isForeclosureEligible, foreclosureEmisRequired } from '@/lib/policy'
import type { GenerateOptions, GroundingPackage, LlmProvider } from './types'
import type { RetrievedChunk } from '@/types/knowledge'

function getFact<T>(pkg: GroundingPackage, toolName: string): T | undefined {
  return pkg.toolFacts.find((f) => f.toolName === toolName)?.data as T | undefined
}

function stripHeadingPrefix(chunk: RetrievedChunk): string {
  const prefix = `${chunk.heading}. `
  return chunk.text.startsWith(prefix) ? chunk.text.slice(prefix.length) : chunk.text
}

const KB_LEAD_INS: Record<string, { en: string; hi: string }> = {
  'kyc-update': { en: "Here's how KYC updates work:", hi: 'केवाईसी अपडेट इस तरह काम करता है:' },
  'documents-required': { en: "Here's what you'll need:", hi: 'आपको इनकी आवश्यकता होगी:' },
  'missed-emi': { en: "Here's what happens if a payment is missed:", hi: 'अगर भुगतान चूक जाता है तो यह होता है:' },
  'charges-fees': { en: "Here's the relevant fee from our schedule of charges:", hi: 'हमारे शुल्क विवरण से संबंधित जानकारी यह है:' },
  'emi-calculation': { en: "Here's how your EMI is worked out:", hi: 'आपकी ईएमआई इस तरह तय होती है:' },
  'application-tracking': { en: "Here's how to check your status:", hi: 'आप अपनी स्थिति इस तरह जांच सकते हैं:' },
  'credit-score-impact': { en: "Here's how this affects your credit score:", hi: 'इसका आपके क्रेडिट स्कोर पर यह असर होता है:' },
  'bank-account-update': { en: "Here's how to update your bank account:", hi: 'आप अपना बैंक खाता इस तरह अपडेट कर सकते हैं:' },
  'top-up-eligibility': { en: "Here's how top-up eligibility works:", hi: 'टॉप-अप योग्यता इस तरह तय होती है:' },
  'security-verification': { en: "Here's how to tell a genuine contact from us:", hi: 'हमारी ओर से असली संपर्क को इस तरह पहचानें:' },
}
const KB_LEAD_IN_DEFAULT = { en: "Here's what our policy says:", hi: 'हमारी नीति के अनुसार:' }

function formatKnowledgeBaseAnswer(pkg: GroundingPackage, lang: AppLanguage): string {
  const chunks = pkg.kbChunks
  if (chunks.length === 0) {
    return lang === 'hi'
      ? 'मुझे अभी इसके लिए हमारे नॉलेज बेस में कोई पक्का उत्तर नहीं मिला। मैं आपको किसी विशेषज्ञ से जोड़ सकता हूँ।'
      : "I couldn't find a confidently-grounded answer to that in our knowledge base. I can connect you with a specialist instead."
  }

  const leadIn = KB_LEAD_INS[pkg.intentId]?.[lang] ?? KB_LEAD_IN_DEFAULT[lang]
  const primary = chunks[0]
  const parts = [leadIn, '', stripHeadingPrefix(primary)]

  const secondary = chunks.find((c) => c.docId !== primary.docId)
  if (secondary) {
    const also = lang === 'hi' ? `**${secondary.heading}** भी प्रासंगिक है:` : `Also relevant — **${secondary.heading}**:`
    parts.push('', also, stripHeadingPrefix(secondary))
  }

  if (lang === 'hi' && chunks.some((c) => c.docId)) {
    parts.push('', '_(स्रोत नीति दस्तावेज़ अंग्रेज़ी में हैं, इसलिए मूल पाठ अंग्रेज़ी में दिखाया गया है।)_')
  }

  return parts.join('\n')
}

function formatEmiAmount(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<EmiResult>(pkg, 'getEMI')
  if (!data) return notFound(lang)
  return lang === 'hi'
    ? `आपकी वर्तमान ईएमआई **${formatCurrency(data.emiAmount)}** प्रति माह है — ${data.tenureMonths} महीनों की अवधि, ${data.interestRateAnnual}% वार्षिक ब्याज दर पर। आपने अब तक **${data.tenureMonths} में से ${data.emisPaid}** ईएमआई चुका दी हैं, **${data.emisRemaining} शेष** हैं।`
    : `Your current EMI is **${formatCurrency(data.emiAmount)}** per month, over a ${data.tenureMonths}-month tenure at ${data.interestRateAnnual}% p.a. You've paid **${data.emisPaid} of ${data.tenureMonths}** EMIs so far, with **${data.emisRemaining} remaining**.`
}

function formatEmisRemaining(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<RemainingEmisResult>(pkg, 'getRemainingEMIs')
  if (!data) return notFound(lang)
  return lang === 'hi'
    ? `आपने **${data.tenureMonths} में से ${data.emisPaid}** ईएमआई चुका दी हैं, इसलिए **${data.emisRemaining} ईएमआई शेष** हैं।`
    : `You've paid **${data.emisPaid} of ${data.tenureMonths}** EMIs, so **${data.emisRemaining} EMIs remain** on this loan.`
}

function formatNextPayment(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<NextPaymentResult>(pkg, 'getNextPayment')
  if (!data) return notFound(lang)
  if (!data.nextDueDate) {
    return lang === 'hi' ? 'इस खाते पर फ़िलहाल कोई भुगतान देय नहीं है।' : 'There is no payment currently due on this account.'
  }
  if (data.isOverdue) {
    return lang === 'hi'
      ? `आपकी **${formatCurrency(data.amount)}** की ईएमआई **${formatDate(data.nextDueDate, lang)}** को देय थी और अभी **${data.daysOverdue} दिन overdue** है। जल्द भुगतान करने से आगे के late fee और क्रेडिट स्कोर पर असर से बचा जा सकता है।`
      : `Your EMI of **${formatCurrency(data.amount)}** was due on **${formatDate(data.nextDueDate, lang)}** and is currently **${data.daysOverdue} day(s) overdue**. Paying as soon as possible avoids further late fees and protects your credit score.`
  }
  return lang === 'hi'
    ? `आपकी अगली ईएमआई **${formatCurrency(data.amount)}** की है, जो **${formatDate(data.nextDueDate, lang)}** को देय है (अभी से ${data.daysUntilDue} दिन बाद)।`
    : `Your next EMI of **${formatCurrency(data.amount)}** is due on **${formatDate(data.nextDueDate, lang)}** (${data.daysUntilDue} day(s) from now).`
}

function formatOutstandingBalance(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<OutstandingBalanceResult>(pkg, 'getOutstandingBalance')
  if (!data) return notFound(lang)
  const feeNote = data.lateFeesAccrued > 0
    ? lang === 'hi'
      ? ` (इसमें **${formatCurrency(data.lateFeesAccrued)}** का late fee शामिल है)`
      : ` (includes **${formatCurrency(data.lateFeesAccrued)}** in accrued late fees)`
    : ''
  return lang === 'hi'
    ? `आपका कुल बकाया **${formatCurrency(data.outstandingTotal)}** है${feeNote}, ${formatDate(data.asOfDate, lang)} तक। मूल बकाया राशि: ${formatCurrency(data.outstandingPrincipal)}।`
    : `Your total outstanding balance is **${formatCurrency(data.outstandingTotal)}**${feeNote}, as of ${formatDate(data.asOfDate, lang)}. Outstanding principal: ${formatCurrency(data.outstandingPrincipal)}.`
}

function formatLoanStatus(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<LoanStatusResult>(pkg, 'getLoanStatus')
  if (!data) return notFound(lang)
  if (data.status === 'rejected') {
    return lang === 'hi'
      ? `आपका लोन आवेदन **स्वीकृत नहीं** हुआ। दर्ज कारण: ${data.rejectionReason ?? 'दर्ज नहीं है'}। इसे ठीक करने के बाद आप दोबारा आवेदन कर सकते हैं — चाहें तो मैं बता सकता हूँ कि आमतौर पर कौन से दस्तावेज़ चाहिए होते हैं।`
      : `Your loan application was **not approved**. Reason on file: ${data.rejectionReason ?? 'not recorded'}. You're welcome to reapply after addressing this — I can share what documents are typically needed if that helps.`
  }
  if (data.status === 'overdue') {
    return lang === 'hi'
      ? 'आपका लोन फ़िलहाल **overdue** है — एक ईएमआई grace period के बाद भी अवैतनिक है। चाहें तो मैं बता सकता हूँ कि कितनी राशि देय है और आगे क्या होगा।'
      : "Your loan is currently marked **overdue** — an EMI has gone past the grace period unpaid. I can share exactly how much is due and what happens next, if you'd like."
  }
  if (data.status === 'closed') {
    return lang === 'hi' ? 'यह लोन पूरी तरह **बंद (Closed)** है — अब कुछ भी देय नहीं है।' : 'This loan is fully **closed** — nothing further is due on it.'
  }
  return lang === 'hi'
    ? 'आपका लोन **सक्रिय और अच्छी स्थिति में** है, इस पर कोई समस्या दर्ज नहीं है।'
    : 'Your loan is **active and in good standing**, with no issues on record.'
}

function formatCreditLimit(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<CreditLine>(pkg, 'getCreditLimit')
  if (!data) return notFound(lang)
  const available = data.creditLimit - data.creditLimitUsed
  const utilization = Math.round((data.creditLimitUsed / data.creditLimit) * 100)
  const nearLimitNote =
    utilization >= 80
      ? lang === 'hi'
        ? ' आप अपनी सीमा के करीब हैं, इसलिए सीमा बढ़ाने के लिए एक नई पात्रता जांच आवश्यक हो सकती है — चाहें तो मैं आपको इसकी समीक्षा के लिए किसी विशेषज्ञ से जोड़ सकता हूँ।'
        : " Since you're close to your limit, an increase would need a fresh eligibility check — I can connect you with a specialist to review it."
      : ''
  return lang === 'hi'
    ? `आपकी क्रेडिट लिमिट **${formatCurrency(data.creditLimit)}** है, जिसमें से **${formatCurrency(data.creditLimitUsed)}** उपयोग हो चुकी है (${utilization}%) और **${formatCurrency(available)}** उपलब्ध है।${nearLimitNote}`
    : `Your credit limit is **${formatCurrency(data.creditLimit)}**, with **${formatCurrency(data.creditLimitUsed)}** currently utilized (${utilization}%) and **${formatCurrency(available)}** available.${nearLimitNote}`
}

function formatCustomerProfile(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<Customer>(pkg, 'getCustomerProfile')
  if (!data) return notFound(lang)
  return lang === 'hi'
    ? `यह रहा आपका दर्ज विवरण: **${data.name}**, ${data.city}। पंजीकृत ईमेल: ${data.email}, फ़ोन: ${data.phone}। केवाईसी स्थिति: **${data.kycStatus}**।`
    : `Here's what's on file: **${data.name}**, based in ${data.city}. Registered email: ${data.email}, phone: ${data.phone}. KYC status: **${data.kycStatus}**.`
}

function formatLoanDetails(pkg: GroundingPackage, lang: AppLanguage): string {
  const data = getFact<Loan>(pkg, 'getLoanDetails')
  if (!data) return notFound(lang)
  return lang === 'hi'
    ? `आपका लोन: **${formatCurrency(data.principal)}** मूल राशि, ${data.tenureMonths} महीनों की अवधि, ${data.interestRateAnnual}% वार्षिक दर, ईएमआई **${formatCurrency(data.emiAmount)}**। स्थिति: ${data.status}। ${data.tenureMonths} में से ${data.emisPaid} ईएमआई चुका दी गई हैं।`
    : `Your loan: **${formatCurrency(data.principal)}** principal, ${data.tenureMonths}-month tenure at ${data.interestRateAnnual}% p.a., EMI **${formatCurrency(data.emiAmount)}**. Status: ${data.status}. ${data.emisPaid} of ${data.tenureMonths} EMIs paid.`
}

function formatForeclosure(pkg: GroundingPackage, lang: AppLanguage): string {
  const balance = getFact<OutstandingBalanceResult>(pkg, 'getOutstandingBalance')
  const emis = getFact<RemainingEmisResult>(pkg, 'getRemainingEMIs')
  if (!balance || !emis) return notFound(lang)

  const kbNote = pkg.kbChunks[0] ? stripHeadingPrefix(pkg.kbChunks[0]) : ''
  let decision: string

  if (pkg.foreclosureNote === 'overdue') {
    decision =
      lang === 'hi'
        ? `फोरक्लोज़र प्रोसेस होने से पहले, बकाया ईएमआई और लेट फीस पहले चुकानी होंगी — वर्तमान में यह **${formatCurrency(balance.lateFeesAccrued)}** है। यह चुकाने के बाद मैं फोरक्लोज़र कोटेशन बनवा सकता हूँ। इस मामले में मैं आपको एक विशेषज्ञ से भी जोड़ सकता हूँ।`
        : `Before foreclosure can be processed, any overdue EMIs and late fees need to be cleared first — that's currently **${formatCurrency(balance.lateFeesAccrued)}** in late fees alone, on top of the overdue EMI. Once that's settled, I can help generate a foreclosure quote. I can also connect you with a specialist for this one.`
  } else if (isForeclosureEligible(emis.emisPaid, emis.tenureMonths)) {
    decision =
      lang === 'hi'
        ? `अच्छी खबर — आप फोरक्लोज़र के लिए **योग्य** हैं। आपने ${emis.tenureMonths} में से ${emis.emisPaid} ईएमआई चुका दी हैं। आज फोरक्लोज़ करने पर आपको बकाया मूल राशि **${formatCurrency(balance.outstandingPrincipal)}** के साथ फोरक्लोज़र चार्ज (2% + GST, 75% अवधि के बाद माफ़) चुकाना होगा। ऐप में Loan Details > Close Loan से सटीक कोटेशन पाएं, जो 3 दिनों के लिए वैध रहती है।`
        : `Good news — you're **eligible** for foreclosure. You've paid ${emis.emisPaid} of ${emis.tenureMonths} EMIs, clearing the minimum required. Foreclosing today would mean paying your outstanding principal of **${formatCurrency(balance.outstandingPrincipal)}** plus a foreclosure charge (2% + GST, waived after 75% of tenure). Generate an exact quote (valid 3 days) from Loan Details > Close Loan in the app.`
  } else {
    const needed = foreclosureEmisRequired(emis.tenureMonths)
    const more = needed - emis.emisPaid
    decision =
      lang === 'hi'
        ? `आप अभी फोरक्लोज़र के लिए योग्य **नहीं** हैं — आपने ${emis.tenureMonths} में से ${emis.emisPaid} ईएमआई चुकाई हैं, जबकि फोरक्लोज़र के लिए कम से कम ${needed} ईएमआई चाहिए। यानी अभी ${more} और ईएमआई शेष हैं।`
        : `You're **not yet eligible** for foreclosure — you've paid ${emis.emisPaid} of ${emis.tenureMonths} EMIs, and foreclosure opens up once you've paid at least ${needed}. That's **${more} more EMI(s)** away.`
  }

  const sourceNote = kbNote
    ? lang === 'hi'
      ? `\n\n_हमारी Loan Closure Policy के अनुसार — पूरी प्रक्रिया के लिए नीचे स्रोत देखें।_`
      : `\n\n_Per our Loan Closure Policy — see sources below for the full process and charges._`
    : ''

  return decision + sourceNote
}

function notFound(lang: AppLanguage): string {
  return lang === 'hi'
    ? 'मुझे अभी आपके खाते का यह डेटा नहीं मिल पाया। मैं आपको किसी विशेषज्ञ से जोड़ सकता हूँ जो सीधे इसे देख सके।'
    : "I wasn't able to retrieve that from your account just now. I can connect you with a specialist who can look it up directly."

}

function formatEscalation(lang: AppLanguage): string {
  return lang === 'hi'
    ? 'ज़रूर — मैं आपको अभी एक सपोर्ट विशेषज्ञ से जोड़ रहा हूँ।'
    : "Of course — connecting you with a support specialist now."
}

function formatGreeting(lang: AppLanguage, customerName: string): string {
  return lang === 'hi'
    ? `नमस्ते ${customerName}! मैं आपका एआई लेंडिंग असिस्टेंट हूँ — मुझसे अपनी ईएमआई, लोन स्थिति, केवाईसी, बकाया राशि या रीपेमेंट के बारे में कुछ भी पूछें।`
    : `Hi ${customerName}! I'm your AI lending assistant — ask me about your EMI, loan status, KYC, outstanding balance, repayment, or anything else on your account.`
}

function formatThanks(lang: AppLanguage): string {
  return lang === 'hi' ? 'आपका स्वागत है! क्या मैं और किसी चीज़ में आपकी मदद कर सकता हूँ?' : "You're welcome! Is there anything else I can help you with?"
}

function formatFallback(lang: AppLanguage): string {
  return lang === 'hi'
    ? 'मुझे पूरा यकीन नहीं है कि मैंने यह सही समझा। मैं आपकी ईएमआई, लोन स्थिति, बकाया राशि, केवाईसी या फोरक्लोज़र जैसी चीज़ों में मदद कर सकता हूँ — क्या आप दोबारा पूछ सकते हैं? या मैं आपको किसी विशेषज्ञ से जोड़ दूं।'
    : "I'm not fully confident I understood that correctly. I can help with things like your EMI, loan status, outstanding balance, KYC, or foreclosure — could you rephrase, or I can connect you with a specialist?"
}

const TOOL_FORMATTERS: Partial<Record<string, (pkg: GroundingPackage, lang: AppLanguage) => string>> = {
  'emi-amount': formatEmiAmount,
  'emis-remaining': formatEmisRemaining,
  'next-payment': formatNextPayment,
  'outstanding-balance': formatOutstandingBalance,
  'loan-status': formatLoanStatus,
  'credit-limit': formatCreditLimit,
  'customer-profile': formatCustomerProfile,
  'loan-details': formatLoanDetails,
  foreclosure: formatForeclosure,
}

function compose(pkg: GroundingPackage): string {
  const lang = pkg.language

  if (pkg.route === 'chitchat') {
    if (pkg.intentId === 'thanks') return formatThanks(lang)
    return formatGreeting(lang, pkg.customerName)
  }
  if (pkg.route === 'escalation') return formatEscalation(lang)
  if (!pkg.intentId || pkg.intentId === 'fallback') return formatFallback(lang)

  const formatter = TOOL_FORMATTERS[pkg.intentId]
  if (formatter) {
    const primaryText = formatter(pkg, lang)
    const secondaryFormatter = pkg.secondaryIntentId ? TOOL_FORMATTERS[pkg.secondaryIntentId] : undefined
    if (secondaryFormatter) return `${primaryText}\n\n${secondaryFormatter(pkg, lang)}`
    return primaryText
  }

  return formatKnowledgeBaseAnswer(pkg, lang)
}

/**
 * The default, zero-setup response engine: deterministic templates fed only by facts the
 * orchestrator already fetched. It never sees the raw knowledge base or customer database —
 * only the vetted GroundingPackage — so by construction it cannot say anything ungrounded.
 * See docs/LLM_PROVIDERS.md.
 */
export const simulatedProvider: LlmProvider = {
  id: 'simulated',
  label: 'Simulated (deterministic templates)',
  async generate(pkg: GroundingPackage, options?: GenerateOptions): Promise<string> {
    const text = compose(pkg)
    if (options?.onToken) {
      await streamText(text, options.onToken, options.signal)
    }
    return text
  },
}

/** Fakes token-by-token streaming over the already-composed text, purely for UX parity with the Ollama provider. */
async function streamText(text: string, onToken: (chunk: string) => void, signal?: AbortSignal): Promise<void> {
  const words = text.split(/(\s+)/)
  for (const word of words) {
    if (signal?.aborted) return
    onToken(word)
    await new Promise((resolve) => setTimeout(resolve, 12 + Math.random() * 18))
  }
}
