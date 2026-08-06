import type {
  AppLanguage,
  AssistantMeta,
  EscalationReason,
  ResponseRoute,
  SourceCitation,
  ToolCallTrace,
  TopicMemory,
  WorkflowStep,
} from '@/types/chat'
import type { RetrievedChunk } from '@/types/knowledge'
import { CUSTOMER_PROFILES } from '@/data/customers'
import { TOOL_REGISTRY, type ToolName } from '@/services/api/toolRegistry'
import type { LoanStatusResult } from '@/services/api/loanApi'
import { getRetrievalProvider, type RetrievalProviderId } from '@/services/rag'
import { classifyIntent } from '@/services/nlu/intentClassifier'
import { resolveCoreference } from '@/services/nlu/coreference'
import { analyzeSentiment } from '@/services/nlu/sentiment'
import { computeConfidence, type ToolOutcome } from './confidence'
import { getFollowUps } from './followUps'
import { getProvider, type GroundingPackage, type ProviderId, type ToolFailureFact, type ToolResultFact } from '@/services/llm'
import { simulatedProvider } from '@/services/llm/simulatedProvider'
import { escalationReasonLabel, t } from '@/services/i18n/strings'
import { ESCALATION_CONFIDENCE_THRESHOLD } from '@/lib/constants'

export interface OrchestrateInput {
  userText: string
  customerId: string
  memory: TopicMemory
  language: AppLanguage
  providerId: ProviderId
  retrievalProviderId: RetrievalProviderId
}

export interface OrchestrateResult {
  content: string
  meta: AssistantMeta
  updatedMemory: TopicMemory
}

/**
 * The single entry point that turns one user message into one assistant turn. Every step is
 * deterministic code — coreference, intent routing, tool-calling, RAG retrieval, confidence
 * scoring, escalation gating — right up until the very last step, where the (already fully
 * decided) GroundingPackage is handed to whichever response engine is active just to be
 * *phrased*. See docs/ORCHESTRATOR.md for the full walkthrough.
 */
