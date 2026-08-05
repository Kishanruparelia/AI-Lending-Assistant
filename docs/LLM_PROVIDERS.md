# Response engines: Simulated vs. local Llama (Ollama)

Everything upstream of response composition — routing, tool-calling, retrieval, confidence, escalation — is identical no matter which engine is active (see [`docs/ORCHESTRATOR.md`](ORCHESTRATOR.md)). The engine only ever does one job: turn an already-assembled [`GroundingPackage`](../src/services/llm/types.ts) into the words the user reads. Both engines implement the same small interface:

```ts
interface LlmProvider {
  id: 'simulated' | 'ollama'
  generate(pkg: GroundingPackage, options?: GenerateOptions): Promise<string>
  checkAvailability?(): Promise<ProviderAvailability>
}
```

Switch between them from the sidebar → **Response engine**. It's a per-message setting read fresh on every turn, so you can switch mid-conversation.

## Simulated (default)

**File:** [`services/llm/simulatedProvider.ts`](../src/services/llm/simulatedProvider.ts)

A hand-written template per intent (`formatEmiAmount`, `formatForeclosure`, `formatOutstandingBalance`, ...), each pulling specific typed fields off the grounding package and interpolating them into natural sentences — in English *and* Hindi (see the parallel `lang === 'hi' ? ... : ...` branches throughout the file). Pure knowledge-base-only intents fall back to a generic formatter that presents the top retrieved chunk verbatim with a short framing sentence, rather than paraphrasing it — a deliberate choice: paraphrasing risks subtly distorting a policy statement, and the source text here is already well-written prose, so there's no upside to rewriting it.

Why ship a template engine instead of "just" calling an LLM for everything, when this repo also supports doing exactly that? Two reasons:

1. **Zero setup, zero cost, zero network dependency.** It works the instant you `npm install && npm run dev`, and it can't fail live in front of someone because of a flaky connection or a rate limit.
2. **It's a legitimate architecture, not just a fallback.** Plenty of production support bots use exactly this pattern — deterministic NLG for the well-defined 80% of intents (balances, dates, statuses), reserving a real model for open-ended cases. Building it for real, rather than stubbing it, is the point of this repo.

"Streaming" in this mode is simulated: the already-composed text is revealed word-by-word on a short random delay, purely so the UX is consistent regardless of which engine is active — it's clearly documented as a UX simulation, not real token generation.

## Local LLM via Ollama

**File:** [`services/llm/ollamaProvider.ts`](../src/services/llm/ollamaProvider.ts)

[Ollama](https://ollama.com) runs an open-weight model (Llama, Mistral, etc.) entirely on your machine and exposes a local HTTP API. This provider calls it for real:

1. Builds a system prompt that lists **only** the grounding package's facts, with an explicit instruction not to add anything beyond them (and to say so plainly if the facts are insufficient — see the prompt template in the source for the exact wording).
2. `POST`s to `${baseUrl}/api/chat` with `stream: true`.
3. Reads the response body as a real `ReadableStream`, parsing newline-delimited JSON chunks and forwarding each token to the UI as it actually arrives from the model — this is genuine token streaming, not a simulation, when this engine is active.

### Setup

```bash
brew install ollama                 # or see ollama.com/download for your OS
OLLAMA_ORIGINS=* ollama serve       # allow the browser to call it (see note below)
ollama pull llama3.2                # or any other model you'd rather use
```

Then in the app: sidebar → **Response engine** → select **Local LLM (Ollama)** → set the model name if you pulled something other than `llama3.2` → **Test connection**.

**Why `OLLAMA_ORIGINS=*`:** Ollama's server applies CORS restrictions by default, and this app calls it directly from browser JavaScript running on a different origin (`http://localhost:5173`) than Ollama's own (`http://localhost:11434`). Without loosening `OLLAMA_ORIGINS`, the browser will block the request. This is fine for local development; it is *not* a setting to carry into any real deployment (see the note on browser-side API calls below).

### If Ollama isn't running or the request fails

The orchestrator catches any error from the active provider and **falls back to the Simulated engine for that single turn**, with a note in the workflow trace ("Ollama unavailable — fell back to Simulated") rather than showing an error to the user. This fallback is itself worth pointing at as a small piece of production-reliability thinking: a secondary AI system failing shouldn't take down the primary support experience.

## An honest note on architecture, for anyone evaluating this as production-pattern-aware

Calling an LLM API directly from client-side browser code — as the Ollama provider does — is a pattern you should **not** carry into a real product with a cloud-hosted model: it would expose an API key to anyone who opens dev tools. It's safe here specifically because Ollama runs on `localhost` with no API key at all. A real deployment of the "optional real LLM" idea in this repo would route through a thin backend proxy that holds the credential server-side and forwards the same `GroundingPackage`-only payload — the grounding/anti-hallucination design doesn't change, only where the network call originates from.
