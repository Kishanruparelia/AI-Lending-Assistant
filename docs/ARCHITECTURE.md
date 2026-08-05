# Architecture: how one message becomes one answer

This document walks through **everything that happens between the user pressing Enter and an answer appearing on screen**, in the order it actually happens in the code. If you read one doc in this repo, read this one — everything else is a deeper dive into one of the stages below.

The entry point for all of this is a single function: [`orchestrate()`](../src/services/orchestrator/agentOrchestrator.ts). Every stage below is a section of that function, in order.

## The pipeline

```mermaid
sequenceDiagram
    participant U as User
    participant O as orchestrate()
    participant NLU as NLU (coref + intent + sentiment)
    participant API as Mock backend APIs
    participant RAG as Knowledge base retriever
    participant CONF as Confidence scorer
    participant LLM as Response engine

    U->>O: "Can I pay it early?"
    O->>NLU: resolve + classify
    NLU-->>O: intent = foreclosure (resolved via memory: "emi")
    par tool calls (if needed)
        O->>API: getLoanStatus(), getOutstandingBalance(), getRemainingEMIs()
        API-->>O: real data for this customer
    and KB retrieval (if needed)
        O->>RAG: search("foreclosure eligibility charges...")
        RAG-->>O: top-K scored chunks
    end
    O->>CONF: score(intent match, retrieval strength, data availability, sentiment)
    CONF-->>O: confidence + escalation reason (or none)
    O->>LLM: GroundingPackage (facts only, no raw access)
    LLM-->>U: streamed, cited, confidence-scored answer
```

## Stage 1 — Coreference resolution

**File:** [`services/nlu/coreference.ts`](../src/services/nlu/coreference.ts)

Before anything else, the raw message is checked against **conversation memory** — specifically `TopicMemory.lastEntity`, a short tag like `"emi"` or `"foreclosure"` written after every turn (see Stage 7).

If the message is short or leans on a pronoun ("it", "that", "this") *and* there's a remembered topic, the topic keyword is spliced into the text before anything downstream sees it:

```
"Can I pay it early?"  +  memory.lastEntity = "emi"
                       ↓
"Can I pay it early? (regarding emi)"
```

That's it — no dependency-parse, no coreference model. It's a heuristic, and it's documented as one. It works because in a support-bot context, "it" almost always refers to whatever was just discussed, and getting that 90% case right cheaply is worth more here than a general-purpose NLP pipeline would be.

## Stage 2 — Intent classification

**Files:** [`services/nlu/intentClassifier.ts`](../src/services/nlu/intentClassifier.ts), [`intentRules.ts`](../src/services/nlu/intentRules.ts)

22 intents are defined as data — not code — in `intentRules.ts`. Each one looks like:

```ts
{
  id: 'foreclosure',
  route: 'hybrid',
  tools: ['getLoanStatus', 'getOutstandingBalance', 'getRemainingEMIs'],
  kbQuery: 'foreclosure process eligibility charges close loan early prepayment',
  topicKeyword: 'foreclosure',
  phrases: ['close my loan', 'foreclose', 'pay it early', 'prepay', ...],
  phrasesHi: ['लोन बंद करना', 'फोरक्लोज़र', ...],
}
```

