# RAG: how the assistant finds the right policy paragraph

RAG stands for **Retrieval-Augmented Generation**: instead of asking a language model to answer purely from what it memorized during training, you first *retrieve* relevant source text from your own documents, then have the model (or, here, a template) *generate* an answer grounded in that retrieved text. The point is that the answer can cite something real, and can be updated just by changing the source documents — no retraining.

This doc explains, from first principles, how retrieval works in this project, including a design decision worth calling out up front: **there are two interchangeable retrieval engines**, switchable live from Settings, and both are genuinely real (not one "real" and one "fake demo" version).

## The corpus

Seven policy documents, seeded as structured data in [`data/knowledgeBase/`](../src/data/knowledgeBase/): Loan Policy, KYC, Foreclosure (Loan Closure Policy), Charges, EMI Rules, Collections, and FAQs. Each document is a list of `{ heading, body }` sections — for example, the Loan Closure Policy has a "Foreclosure Charges" section and a separate "Eligibility for Foreclosure" section.

## Step 1: Chunking

**File:** [`services/rag/chunker.ts`](../src/services/rag/chunker.ts)

Each *section* of each document becomes one chunk — not a fixed-size sliding window of tokens, which is the more common approach in production RAG systems. Section-level chunking was chosen because these are short, hand-authored policy documents where each section is already a coherent, independently-citable unit. The tradeoff: a fixed-size chunker would scale to arbitrary source documents (a 40-page PDF) without anyone deciding where the boundaries go; section-based chunking needs the source content to already be well-structured. For this project's 7 short documents, that's a fair trade for much cleaner citations ("Source: Loan Closure Policy v2.1 — Foreclosure Charges" reads far better than "Source: chunk 14 of 31"). Both retrieval engines below share this exact same chunk set — chunking is a one-time step upstream of either.

## Two retrieval engines, one interface

**Files:** [`services/rag/types.ts`](../src/services/rag/types.ts), [`services/rag/tfidfProvider.ts`](../src/services/rag/tfidfProvider.ts), [`services/rag/embeddingProvider.ts`](../src/services/rag/embeddingProvider.ts)

Both engines implement the same small `RetrievalProvider` interface (`search(query, topK)`, plus a per-provider grounding threshold) — the exact same pluggable-provider shape `services/llm/` already uses for Simulated vs. Ollama response generation. The orchestrator doesn't know or care which one is active; it just calls `provider.search(...)`. Switch between them from the sidebar (**Settings → Retrieval engine**) mid-conversation, and the explainability panel on each past message remembers which engine actually produced *that* message's citations, so history stays accurate even after switching.

