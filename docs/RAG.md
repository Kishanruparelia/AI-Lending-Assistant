# RAG: how the assistant finds the right policy paragraph

RAG stands for **Retrieval-Augmented Generation**: instead of asking a language model to answer purely from what it memorized during training, you first *retrieve* relevant source text from your own documents, then have the model (or, here, a template) *generate* an answer grounded in that retrieved text. The point is that the answer can cite something real, and can be updated just by changing the source documents — no retraining.

This doc explains, from first principles, how retrieval works in this project — and is explicit about where it's a simplification of what a production system would use.

## The corpus

Seven policy documents, seeded as structured data in [`data/knowledgeBase/`](../src/data/knowledgeBase/): Loan Policy, KYC, Foreclosure (Loan Closure Policy), Charges, EMI Rules, Collections, and FAQs. Each document is a list of `{ heading, body }` sections — for example, the Loan Closure Policy has a "Foreclosure Charges" section and a separate "Eligibility for Foreclosure" section.

## Step 1: Chunking

**File:** [`services/rag/chunker.ts`](../src/services/rag/chunker.ts)

Each *section* of each document becomes one chunk — not a fixed-size sliding window of tokens, which is the more common approach in production RAG systems. Section-level chunking was chosen because these are short, hand-authored policy documents where each section is already a coherent, independently-citable unit. The tradeoff: a fixed-size chunker would scale to arbitrary source documents (a 40-page PDF) without anyone deciding where the boundaries go; section-based chunking needs the source content to already be well-structured. For this project's 7 short documents, that's a fair trade for much cleaner citations ("Source: Loan Closure Policy v2.1 — Foreclosure Charges" reads far better than "Source: chunk 14 of 31").

## Step 2: Turning text into numbers — TF-IDF

**File:** [`services/rag/tfidf.ts`](../src/services/rag/tfidf.ts)

A computer can't compare the *meaning* of two pieces of text directly — it needs both turned into vectors (lists of numbers) it can do math on. **TF-IDF** (Term Frequency–Inverse Document Frequency) is the classic, pre-deep-learning way to do that:

- **Term Frequency**: how often a word appears in *this* chunk. "Foreclosure" appearing 3 times in a short section is a strong signal that section is about foreclosure.
- **Inverse Document Frequency**: how *rare* that word is across the whole corpus. A word like "loan" appears everywhere and tells you almost nothing about which chunk you want; a word like "NACH" or "Digilocker" appears in one or two places and is a much stronger signal when it matches.

Multiplying the two gives each word in each chunk a weight: common-and-frequent-everywhere words score low, rare-and-concentrated words score high. Every chunk becomes a sparse vector of `{word: weight}` pairs (see `vectorize()` in `tfidf.ts`).

A query — the user's question — gets vectorized the *same* way, using the IDF weights already learned from the document corpus.

## Step 3: Comparing vectors — cosine similarity

Two TF-IDF vectors can be compared with **cosine similarity**: treat each as a direction in (very) high-dimensional space, and measure the angle between them. Two chunks about the same topic point in a similar direction (small angle, similarity close to 1); unrelated chunks point in very different directions (similarity close to 0). This is exactly what `cosineSimilarity()` in `tfidf.ts` computes, and it's the same fundamental comparison a real embedding-based vector database uses — the difference is *what* gets vectorized (see below).

The query vector is compared against every chunk vector; the top-K highest-scoring chunks come back, sorted.

## Step 4: What counts as "confidently grounded"

A retrieved chunk only gets used as a *cited fact* in the response if its score clears `RETRIEVAL_SIMILARITY_THRESHOLD` (see [`lib/constants.ts`](../src/lib/constants.ts)). Chunks below that threshold are still shown in the explainability panel (so you can see *what almost matched and why it didn't count*) but are never handed to the response engine as grounding — this is the mechanism that lets a genuinely off-topic question correctly result in low confidence and an escalation offer, instead of the assistant confidently citing a barely-related paragraph.

## Real-world validation

This isn't just theoretical — the retriever was tested against realistic phrasings during development and consistently surfaces the right document:

| Query | Top match |
|---|---|
| "What is the foreclosure process?" | Loan Closure Policy — *Foreclosure / Prepayment Charges* (0.28) |
| "How do I update my KYC?" | KYC & Onboarding Policy — *How to Update Your KYC Details* (0.39) |
| "What happens if I miss an EMI?" | Collections & Delinquency Policy — *What Happens Immediately After a Missed EMI* (0.28) |
| "Can I increase my credit limit?" | Customer Support FAQs — *Am I eligible for a loan top-up or a credit limit increase?* (0.42) |

## Where this differs from a production RAG system

Being direct about this, since it's the single most "simplified for the demo" piece of the architecture:

| | This project | Production system |
|---|---|---|
| Vectorization | TF-IDF (word-frequency statistics) | Neural embeddings (e.g. OpenAI/Voyage/Cohere embedding models) that capture *semantic* meaning, not just word overlap |
| Consequence | Won't match a query and a document that mean the same thing in completely different words (true synonymy with zero shared vocabulary) | Correctly matches "I can't make this month's payment" to a document about "missed EMI" even with no shared words |
| Storage | In-memory array, recomputed on load | A vector database (pgvector, Pinecone, Weaviate, ...) — persistent, scalable to millions of chunks, supports metadata filtering |
| Corpus size | 7 documents, ~38 chunks | Potentially thousands of documents |
| Chunking | Manual, section-based | Often automated (fixed-size windows with overlap), sometimes with an LLM-assisted semantic chunker |

TF-IDF was the right choice *here* specifically because it needs zero external dependencies, zero API calls, and zero cost — which matters when the explicit design goal (see the main README) is a demo that has to work reliably with no network dependency, live, in an interview room. The retrieval *behavior* (rank chunks by relevance, cite the source, threshold what counts as grounded) is otherwise structurally identical to what a production system does — only the vectorization method is simpler.
