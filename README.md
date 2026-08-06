# AI Lending Assistant

[![CI](https://github.com/Kishanruparelia/AI-Lending-Assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/Kishanruparelia/AI-Lending-Assistant/actions/workflows/ci.yml)

**An enterprise-grade, AI-native customer support copilot for digital lending — built end-to-end as a product + engineering case study.**

Ask it about your EMI, loan status, KYC, or foreclosure. It answers from real account data via tool-calling, cites real policy documents via retrieval-augmented generation (RAG), knows when it isn't sure, and hands off to a human when it should. Every one of those decisions is real, readable code — nothing here is a hardcoded demo script.

> **What this is:** a personal product/engineering case study built while preparing for an AI Product Manager interview at a digital lending company, to *practically* understand — not just describe on a slide — how a production support-AI assistant is actually architected: RAG, function calling, confidence-gated escalation, conversation memory, and evaluation. It is not affiliated with or endorsed by any company; all customer, loan, and policy data is synthetic.
>
> **Why it's worth a look if you're evaluating AI product/engineering work:** almost every piece of "AI architecture" in this repo — the router, the retriever, the confidence score, the escalation gate — is deterministic, inspectable TypeScript you can open and read top to bottom, not a black box behind a single LLM prompt. See [*Design principle: deterministic brain, generative voice*](#design-principle-deterministic-brain-generative-voice) below for why that's the point, not a limitation.

---

## Contents

- [Quick start](#quick-start)
- [Testing & evaluation](#testing--evaluation)
- [The problem this is solving](#the-problem-this-is-solving)
- [What it can do](#what-it-can-do)
- [A conversation, traced end-to-end](#a-conversation-traced-end-to-end)
- [Architecture](#architecture)
- [Design principle: deterministic brain, generative voice](#design-principle-deterministic-brain-generative-voice)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Deep-dive docs](#deep-dive-docs)
- [Running with a real local LLM (Ollama)](#running-with-a-real-local-llm-ollama)
- [What's real vs. simulated, and why](#whats-real-vs-simulated-and-why)
- [Design principles](#design-principles)
- [Roadmap / what a real production version would add](#roadmap--what-a-real-production-version-would-add)
- [License](#license)

---

## Quick start

Requires Node 18+.

```bash
git clone <your-fork-url>
cd ai-lending-assistant
npm install
npm run dev
```

Open the printed `localhost` URL. That's it — **no API key, no backend, no database to provision.** The entire AI layer runs in your browser, deterministically, against a small seeded dataset of five mock customers. Switch between them from the sidebar to see different loan states (on-track, overdue, near payoff, rejected application, near credit limit).

```bash
npm run build   # production build (tsc + vite build)
```

---

## Testing & evaluation

```bash
npm run test    # 128 unit + integration tests (Vitest)
npm run eval    # golden-set accuracy eval — 36 real questions, reports intent/route/confidence/escalation accuracy
```

These are two different kinds of check, on purpose: tests answer "does the code work," the eval harness answers "does the AI still get real questions right" (currently **100% intent accuracy** on the golden set) — the second is closer to how a real AI product team actually tracks quality over time. Both run on every push via [GitHub Actions](.github/workflows/ci.yml), and a regression in eval accuracy below 90% fails the build. The eval harness always runs against the deterministic TF-IDF retrieval provider — the embeddings provider's own logic is tested separately with the real model mocked, keeping CI fast and hermetic (see docs/EVALUATION.md). Full writeup: [`docs/EVALUATION.md`](docs/EVALUATION.md).

---

## The problem this is solving

Digital lending support is high-volume and repetitive (EMI amounts, due dates, foreclosure steps) but also high-stakes and regulated (KYC, credit decisions, collections). A support AI for this domain has to do more than chat — it has to:

1. **Answer from the right source.** "What's my EMI?" needs a live account lookup. "How does foreclosure work?" needs policy documentation. Getting this wrong either fabricates a number that's wrong by definition, or recites policy when the customer wanted *their* number.
2. **Never invent numbers.** A wrong EMI figure or a wrong late-fee amount isn't a UX bug, it's a compliance and trust problem.
3. **Know when it doesn't know.** Ambiguous questions, low-confidence retrieval, or a frustrated customer should trigger a human handoff — not a confident-sounding guess.
4. **Remember context.** "Can I pay it early?" only makes sense if the assistant remembers you were just talking about your EMI.
5. **Be measurable.** A product team needs to see volume, escalation rate, retrieval quality, and user feedback to actually improve the thing over time.

This project implements all five, as real working code, for a synthetic but realistic lending product.

---

## What it can do

- **Natural-language chat** over EMI, loan status, outstanding balance, KYC, foreclosure, charges, credit limit, collections, and more (22 recognized intents — see [`intentRules.ts`](src/services/nlu/intentRules.ts)).
- **RAG over a real knowledge base** — 7 policy documents (Loan Policy, KYC, Foreclosure/Closure, Charges, EMI Rules, Collections, FAQs), chunked and retrieved by cosine similarity, with every answer citing the source document, version, and section. **Two swappable retrieval engines**, switchable live from Settings: TF-IDF (instant, zero-download) or real neural sentence embeddings (a genuine multilingual transformer model, [`@huggingface/transformers`](https://github.com/huggingface/transformers.js), running in-browser via WebAssembly — no API key, no server). See [`docs/RAG.md`](docs/RAG.md) for an honest, empirically-tested comparison of when each wins.
- **Tool/function calling** against 8 mock backend APIs (`getEMI`, `getLoanStatus`, `getOutstandingBalance`, `getNextPayment`, `getCreditLimit`, `getCustomerProfile`, `getLoanDetails`, `getRemainingEMIs`) with simulated network latency, modeled after a real REST client.
- **Conversation memory** — "What's my EMI?" → "Can I pay it early?" correctly resolves "it" to the EMI/loan without re-asking.
- **Confidence scoring**, shown transparently per message (intent-match strength, retrieval strength, backend data availability, frustration penalty), gating an automatic **human escalation offer** below threshold — plus a simulated live handoff.
- **Full explainability** — every response has a "How I answered this" panel: route taken, confidence breakdown, exact API calls made (with latency), exact KB chunks retrieved (with similarity scores, including near-misses).
- **Feedback capture** (👍/👎) wired into a live **admin analytics dashboard**: conversation volume, response time, escalation rate, feedback ratio, most common questions, a real RAG-retrieval-accuracy proxy metric, and a clearly-labeled simulated hallucination-rate estimate.
- **Bonus features, all real, none stubbed:** live "Thinking → Searching KB → Calling API → Responding" workflow visualization (animates per turn, not decorative), suggested follow-up questions, simulated token streaming, multi-conversation history, **English/Hindi bilingual support** (UI, response templates, *and* NLU — Hindi-typed questions are understood, not just displayed), and real browser **voice input/output** (Web Speech API, not mocked).

---

## A conversation, traced end-to-end

This is real output from the app (persona: Rohit Sharma, an on-track borrower), included here because it's a better explanation than any diagram of what "grounded" means in practice.

> **You:** What is my EMI?
>
> **Assistant:** Your current EMI is **₹14,475** per month, over a 24-month tenure at 14.5% p.a. You've paid **9 of 24** EMIs so far, with **15 remaining**.
>
> *Route: `tool-call` · Intent: EMI Amount Inquiry · Confidence: 91% · API called: `getEMI()` (673ms)*

> **You:** Can I pay it early?
>
> *(no "loan" or "EMI" mentioned this time — resolved from memory: `lastEntity = "emi"`)*
>
> **Assistant:** You're **not yet eligible** for foreclosure — you've paid 9 of 24 EMIs, and foreclosure opens up once you've paid at least 12. That's **3 more EMI(s)** away.
>
> *Per our Loan Closure Policy — see sources below for the full process and charges.*
>
> **Sources:** Loan Closure Policy v2.1 — *What is Foreclosure* (0.30) · Schedule of Charges v4.2 — *Foreclosure / Prepayment Charges* (0.28) · Loan Closure Policy v2.1 — *Eligibility for Foreclosure* (0.20)
>
> *Route: `hybrid` · Confidence: 100% · APIs called: `getLoanStatus`, `getOutstandingBalance`, `getRemainingEMIs` · KB search: top match "What is Foreclosure" (0.30)*

Notice what happened in that second turn: the eligibility rule ("12 EMIs or 50% of tenure, whichever is lower") is *documented* in the Loan Closure Policy as prose, but it's also implemented as an actual pure function ([`lib/policy.ts`](src/lib/policy.ts)) applied to the customer's real `emisPaid` count from a real tool call. The assistant didn't ask an LLM to do that arithmetic by reading a paragraph — it ran code. That distinction is the whole thesis of this project; more on it below.

For contrast, here's the same question asked by **Anjali Verma**, whose account is overdue:

> **Assistant:** Before foreclosure can be processed, any overdue EMIs and late fees need to be cleared first — that's currently **₹590** in late fees alone, on top of the overdue EMI. Once that's settled, I can help generate a foreclosure quote. I can also connect you with a specialist for this one.
>
> *Confidence: 85% · Escalation offered: **compliance-sensitive** (foreclosure blocked by overdue status, flagged automatically)*

Same question, same code path, different real account state → correctly different answer, correctly gated to a human for the edge case. Nothing about this was hand-scripted per persona.

---

## Architecture

```mermaid
flowchart TD
    U["User message"] --> COREF["Coreference resolution\n('it' → last topic in memory)"]
    COREF --> NLU["Intent classification\n(22 rules, keyword/phrase scoring, EN + HI)"]
    NLU --> SENT["Sentiment check\n(frustration / urgency signals)"]
    SENT --> ROUTE{Route}

    ROUTE -->|tool-call| API["Call mock backend API(s)\ngetEMI, getLoanStatus, ..."]
    ROUTE -->|knowledge-base| RAG["Retrieval over 7 policy docs\n(TF-IDF or neural embeddings)"]
    ROUTE -->|hybrid| BOTH["Both: API call(s) + retrieval\n(e.g. foreclosure eligibility)"]
    ROUTE -->|escalation / chitchat| SKIP["Skip straight to response"]

    API --> CONF
    RAG --> CONF
    BOTH --> CONF
    SKIP --> CONF

    CONF["Confidence scoring\n(weighted: intent match, retrieval\nstrength, data availability, frustration)"] --> GATE{"Below threshold, or\nexplicit human request,\nor compliance-sensitive?"}

    GATE -->|yes| ESC["Escalation offered\n(reason shown to user)"]
    GATE -->|no| PKG
    ESC --> PKG["Grounding package assembled:\nonly vetted facts, no raw DB/KB access"]

    PKG --> ENGINE{Response engine}
    ENGINE -->|default| SIM["Simulated provider\ndeterministic templates, EN/HI"]
    ENGINE -->|optional| OLLAMA["Ollama provider\nlocal LLM phrases the same facts"]

    SIM --> OUT["Streamed to UI:\nanswer + sources + confidence +\nworkflow trace + follow-ups"]
    OLLAMA --> OUT
```

Every box above is a real module, not a conceptual placeholder:

| Stage | Code |
|---|---|
| Coreference | [`services/nlu/coreference.ts`](src/services/nlu/coreference.ts) |
| Intent classification | [`services/nlu/intentClassifier.ts`](src/services/nlu/intentClassifier.ts), [`intentRules.ts`](src/services/nlu/intentRules.ts) |
| Sentiment | [`services/nlu/sentiment.ts`](src/services/nlu/sentiment.ts) |
| Tool calling | [`services/api/`](src/services/api/), registry in [`toolRegistry.ts`](src/services/api/toolRegistry.ts) |
| RAG retrieval | [`services/rag/`](src/services/rag/) (chunker; two providers — TF-IDF and neural [`embeddingProvider.ts`](src/services/rag/embeddingProvider.ts) — behind a shared [`RetrievalProvider`](src/services/rag/types.ts) interface) |
| Confidence scoring | [`services/orchestrator/confidence.ts`](src/services/orchestrator/confidence.ts) |
| Orchestration (ties it all together) | [`services/orchestrator/agentOrchestrator.ts`](src/services/orchestrator/agentOrchestrator.ts) |
| Response engines | [`services/llm/`](src/services/llm/) (simulated + Ollama) |

The full walkthrough — including *why* each decision is made where it is — is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Design principle: deterministic brain, generative voice

The single architectural decision everything else follows from:

**Routing, retrieval, tool-calling, eligibility math, and the escalation gate are all deterministic code. Only the final sentence-level phrasing is generative** (and even then, only if you opt into the Ollama provider — the default engine is deterministic templates too).

Why, when using an LLM for the routing/reasoning step is the more obvious architecture?

- **Auditability.** In a regulated domain, "why did the bot say X" needs an answer better than "the model decided to." Every routing and escalation decision here is a breakpoint-able function you can step through.
- **No hallucination surface on facts.** The response composer is structurally unable to state a number that didn't come from a tool call or a retrieved chunk — there's no step where a model free-generates a rupee figure.
- **Reliability.** Nothing here depends on an external API being up, rate limits, or non-determinism between two runs of the same question.
- **It's a better interview artifact than a prompt.** "We ask GPT-4 to decide" is not a product decision you can defend in depth. A weighted confidence function with named, tunable factors is.

The generative layer is still a first-class, swappable part of the design — see [`docs/LLM_PROVIDERS.md`](docs/LLM_PROVIDERS.md) — it's just scoped to *wording*, not *facts*.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript (strict) + Tailwind CSS v4 | Standard, fast, no framework magic to explain away in an interview |
| State | Zustand (`chatStore`, `settingsStore`, `telemetryStore`) | Minimal boilerplate, easy to trace a single store's responsibility |
| Routing | React Router | Two routes: `/chat`, `/admin` |
| Charts | Recharts | Admin dashboard |
| "Vector DB" | In-memory index (TF-IDF or real embeddings), dependency-free | See [`docs/RAG.md`](docs/RAG.md) — the embeddings are real, only the persistent-database part is stubbed |
| Embeddings (optional) | [`@huggingface/transformers`](https://github.com/huggingface/transformers.js) (transformers.js), in-browser via WASM | Real multilingual sentence embeddings, zero API key, code-split so it only downloads if selected |
| "Backend" | Mock async functions with simulated latency | Swappable for real `fetch()` calls without touching call sites |
| LLM (optional) | [Ollama](https://ollama.com) local HTTP API | Real local inference, zero cost, zero cloud dependency |
| Persistence | `localStorage` (conversations + telemetry) | Zero-setup; the point is the AI logic, not a database layer |
| Testing | [Vitest](https://vitest.dev) (128 tests) + a hand-built eval harness | See [Testing & evaluation](#testing--evaluation) |
| CI | GitHub Actions | Typecheck, build, tests, and eval accuracy gate on every push |

No external API keys are required to run, test, or evaluate this project.

---

## Project structure

```
src/
├── types/            Shared TypeScript types (chat, customer, knowledge, analytics)
├── data/
│   ├── customers.ts        5 seeded personas with real amortization math (not static JSON)
│   └── knowledgeBase/      7 policy documents (the actual RAG corpus)
├── lib/               finance.ts (EMI math), policy.ts (eligibility rules), constants.ts
├── services/
│   ├── api/            Mock backend "REST" layer + the tool-calling registry
│   ├── rag/             Chunking + two RetrievalProviders (TF-IDF, neural embeddings)
│   ├── nlu/              Intent rules/classifier, coreference, sentiment
│   ├── orchestrator/   agentOrchestrator.ts (the core pipeline) + confidence.ts + followUps.ts
│   ├── llm/                Provider interface + Simulated provider + Ollama provider
│   ├── i18n/               English/Hindi UI + response-template strings
│   └── analytics/       Aggregates raw telemetry into dashboard metrics
├── store/              Zustand stores (chat, settings, telemetry, transient UI state)
├── components/
│   ├── chat/            Sidebar, message list/bubble, workflow trace, explainability panel, ...
│   ├── admin/           KPI cards, charts, gauges, activity table
│   └── ui/                Small reusable primitives (Button, Badge, Card, Disclosure, ...)
├── hooks/               useSpeech.ts (real Web Speech API input/output)
└── pages/               ChatPage, AdminPage
```

---

## Deep-dive docs

Written to be readable by someone who knows product but not ML — start here if you want the "how" and "why," not just the "what":

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — the full request lifecycle, step by step
- **[docs/RAG.md](docs/RAG.md)** — what retrieval-augmented generation actually is, from first principles, for both retrieval engines (TF-IDF and real neural embeddings) — plus a head-to-head empirical comparison of when each wins, and what changes in a real production system
- **[docs/ORCHESTRATOR.md](docs/ORCHESTRATOR.md)** — intent routing, confidence scoring, the escalation gate, and the anti-hallucination guardrail, in detail
- **[docs/LLM_PROVIDERS.md](docs/LLM_PROVIDERS.md)** — the Simulated vs. Ollama response engines, and how to run this with a real local model
- **[docs/ADMIN_DASHBOARD.md](docs/ADMIN_DASHBOARD.md)** — what every metric means, and an honest label of what's real vs. illustrative
- **[docs/EVALUATION.md](docs/EVALUATION.md)** — the difference between unit tests and an AI eval harness, and why this project has both

---

## Running with a real local LLM (Ollama)

By default, response *wording* comes from deterministic templates (see the design principle above). If you want to see a real local LLM generate the phrasing instead — while the routing/facts/grounding stay exactly the same deterministic code — you can plug in [Ollama](https://ollama.com):

```bash
brew install ollama        # or see ollama.com for your OS
OLLAMA_ORIGINS=* ollama serve
ollama pull llama3.2
```

Then in the app's sidebar → **Response engine**, switch to "Local LLM (Ollama)" and hit **Test connection**. Full details, including why `OLLAMA_ORIGINS` is needed and what happens if Ollama isn't reachable, are in [`docs/LLM_PROVIDERS.md`](docs/LLM_PROVIDERS.md).

---

## What's real vs. simulated, and why

Being explicit about this is itself a product-thinking point — an AI PM should always know which numbers in a demo are measured and which are illustrative.

| | Status |
|---|---|
| Intent classification, coreference, sentiment | **Real** — rule-based, runs on every message |
| RAG retrieval (TF-IDF, or real neural embeddings via transformers.js) | **Real algorithms** (both), over a **real but small** (7-doc) corpus |
| Tool calls / backend data | **Real function calls**, over **seeded mock data** (no live core banking system, obviously) |
| Confidence score | **Real, computed** from named weighted factors — not a random number |
| RAG retrieval accuracy (admin dashboard) | **Real proxy metric** — % of KB answers whose top match cleared the grounding threshold |
| Estimated hallucination rate (admin dashboard) | **Simulated / illustrative** — there's no human-labeled eval set in this demo to measure against; the dashboard says so, on purpose |
| Response streaming | **Simulated** (client-side reveal) in the default engine; **genuinely real** token streaming when using the Ollama engine |
| Voice input/output | **Real** — actual `SpeechRecognition` / `SpeechSynthesis` browser APIs |

---

## Design principles

- **Trust before automation** — every AI-generated answer is grounded, cited, and confidence-scored before it's shown as fact.
- **Human-in-the-loop, not human-instead-of** — escalation is an *offer* alongside a best-effort answer, not a dead end, except where policy genuinely requires a human (e.g., foreclosure while overdue).
- **Grounded, never invented** — the response layer physically cannot state a number it wasn't handed.
- **Explainability by default** — "why did it say that" is always one click away, not a debug flag.
- **Honest about simulation** — every mocked or illustrative number in the product says so, in the UI, not just in this README.

---

## Roadmap / what a real production version would add

This is scoped intentionally — see [`docs/RAG.md`](docs/RAG.md) and [`docs/LLM_PROVIDERS.md`](docs/LLM_PROVIDERS.md) for the specific "what changes in production" notes. At a system level, a real deployment would add: a **persistent** vector database (pgvector/Pinecone) in place of the in-memory index — the embeddings themselves are already real, only durable/scalable storage is stubbed; a hybrid sparse+dense retrieval merge (reciprocal rank fusion) rather than choosing one provider per query, motivated by this project's own finding that neither wins every case (see docs/RAG.md); real backend/core-banking integration in place of mock APIs; a persisted backend database in place of `localStorage`; human-labeled evaluation sets for real hallucination/accuracy measurement; auth and PII handling; and a real live-agent handoff (chat routing to an actual support queue) in place of the simulated one.

## License

[MIT](LICENSE) — see the license file. Fork it, use it in your own portfolio, adapt it for your own product case study.
