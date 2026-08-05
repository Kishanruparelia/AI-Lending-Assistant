# The orchestrator: routing, confidence, and the escalation gate

This doc covers the three product decisions that matter most in an AI support assistant — and are the easiest to hand-wave in a demo instead of actually building. All three are real code here.

## Why routing is rule-based, not model-based

A more "modern" architecture would hand the user's message straight to an LLM with a list of available tools and let it decide — via function calling — whether to search documents, call an API, or ask a clarifying question. That's a legitimate pattern, and [`docs/LLM_PROVIDERS.md`](LLM_PROVIDERS.md) explains how this project could be extended to do exactly that with the Ollama provider.

It's deliberately **not** how this project routes by default, for a specific reason: in a regulated fintech context, *which system of record gets queried, and when a human gets looped in* are decisions a product and compliance team need to be able to read, test, and sign off on independently of any one model's behavior on any one day. A rule like

```ts
{
  id: 'foreclosure',
  route: 'hybrid',
  tools: ['getLoanStatus', 'getOutstandingBalance', 'getRemainingEMIs'],
  phrases: ['close my loan', 'foreclose', 'pay it early', ...],
}
```

is a single, readable, unit-testable artifact. "The model generally calls the right tool" is a much harder thing to audit, especially across model version upgrades. This is why the README frames it as *deterministic brain, generative voice* — the "brain" (what to look up, what counts as confident, when to escalate) is explicit code; only the "voice" (how to phrase the answer) is ever generative.

## Confidence scoring

**File:** [`services/orchestrator/confidence.ts`](../src/services/orchestrator/confidence.ts)

Confidence is a weighted average of whichever of these signals are relevant to the current turn's route:

- **Intent classification strength** (0–1) — how strong the winning phrase match was, from the classifier in [`docs/ARCHITECTURE.md`](ARCHITECTURE.md#stage-2--intent-classification).
- **Knowledge base retrieval strength** (0–1) — the top chunk's cosine similarity score, normalized against `RETRIEVAL_GOOD_SCORE` (a score at or above that constant counts as "fully confident" — see [`docs/RAG.md`](RAG.md) for why raw TF-IDF scores are typically well under 1.0 even for a strong match).
- **Backend data availability** (0, 0.5, or 1) — did every tool call this turn succeed, some, or none?

These are combined as a weighted average (weights shift depending on whether the route is tool-call-only, KB-only, or hybrid — see the `intentWeight`/retrieval-weight/tool-weight logic in the source), then a flat **frustration penalty** is subtracted if the sentiment check flagged the message.

Two routes are special-cased outright rather than computed: `chitchat` (greetings/thanks) is always high-confidence — there's nothing to get wrong — and an explicit human request is confidence-neutral, since the user's own request already settles the outcome.

Every factor that contributed — including the frustration penalty, shown as a visible negative bar — is returned alongside the final number and rendered directly in the "How I answered this" panel. This was a deliberate choice over just showing a percentage: a number without its inputs isn't explainable, it's just a different kind of black box.

## The escalation gate

Escalation is decided by checking, **in priority order**, whether any of these are true:

1. **Explicit request** — the user asked for a human, in English or Hindi ("talk to an agent", "मुझे किसी व्यक्ति से बात करनी है").
2. **Compliance-sensitive** — currently the one hardcoded business rule: a foreclosure request while the account is overdue. Real policy (see the Loan Closure Policy in the knowledge base) says overdue amounts can't be rolled into a foreclosure quote, so this case gets routed to a human rather than the assistant trying to explain a multi-step remediation on its own.
3. **Frustration detected** — even a technically-correct answer to a clearly frustrated customer should offer a way to a human.
4. **All backend calls failed** — the assistant has no real data to answer with; saying so and offering a human beats guessing.
5. **Confidence below `ESCALATION_CONFIDENCE_THRESHOLD`** (see [`lib/constants.ts`](../src/lib/constants.ts), default 0.6) — the general-purpose fallback.

Whichever check fires first sets the `escalationReason`, which the UI translates into a specific, honest message ("This needs a manual review per policy" vs. "The assistant wasn't fully confident in this answer") — the user sees *why*, not just *that*.

Critically, escalation in this project is **additive**: except for an explicit human request, the assistant still composes and shows its best-effort grounded answer, with an `EscalationCard` offered alongside it. This mirrors the brief's "trust before automation" principle — the goal is a safety net, not a wall that blocks the customer from getting anything until a human is free.

## The anti-hallucination guardrail, structurally

The mechanism that actually prevents invented facts isn't a prompt instruction — it's the shape of the data. By the time a response is composed, the only facts available to *any* response engine are inside a `GroundingPackage`:

```ts
interface GroundingPackage {
  toolFacts: ToolResultFact[]      // only what tool calls actually returned
  kbChunks: RetrievedChunk[]       // only chunks that cleared the grounding threshold
  // ...no reference to the raw customer database or the full knowledge base
}
```

The Simulated response engine's templates ([`services/llm/simulatedProvider.ts`](../src/services/llm/simulatedProvider.ts)) can *only* read fields off this object — there's no code path back to raw data. The Ollama engine is given the same restricted package and is explicitly instructed (system prompt) to use only what's listed and say so if it's insufficient — see [`docs/LLM_PROVIDERS.md`](LLM_PROVIDERS.md) for why that's a meaningfully weaker guarantee than the structural one, and why the routing/facts layer staying deterministic matters regardless of which response engine is active.

One more example of "policy as code, not just as prose": the foreclosure eligibility rule ("12 EMIs or 50% of tenure, whichever is lower") is written in plain English in the Loan Closure Policy document *and* implemented as a pure function in [`lib/policy.ts`](../src/lib/policy.ts), applied to the customer's real `emisPaid`/`tenureMonths` from a real tool call. Numeric/eligibility rules like this are computed in code rather than left for a model to infer correctly from a paragraph at answer time — see the comment at the top of `lib/policy.ts` for the same note in-repo.
