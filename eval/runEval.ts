/**
 * The eval harness: runs the orchestrator against a curated golden set of realistic
 * questions and reports how well it actually did — intent accuracy, route accuracy,
 * confidence, escalation correctness — the way an AI product team tracks quality over
 * time, not just "does the code throw an error." See docs/EVALUATION.md.
 *
 * Run with: npm run eval
 * Exits non-zero if intent accuracy drops below ACCURACY_THRESHOLD, so CI can gate on it.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { orchestrate } from '../src/services/orchestrator/agentOrchestrator'
import { GOLDEN_SET, type GoldenCase } from './goldenSet'
import type { TopicMemory } from '../src/types/chat'

const ACCURACY_THRESHOLD = 0.9
const emptyMemory: TopicMemory = { lastIntentId: null, lastEntity: null, lastLoanQuestion: null }

interface CheckResult {
  name: string
  passed: boolean
  detail: string
}

interface CaseResult {
  id: string
  category: string
  question: string
  actual: {
    intent: string
    route: string
    confidence: number
    escalated: boolean
    escalationReason: string | null
    sources: string[]
  }
  latencyMs: number
  checks: CheckResult[]
  passed: boolean
}

async function runCase(testCase: GoldenCase): Promise<CaseResult> {
  const start = performance.now()
  const result = await orchestrate({
    userText: testCase.question,
    customerId: testCase.customerId,
    memory: emptyMemory,
    language: testCase.language,
    providerId: 'simulated',
    // 'tfidf' — instant and deterministic. The 'embeddings' provider needs a real model
    // download and is intentionally kept out of the golden-set eval; see docs/EVALUATION.md.
    retrievalProviderId: 'tfidf',
  })
  const latencyMs = Math.round(performance.now() - start)
  const meta = result.meta
  const checks: CheckResult[] = []

  if (testCase.expectedIntent === null) {
    const noConfidentMatch = meta.intent === 'fallback' || meta.confidence < 0.5
    checks.push({ name: 'intent (expected no confident match)', passed: noConfidentMatch, detail: `intent="${meta.intent}" confidence=${meta.confidence}` })
  } else {
    checks.push({ name: 'intent', passed: meta.intent === testCase.expectedIntent, detail: `expected "${testCase.expectedIntent}", got "${meta.intent}"` })
  }

  if (testCase.expectedRoute) {
    checks.push({ name: 'route', passed: meta.route === testCase.expectedRoute, detail: `expected "${testCase.expectedRoute}", got "${meta.route}"` })
  }
  if (testCase.minConfidence !== undefined) {
    checks.push({ name: 'confidence', passed: meta.confidence >= testCase.minConfidence, detail: `expected >= ${testCase.minConfidence}, got ${meta.confidence}` })
  }
  if (testCase.expectEscalation !== undefined) {
    checks.push({ name: 'escalation', passed: meta.escalationOffered === testCase.expectEscalation, detail: `expected ${testCase.expectEscalation}, got ${meta.escalationOffered}` })
  }
  if (testCase.expectEscalationReason !== undefined) {
    checks.push({
      name: 'escalationReason',
      passed: meta.escalationReason === testCase.expectEscalationReason,
      detail: `expected "${testCase.expectEscalationReason}", got "${meta.escalationReason}"`,
    })
  }
  if (testCase.expectSourceDocId) {
    const sourceIds = meta.sources.map((s) => s.docId)
    checks.push({ name: 'source', passed: sourceIds.includes(testCase.expectSourceDocId), detail: `expected "${testCase.expectSourceDocId}" among [${sourceIds.join(', ')}]` })
  }

  return {
    id: testCase.id,
    category: testCase.category,
    question: testCase.question,
    actual: {
      intent: meta.intent,
      route: meta.route,
      confidence: meta.confidence,
      escalated: meta.escalationOffered,
      escalationReason: meta.escalationReason,
      sources: meta.sources.map((s) => s.docId),
    },
    latencyMs,
    checks,
    passed: checks.every((c) => c.passed),
  }
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`
}

async function main() {
  console.log(`\nRunning eval harness — ${GOLDEN_SET.length} golden cases...\n`)

  const results = await Promise.all(GOLDEN_SET.map(runCase))

  const byCategory = new Map<string, CaseResult[]>()
  for (const r of results) {
    const list = byCategory.get(r.category) ?? []
    list.push(r)
    byCategory.set(r.category, list)
  }

  console.log('By category:')
  console.log('─'.repeat(64))
  for (const [category, cases] of byCategory) {
    const passed = cases.filter((c) => c.passed).length
    console.log(`  ${category.padEnd(22)} ${passed}/${cases.length} passed  (${pct(passed / cases.length)})`)
  }
  console.log('─'.repeat(64))

  const failures = results.filter((r) => !r.passed)
  if (failures.length > 0) {
    console.log(`\n${failures.length} failing case(s):\n`)
    for (const f of failures) {
      console.log(`  ✗ [${f.id}] "${f.question}"`)
      for (const check of f.checks.filter((c) => !c.passed)) {
        console.log(`      - ${check.name}: ${check.detail}`)
      }
    }
  }

  const intentChecks = results.map((r) => r.checks.find((c) => c.name.startsWith('intent'))).filter((c): c is CheckResult => !!c)
  const intentAccuracy = intentChecks.filter((c) => c.passed).length / intentChecks.length
  const overallPassRate = results.filter((r) => r.passed).length / results.length
  const avgConfidence = results.reduce((sum, r) => sum + r.actual.confidence, 0) / results.length
  const avgLatencyMs = Math.round(results.reduce((sum, r) => sum + r.latencyMs, 0) / results.length)

  console.log('\nSummary:')
  console.log('─'.repeat(64))
  console.log(`  Intent accuracy:     ${pct(intentAccuracy)}  (${intentChecks.filter((c) => c.passed).length}/${intentChecks.length})`)
  console.log(`  Overall pass rate:   ${pct(overallPassRate)}  (${results.filter((r) => r.passed).length}/${results.length}, all checks per case)`)
  console.log(`  Average confidence:  ${avgConfidence.toFixed(2)}`)
  console.log(`  Average latency:     ${avgLatencyMs}ms`)
  console.log('─'.repeat(64))

  const report = {
    generatedAt: new Date().toISOString(),
    totalCases: results.length,
    intentAccuracy,
    overallPassRate,
    avgConfidence,
    avgLatencyMs,
    accuracyThreshold: ACCURACY_THRESHOLD,
    results,
  }

  const outPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'report.json')
  writeFileSync(outPath, JSON.stringify(report, null, 2))
  console.log(`\nFull report written to ${outPath}`)

  if (intentAccuracy < ACCURACY_THRESHOLD) {
    console.error(`\n✗ Intent accuracy ${pct(intentAccuracy)} is below the ${pct(ACCURACY_THRESHOLD)} threshold.`)
    process.exit(1)
  }

  console.log(`\n✓ Intent accuracy meets the ${pct(ACCURACY_THRESHOLD)} threshold.`)
}

main().catch((err) => {
  console.error('Eval harness crashed:', err)
  process.exit(1)
})