| | Keyword Search (TF-IDF) | Semantic Search (Neural Embeddings) |
|---|---|---|
| What it compares | Shared vocabulary (word overlap, weighted by rarity) | Actual meaning — a real transformer model's understanding of the sentence |
| Where it runs | Pure arithmetic, instant | A real ML model, in-browser, via WebAssembly — [`@huggingface/transformers`](https://github.com/huggingface/transformers.js), no API key, no server |
| First-use cost | None | Downloads the model once (~471MB fp32 / ~118MB int8-quantized, cached by the browser afterward — see below) |
| Can rank a zero-shared-vocabulary paraphrase at all | Often can't — score effectively 0 | Usually can, to varying degrees — see the head-to-head comparison below |
| Dependency-free / zero cost | Yes | Yes (no API key or server either — inference happens on the visitor's own machine) |

Both are "real" RAG in the sense that matters most for this project: deterministic ranking code decides what's relevant, not an LLM guessing. They differ in *how* relevance is computed — and that difference is genuinely educational to compare side by side, which is the actual reason both exist here rather than just picking one. It's tempting to summarize that difference as "embeddings just win," but live testing below shows a more honest, more useful picture: embeddings usually do better on true paraphrases, but not uniformly, and TF-IDF still wins some head-to-head comparisons outright.

## Path A: TF-IDF (keyword search)

**File:** [`services/rag/tfidf.ts`](../src/services/rag/tfidf.ts)

A computer can't compare the *meaning* of two pieces of text directly — it needs both turned into vectors (lists of numbers) it can do math on. **TF-IDF** (Term Frequency–Inverse Document Frequency) is the classic, pre-deep-learning way to do that:

- **Term Frequency**: how often a word appears in *this* chunk. "Foreclosure" appearing 3 times in a short section is a strong signal that section is about foreclosure.
- **Inverse Document Frequency**: how *rare* that word is across the whole corpus. A word like "loan" appears everywhere and tells you almost nothing about which chunk you want; a word like "NACH" or "Digilocker" appears in one or two places and is a much stronger signal when it matches.

Multiplying the two gives each word in each chunk a weight: common-and-frequent-everywhere words score low, rare-and-concentrated words score high. Every chunk becomes a *sparse* vector of `{word: weight}` pairs (see `vectorize()` in `tfidf.ts`) — sparse because most words in the vocabulary don't appear in most chunks at all, so most weights are implicitly zero. A query gets vectorized the same way, using the IDF weights already learned from the corpus.

**The hard limit of this approach**: it only ever matches shared vocabulary. "I can't make this month's payment" and "missed EMI" mean almost the same thing to a person, but if the exact word "payment" (stemmed) isn't already a rare, weighted term shared with the "missed EMI" document, TF-IDF has no way to know they're related. This is exactly the gap Path B closes.

## Path B: Neural embeddings (semantic search)

**File:** [`services/rag/embeddingProvider.ts`](../src/services/rag/embeddingProvider.ts)

Instead of counting shared words, a **sentence embedding model** — a real transformer neural network, [`Xenova/paraphrase-multilingual-MiniLM-L12-v2`](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2), the same architecture family behind modern production embedding APIs — reads the *whole sentence* and outputs a 384-number vector meant to capture its meaning: sentences with similar meaning end up as nearby points in that 384-dimensional space, regardless of which specific words were used. This is genuinely the same category of technique a production RAG system (OpenAI/Voyage/Cohere embeddings + a vector database) uses — the difference from those is *where* it runs and *what* model size that constrains, not the underlying method.

**Why in-browser, and why this specific model:**
- Runs entirely client-side via WebAssembly (`transformers.js`, from Hugging Face) — no API key, no server round-trip, no per-query cost, consistent with this whole project's "no network dependency required" design goal (see the main README).
- Chosen **multilingual** on purpose, even though it costs a larger download than an English-only equivalent (e.g. `all-MiniLM-L6-v2`, ~23MB quantized) — this app has real, tested Hindi support, and an English-only embedding model would silently produce close-to-meaningless similarity scores on Hindi queries. The size/quality tradeoff was resolved in favor of correctness for a feature the app actually ships.
- **First load cost is real** (~15-30s on typical broadband for the quantized weights) but one-time: the browser caches the model via the standard Cache Storage API, so every reload and every future visit after the first is near-instant. If you're about to demo this live, open Settings → Retrieval engine → Semantic Search once beforehand so the cache is warm.

**Mechanically**, once the model is loaded: every KB chunk gets embedded once (batched, cached for the session — see `getChunkIndex()`), the query gets embedded the same way, and both use `normalize: true` so the vectors are unit-length — which means a plain **dot product** *is* cosine similarity (no separate magnitude division needed, unlike the TF-IDF path below).

## Comparing vectors — cosine similarity

Whichever path produced the vectors, they're compared with **cosine similarity**: treat each as a direction in (very) high-dimensional space, and measure the angle between them. Two chunks about the same topic point in a similar direction (small angle, similarity close to 1); unrelated chunks point in very different directions (similarity close to 0). `tfidf.ts`'s `cosineSimilarity()` does the general-case version (with magnitude normalization) for TF-IDF's sparse vectors; `embeddingProvider.ts` uses the cheaper pre-normalized dot product for the embedding path. Either way, the query vector is compared against every chunk vector, and the top-K highest-scoring chunks come back, sorted.

## What counts as "confidently grounded" — and why the threshold isn't one number

A retrieved chunk only gets used as a *cited fact* in the response if its score clears the active provider's `groundingThreshold`. Chunks below that threshold are still shown in the explainability panel (so you can see *what almost matched and why it didn't count*) but are never handed to the response engine as grounding — this is the mechanism that lets a genuinely off-topic question correctly result in low confidence and an escalation offer, instead of the assistant confidently citing a barely-related paragraph.

Critically, **TF-IDF and embedding scores live on different scales**, so this can't be a single global constant — each provider carries its own calibration:

| | `groundingThreshold` | `goodScore` (confidence normalization) | `topK` |
|---|---|---|---|
| TF-IDF | 0.12 | 0.3 | 4 |
| Embeddings | 0.4 | 0.6 | 8 |

Sparse TF-IDF cosine similarity is typically *low* even for a great match (few words are shared out of a large vocabulary), so its thresholds sit low. Dense sentence embeddings sit on a much higher baseline — even semantically unrelated sentences commonly score 0.1–0.3 on this model, while genuine topical matches land 0.45 and up — so using TF-IDF's threshold for embedding scores would either ground almost everything (threshold too low) or need re-deriving anyway. `confidence.ts`'s `retrievalGoodScore` parameter and `agentOrchestrator.ts` read these per-provider, not a hardcoded value — see `RetrievalProvider` in `types.ts`.

## Real-world validation

The TF-IDF path was tested against realistic phrasings during development and consistently surfaces the right document:

| Query | Top match |
|---|---|
| "What is the foreclosure process?" | Loan Closure Policy — *Foreclosure / Prepayment Charges* (0.28) |
| "How do I update my KYC?" | KYC & Onboarding Policy — *How to Update Your KYC Details* (0.39) |
| "What happens if I miss an EMI?" | Collections & Delinquency Policy — *What Happens Immediately After a Missed EMI* (0.28) |
| "Can I increase my credit limit?" | Customer Support FAQs — *Am I eligible for a loan top-up or a credit limit increase?* (0.42) |

The embedding path's *ranking logic* (cosine math, sorting, caching, retry-after-failure) is covered by [`embeddingProvider.test.ts`](../src/services/rag/embeddingProvider.test.ts) against a mocked model — deliberately not the real model weights, to keep CI fast and hermetic (see docs/EVALUATION.md). Its actual semantic quality was validated interactively in the browser instead, since a live neural model's precise output can drift slightly across model/runtime versions in a way hand-authored TF-IDF math never does. That interactive testing produced a more interesting, more honest result than "embeddings just wins," and it's worth showing rather than glossing over.

### Embeddings vs. TF-IDF, head to head, on paraphrases that share almost no vocabulary with the target document

Three variations on "I can't pay this month," none of which contain the words "EMI" or "missed," run against both providers' full ranking (which chunk rank did *"What Happens Immediately After a Missed EMI"* land at, and with what score):

| Query | TF-IDF | Embeddings |
|---|---|---|
| "I'm a bit short on cash this month and might not be able to send my installment on time" | rank 36, score 0 (effectively invisible) | **rank 16, score 0.307** |
| "What if I can't pay my loan installment this month" | rank 9, score 0.067 | rank 13, score 0.378 |
| "I won't be able to pay on time, what happens" | **rank 1, score 0.144** | rank 5, score 0.429 |

Neither provider wins every round. Embeddings clearly wins the first case (TF-IDF essentially can't see the connection at all; embeddings at least gets it into striking range) but loses the third outright to TF-IDF's simple keyword overlap ("pay," "time"). This is a realistic, known property of retrieval systems, not a flaw specific to this implementation — it's exactly why production systems increasingly run *both* a sparse and a dense retriever and merge the results (reciprocal rank fusion) rather than picking one. That merge is real added complexity this project doesn't implement (see the gaps table below) — the provider toggle here lets you compare the two directly instead, which is arguably more instructive for understanding the tradeoff than a single hybrid score would be.

Where embeddings win unambiguously, no caveats needed: Hindi. "केवाईसी अपडेट कैसे करें" ("how to update KYC") scores **0.531** against *How to Update Your KYC Details* — comfortably clear of the grounding threshold. TF-IDF's Hindi handling (see the Devanagari-preserving tokenizer in `tfidf.ts`) works too, but only by matching literal shared Hindi words; the embedding model's multilingual training means it isn't limited to that, which is the concrete payoff of choosing the (larger, slower-loading) multilingual model over an English-only one.

**What this comparison directly motivated:** the third row's match (0.429) clears the embeddings `groundingThreshold` (0.4) — it was genuinely good enough to cite — but at `topK=4` (TF-IDF's value, which embeddings originally inherited) it would have been silently cut off before the threshold check ever saw it. That's why embeddings' `topK` is 8, not 4 (see the calibration table above): evidence-based, from this exact test, not a guess.

## Where this still differs from a large-scale production RAG system

Being direct about what's left, now that vectorization itself is genuinely real on the embeddings path:

| | This project | Large-scale production system |
|---|---|---|
| Storage | In-memory array, recomputed each session | A vector database (pgvector, Pinecone, Weaviate, ...) — persistent, scalable to millions of chunks, supports metadata filtering |
| Corpus size | 7 documents, ~38 chunks | Potentially thousands of documents |
| Chunking | Manual, section-based | Often automated (fixed-size windows with overlap), sometimes with an LLM-assisted semantic chunker |
| Embedding model size | A small (118MB quantized) model chosen for in-browser download feasibility | Server-side models with no download-size constraint at all |
| Retrieval | Single-stage (embed + cosine top-K) | Often two-stage: a fast first-pass retriever followed by a slower, more accurate re-ranker model |

None of these are things TF-IDF-vs-embeddings fixes — they're about *scale and infrastructure*, which is a deliberately different axis from *does the matching actually understand meaning* (which embeddings now genuinely do, in-browser, for both English and Hindi, at zero cost). Both providers stay dependency-free and API-key-free, which matters when the explicit design goal (see the main README) is a demo that has to work reliably with no network dependency, live, in an interview room.