Classification is **bag-of-words phrase scoring**: the message is tokenized (see [`docs/RAG.md`](RAG.md) for the tokenizer — it's shared with the retriever), and every rule's phrases are checked for full containment against that token set. A phrase match scores by its word count, so multi-word phrases (more specific) outweigh single-word ones. The highest-scoring rule wins; a second intent is recognized too if it scores at least 60% of the winner (this is what lets "what's my EMI and when's it due" trigger two tool calls in one turn).

This is intentionally **not** an LLM call. See [`docs/ORCHESTRATOR.md`](ORCHESTRATOR.md) for the reasoning — in short, a support bot's *routing* decision benefits from being auditable and testable in a way a model's implicit judgement isn't.

## Stage 3 — Sentiment / frustration check

**File:** [`services/nlu/sentiment.ts`](../src/services/nlu/sentiment.ts)

A lightweight keyword/pattern scan (frustration phrases, repeated exclamation marks, ALL CAPS) produces a 0–1 frustration score. This feeds two things downstream: a penalty on the confidence score, and — regardless of confidence — an automatic nudge toward offering escalation. A technically-correct answer to a furious customer is still often the wrong product outcome.

## Stage 4 — Routing decision

Based on the winning intent's declared `route` (`tool-call`, `knowledge-base`, `hybrid`, `escalation`, or `chitchat`), the orchestrator decides which of the next two stages to run — one, both, or neither. `hybrid` intents (like foreclosure) run both in parallel.

If no intent matched confidently, the orchestrator still makes a **best-effort knowledge-base search** with the raw text — sometimes TF-IDF finds something the keyword rules missed. It only gets labeled a real `knowledge-base` route if that search actually clears the grounding threshold; otherwise it's honestly reported as `clarification`.

## Stage 5a — Tool calling

**Files:** [`services/api/`](../src/services/api/), registry in [`toolRegistry.ts`](../src/services/api/toolRegistry.ts)

Every tool the matched intent(s) declared is called **in parallel** via `Promise.all`, against the currently-selected demo persona's `customerId`. Each call goes through [`mockApiClient.ts`](../src/services/api/mockApiClient.ts)'s `withLatency()` wrapper — real `async`/`await`, real simulated network latency (250–700ms), a real typed success/failure envelope. Swapping this for `fetch('/api/...')` against a real backend would not require changing any calling code — that's the point of the registry shape.

Results are recorded as a `ToolCallTrace` (name, args, result, latency, ok/fail) for the explainability panel, *and* as a `ToolResultFact` for the grounding package (Stage 6b).

## Stage 5b — Knowledge base retrieval

**Files:** [`services/rag/`](../src/services/rag/)

See [`docs/RAG.md`](RAG.md) for the full mechanics. In short: the query (original text + the intent's `kbQuery` hint, if any) is scored via TF-IDF + cosine similarity against every chunk of all 7 policy documents. The top-K scored chunks come back regardless of score — filtering into "confidently grounded" vs. "weak match" happens next, so the explainability panel can show *why* confidence was low, not just that it was.

## Stage 6 — Confidence scoring & the escalation gate

**File:** [`services/orchestrator/confidence.ts`](../src/services/orchestrator/confidence.ts)

This is the product-decision heart of the whole system. Full detail in [`docs/ORCHESTRATOR.md`](ORCHESTRATOR.md#confidence-scoring); the short version: confidence is a weighted blend of *intent match strength*, *retrieval strength* (if KB was used), and *backend data availability* (if a tool was used), minus a flat penalty if frustration was detected. Every factor that contributed is returned alongside the score — the "How I answered this" panel renders this exact breakdown, not a black-box number.

Escalation is then decided by a priority-ordered set of checks: explicit human request → compliance-sensitive edge case (currently: foreclosure while the account is overdue) → frustration detected → all backend calls failed → confidence below threshold. Whichever fires first sets the reason shown to the user.

Escalation is **additive, not exclusive** — except for an explicit "talk to a human" request, the assistant still gives its best-effort grounded answer *and* offers a human, rather than refusing to answer.

## Stage 6b — Assembling the grounding package

Everything gathered so far — tool facts, tool failures, retrieved (grounded) chunks, the escalation decision, the customer's name — is assembled into a single `GroundingPackage` object. **This is the only thing the response engine ever sees.** It has no access to the raw customer database or the full knowledge base — only to the specific facts the deterministic pipeline already vetted. That's what makes the "never hallucinate a fact" property structural rather than a prompt instruction. See [`docs/LLM_PROVIDERS.md`](LLM_PROVIDERS.md) for exactly how both response engines consume this.

## Stage 7 — Response composition & memory update

The active response engine (Simulated by default, or Ollama if selected) turns the grounding package into the final answer text — streamed back to the UI token-by-token either way, for a consistent UX regardless of engine.

Finally, `TopicMemory` is updated for the *next* turn: `lastEntity` becomes the current intent's `topicKeyword` (or stays unchanged if this intent doesn't have one, e.g. chitchat — so a "thanks!" doesn't erase what you were just discussing).

## What gets logged

Every completed turn is written to the telemetry store as one `TelemetryEvent` — intent, route, confidence, latency, escalation status, and (once submitted) feedback. That's the entire raw material behind the [admin dashboard](ADMIN_DASHBOARD.md); nothing there is precomputed or faked at the aggregate level.