export async function orchestrate(
  input: OrchestrateInput,
  onToken?: (chunk: string) => void,
  onStage?: (step: WorkflowStep) => void,
): Promise<OrchestrateResult> {
  const turnStart = performance.now()
  const workflow: WorkflowStep[] = []
  const lang = input.language

  const record = (stage: WorkflowStep['stage'], label: string, detail: string | undefined, stepStart: number) => {
    const step: WorkflowStep = { stage, label, detail, durationMs: Math.max(1, Math.round(performance.now() - stepStart)) }
    workflow.push(step)
    onStage?.(step)
  }

  // ---- 1. THINKING: resolve "it"/"that" against memory, classify intent, read sentiment ----
  let stepStart = performance.now()
  const coref = resolveCoreference(input.userText, input.memory)
  const classification = classifyIntent(coref.resolvedText)
  const sentiment = analyzeSentiment(input.userText)
  const primary = classification.primary
  const secondary = classification.secondary
  const intentId = primary?.rule.id ?? null
  const intentLabel = primary?.rule.label ?? 'Unmatched / needs clarification'
  record(
    'thinking',
    t(lang, 'thinking'),
    `Intent: ${intentLabel}${coref.usedMemory ? ` — resolved using memory ("${coref.resolvedEntity}")` : ''}${sentiment.isFrustrated ? ' — frustration detected' : ''}`,
    stepStart,
  )

  // ---- 2. Decide which subsystems this turn actually needs ----
  const candidateRoutes = [primary?.rule.route, secondary?.rule.route]
  const ruleWantsKb = candidateRoutes.includes('knowledge-base') || candidateRoutes.includes('hybrid')
  // An unmatched message still gets a best-effort KB search (TF-IDF might catch what the
  // keyword rules missed) — but that attempt only earns the "knowledge-base" route label
  // below if it actually finds something; otherwise this correctly reads as "clarification".
  const attemptKb = ruleWantsKb || primary === null
  const ruleTools: ToolName[] = [...(primary?.rule.tools ?? []), ...(secondary?.rule.tools ?? [])]
  const uniqueTools = [...new Set(ruleTools)]
  const wantsTools = uniqueTools.length > 0

  // ---- 3. CALLING API: run every tool the matched intent(s) need, in parallel ----
  const toolCalls: ToolCallTrace[] = []
  const toolFacts: ToolResultFact[] = []
  const toolFailures: ToolFailureFact[] = []
  let toolOutcome: ToolOutcome = 'not-applicable'

  if (wantsTools) {
    stepStart = performance.now()
    const results = await Promise.all(
      uniqueTools.map(async (name) => ({ name, tool: TOOL_REGISTRY[name], result: await TOOL_REGISTRY[name].run(input.customerId) })),
    )
    for (const { name, tool, result } of results) {
      toolCalls.push({
        name,
        label: tool.label,
        args: { customerId: input.customerId },
        result: result.ok ? result.data : { error: result.error },
        latencyMs: result.latencyMs,
        ok: result.ok,
      })
      if (result.ok) toolFacts.push({ toolName: name, label: tool.label, data: result.data })
      else toolFailures.push({ toolName: name, label: tool.label, error: result.error })
    }
    const okCount = toolFacts.length
    toolOutcome = okCount === results.length ? 'all-ok' : okCount === 0 ? 'all-failed' : 'partial'
    record('calling-api', t(lang, 'callingApi'), uniqueTools.map((n) => TOOL_REGISTRY[n].label).join(', '), stepStart)
  }

  // ---- 4. SEARCHING KB: retrieval over the knowledge base (TF-IDF or neural embeddings) ----
  const retrievalProvider = getRetrievalProvider(input.retrievalProviderId)
  let retrievedChunks: RetrievedChunk[] = []
  let retrievalTopScore: number | null = null

  if (attemptKb) {
    stepStart = performance.now()
    const kbHint = primary?.rule.kbQuery ?? secondary?.rule.kbQuery
    const query = kbHint ? `${coref.resolvedText} ${kbHint}` : coref.resolvedText
    retrievedChunks = await retrievalProvider.search(query, retrievalProvider.topK)
    retrievalTopScore = retrievedChunks[0]?.score ?? 0
    record(
      'searching-kb',
      t(lang, 'searchingKb'),
      retrievedChunks[0] ? `Top match: "${retrievedChunks[0].heading}" (similarity ${retrievalTopScore.toFixed(2)}, ${retrievalProvider.label})` : 'No matches scored',
      stepStart,
    )
  }
  const groundedChunks = retrievedChunks.filter((c) => c.score >= retrievalProvider.groundingThreshold)
  // The route actually taken: a best-effort search that came up empty reads as "clarification",
  // not "knowledge-base" — it only counts as a real KB route once it found grounded evidence.
  const wantsKb = ruleWantsKb || groundedChunks.length > 0
  const route: ResponseRoute =
    primary?.rule.route === 'chitchat'
      ? 'chitchat'
      : primary?.rule.route === 'escalation'
        ? 'escalation'
        : wantsTools && wantsKb
          ? 'hybrid'
          : wantsTools
            ? 'tool-call'
            : wantsKb
              ? 'knowledge-base'
              : 'clarification'

  // ---- 5. Confidence + escalation gating ----
  const { confidence, factors } = computeConfidence({
    route,
    intentMatchStrength: primary?.matchStrength ?? 0,
    retrievalTopScore: attemptKb ? retrievalTopScore : null,
    retrievalGoodScore: retrievalProvider.goodScore,
    toolOutcome,
    isFrustrated: sentiment.isFrustrated,
  })

  const loanStatusFact = toolFacts.find((f) => f.toolName === 'getLoanStatus')?.data as LoanStatusResult | undefined
  const foreclosureBlockedByOverdue = intentId === 'foreclosure' && loanStatusFact?.status === 'overdue'

  let escalationReason: EscalationReason = null
  if (route === 'escalation') escalationReason = 'explicit-request'
  else if (foreclosureBlockedByOverdue) escalationReason = 'compliance-sensitive'
  else if (sentiment.isFrustrated) escalationReason = 'frustration-detected'
  else if (toolOutcome === 'all-failed' && (route === 'tool-call' || route === 'hybrid')) escalationReason = 'no-data-found'
  else if (confidence < ESCALATION_CONFIDENCE_THRESHOLD) escalationReason = 'low-confidence'
  const escalationOffered = escalationReason !== null

  if (escalationOffered && route !== 'escalation' && route !== 'chitchat' && escalationReason) {
    stepStart = performance.now()
    record('escalating', t(lang, 'escalating'), escalationReasonLabel(lang, escalationReason), stepStart)
  }

  // ---- 6. COMPOSING: hand the vetted facts to the active response engine ----
  stepStart = performance.now()
  const fullName = CUSTOMER_PROFILES[input.customerId]?.customer.name
  const customerName = fullName ? fullName.split(' ')[0] : 'there'
  const groundingPackage: GroundingPackage = {
    userText: input.userText,
    resolvedText: coref.resolvedText,
    intentId: intentId ?? 'fallback',
    secondaryIntentId: secondary?.rule.id ?? null,
    intentLabel,
    route,
    language: lang,
    customerName,
    toolFacts,
    toolFailures,
    kbChunks: groundedChunks,
    escalationOffered,
    escalationReason,
    foreclosureNote: foreclosureBlockedByOverdue ? 'overdue' : undefined,
  }

  const provider = getProvider(input.providerId)
  let content: string
  let engineNote = provider.label
  try {
    content = await provider.generate(groundingPackage, { onToken })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown provider error'
    engineNote = `${provider.label} unavailable (${message}) — fell back to Simulated`
    content = await simulatedProvider.generate(groundingPackage, { onToken })
  }
  record('composing', t(lang, 'composing'), `Engine: ${engineNote}`, stepStart)
  record('responding', t(lang, 'responding'), undefined, performance.now())

  // ---- 7. Assemble the trace + memory update for the next turn ----
  const sources: SourceCitation[] = groundedChunks.map((c) => ({
    docId: c.docId,
    title: c.docTitle,
    version: c.docVersion,
    heading: c.heading,
    similarity: c.score,
  }))

  const meta: AssistantMeta = {
    route,
    intent: intentId ?? 'fallback',
    intentLabel,
    confidence,
    confidenceFactors: factors,
    sources,
    toolCalls,
    workflow,
    followUps: getFollowUps(intentId, lang),
    escalationOffered,
    escalationReason,
    latencyMs: Math.round(performance.now() - turnStart),
    retrievedChunks,
    retrievalProviderId: retrievalProvider.id,
  }

  const updatedMemory: TopicMemory = {
    lastIntentId: intentId ?? input.memory.lastIntentId,
    lastEntity: primary?.rule.topicKeyword ?? input.memory.lastEntity,
    lastLoanQuestion: input.userText,
  }

  return { content, meta, updatedMemory }
}
