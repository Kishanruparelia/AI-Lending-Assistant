# Testing & evaluation

This project has two distinct layers of automated checking, and the distinction between them is itself worth understanding — it's a real point of AI-product practice, not just a testing-hygiene detail.

## Unit / integration tests — "does the code work"

**Run with:** `npm run test` (or `npm run test:watch` while developing)

128 tests across 12 files, using [Vitest](https://vitest.dev). These check that individual functions and the full pipeline behave correctly against fixed, known inputs — the standard "does this code do what it's supposed to" question. Coverage spans:

- Pure functions: EMI math, foreclosure eligibility, TF-IDF tokenization/scoring, dashboard aggregation ([`src/lib/`](../src/lib/), [`services/rag/tfidf.test.ts`](../src/services/rag/tfidf.test.ts), [`services/analytics/computeStats.test.ts`](../src/services/analytics/computeStats.test.ts))
- The NLU layer: intent classification against every one of the brief's own example questions, in English *and* Hindi ([`intentClassifier.test.ts`](../src/services/nlu/intentClassifier.test.ts)), coreference resolution, sentiment detection
- Confidence scoring, including exact expected values for clean boundary cases ([`confidence.test.ts`](../src/services/orchestrator/confidence.test.ts))
- Full end-to-end orchestrator integration tests — real multi-turn coreference, real persona-dependent foreclosure eligibility, real escalation triggers ([`agentOrchestrator.test.ts`](../src/services/orchestrator/agentOrchestrator.test.ts))
- The neural-embedding retrieval provider's ranking/caching/retry logic ([`embeddingProvider.test.ts`](../src/services/rag/embeddingProvider.test.ts)) — with the real transformer model mocked out. This tests *this project's* code (cosine ranking, chunk-index caching, recovering from a failed model load) rather than the model's actual semantic quality, and deliberately keeps CI from downloading real model weights on every run. See [docs/RAG.md](RAG.md) for how the real model's quality is validated instead: interactively, in the browser.

**Another real bug this suite caught, while writing the embedding-provider tests specifically:** `embeddingProvider.ts`'s chunk-embedding cache stored its promise *before* awaiting it, but never cleared that cache on failure (unlike the model-loading cache next to it, which did). A transient failure part-way through embedding the knowledge base — a dropped connection mid-download, for instance — would have permanently wedged semantic search for the rest of the browser session, since every retry would just replay the same cached rejection. Fixed by clearing the cache in a `.catch()` alongside the successful path, mirroring the pattern the model-loading cache already used correctly.

**A real bug this suite caught during development:** `addMonths()` originally parsed dates in local time but formatted the result via `toISOString()` (always UTC) — silently off by one day for any user in a positive UTC-offset timezone, which includes India, this app's actual target market. A test run in `Asia/Calcutta` caught it immediately; a test run in UTC (a very plausible CI default) would not have. Fixed in [`lib/finance.ts`](../src/lib/finance.ts) by building the date entirely from UTC components instead. This is exactly the kind of bug that's invisible in manual click-through testing (it depends on the tester's own machine timezone) and is precisely what an automated suite is for.

## The eval harness — "does the AI still behave correctly"

**Run with:** `npm run eval`

A test suite tells you the code doesn't crash and functions return what they're supposed to for the inputs you thought to write. It does **not** tell you, in one number, "is this AI assistant still getting real customer questions right after this change" — that's a different question, and it's the one an AI product team actually lives or dies by. That's what [`eval/`](../eval/) is for.

[`eval/goldenSet.ts`](../eval/goldenSet.ts) is a curated set of 36 realistic (question, expected outcome) pairs — covering every one of the brief's own example questions, Hindi phrasings, persona-dependent correctness (the same question asked by five different real accounts), escalation triggers, and deliberately out-of-scope questions that should *not* confidently match anything. [`eval/runEval.ts`](../eval/runEval.ts) runs the real orchestrator against every case and reports:

- **Intent accuracy** — did it classify the right intent
- **Route accuracy** — did it take the right path (tool-call / KB / hybrid / escalation)
- **Confidence** — was it appropriately confident or appropriately unsure
- **Escalation correctness** — did it offer a human at the right moments, for the right reasons
- **Source correctness** — for KB answers, did it cite the right document

...broken down by category, with every failing case shown individually, a full JSON report written to `eval/report.json`, and a **non-zero exit code if intent accuracy drops below 90%** — which is what lets CI gate merges on it (see [below](#continuous-integration)).

This is a small, hand-built version of what "LLM eval" tooling (LangSmith, Braintrust, custom internal harnesses) does at a real company: a versioned golden set, run automatically, with a quality bar the team agrees on. The scale here is 36 cases instead of thousands, and the assistant being tested is deterministic rather than a model with real run-to-run variance — but the *practice* (a golden set + an accuracy threshold + a CI gate) is the same practice, just at project scale.

### Why this doesn't test multi-turn coreference

Golden cases are single-turn by design, to keep each one independently runnable and orderable. Multi-turn conversation memory (the "What's my EMI?" → "Can I pay it early?" chain) *is* covered — just in the Vitest integration suite, not the eval harness — because that's fundamentally a code-correctness question (does memory get threaded through correctly) rather than a content-accuracy question (did it pick the right document). A larger eval harness could add multi-turn scripted conversations as its own case type; scoped out here to keep the harness's one job clear.

### Why this always runs against the TF-IDF retrieval provider

The app has two retrieval engines now — TF-IDF and real neural embeddings, switchable live (see [docs/RAG.md](RAG.md)) — but the golden set always exercises TF-IDF specifically, pinned in [`runEval.ts`](../eval/runEval.ts). It's the deterministic, zero-download path, so accuracy numbers stay exactly reproducible run to run and CI never pays a model-download cost just to answer "did intent classification regress." The embedding provider's *own* logic is still tested (see above), just with the model mocked rather than through this accuracy harness.

## Continuous Integration

**File:** [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)

Every push and pull request runs, in order: typecheck (`tsc -b`) → production build (`vite build`) → the full Vitest suite → the eval harness. If intent accuracy regresses below 90%, the eval step fails the build — a content-quality regression blocks a merge exactly the same way a broken test does. This is intentionally the whole point of building the eval harness as a script with an exit code rather than just a report you might remember to glance at.
