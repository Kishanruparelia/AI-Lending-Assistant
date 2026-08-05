# Admin dashboard: what every metric means

**File:** [`components/admin/AdminDashboard.tsx`](../src/components/admin/AdminDashboard.tsx), computed by [`services/analytics/computeStats.ts`](../src/services/analytics/computeStats.ts)

The dashboard is not a static mockup — it recomputes from real state every time you visit `/admin`. Every conversation you have in `/chat` (any persona, any language) writes one `TelemetryEvent` per assistant turn to the telemetry store; the dashboard aggregates whatever's actually in there. Go ask the assistant a few things, then check the dashboard — the numbers move.

This doc exists because an AI product should always be honest about which of its own metrics are measured versus illustrative — the dashboard itself says so inline, but here's the detail.

## The KPI row

| Metric | How it's computed | Real or illustrative |
|---|---|---|
| **Total conversations** | Count of conversation objects in the chat store | Real |
| **Avg response time** | Mean of `latencyMs` across all logged turns — full pipeline time, coreference through response composition | Real (note: browsers throttle JS timers in backgrounded tabs, which can inflate this if you're not actively looking at the tab while it streams — that's a browser characteristic, not a measurement bug) |
| **Human escalations** | Count and % of turns where `escalationOffered` was true | Real |
| **Positive feedback** | 👍 ÷ (👍 + 👎) across all rated turns | Real, but only reflects turns a user actually rated |

## Most common questions

Grouped by **intent label**, not raw question text — "What's my EMI?" and "how much do I owe monthly" both count toward "EMI Amount Inquiry" if the classifier resolved them to the same intent (see [`docs/ARCHITECTURE.md`](ARCHITECTURE.md#stage-2--intent-classification)). This is more useful than literal-text grouping (which would rarely find two identical questions) and doubles as a live view into whether the intent taxonomy is well-designed — if one bucket dominates everything, that's a signal the taxonomy is too coarse; if nothing ever repeats, it's a signal the phrase rules are too narrow.

## User feedback

Straightforward 👍/👎 counts from [`FeedbackButtons`](../src/components/chat/FeedbackButtons.tsx), rendered as a donut chart. Feedback is stored per-message in both the conversation itself and the telemetry event for that turn (see [`store/chatStore.ts`](../src/store/chatStore.ts) `setFeedback` and [`store/telemetryStore.ts`](../src/store/telemetryStore.ts)).

## RAG retrieval accuracy — real proxy metric

Computed as: of every turn that used the knowledge base (route `knowledge-base` or `hybrid`), what share had a top retrieval score at or above `RETRIEVAL_SIMILARITY_THRESHOLD` (see [`lib/constants.ts`](../src/lib/constants.ts))?

This **is** a real, live-computed number — it's just a *proxy* for accuracy rather than the real thing, because "accuracy" in the true sense requires a human-labeled set of (question, correct document) pairs to check retrieval against, which doesn't exist in this demo. What it actually measures is *retrieval confidence hit-rate*: how often the system itself believed it found good grounding. In a real production system, this same dashboard slot would be backed by periodic human-graded relevance sampling.

## Estimated hallucination rate — clearly simulated

This one is explicitly **not** a real measurement, and the UI says so directly under the gauge. There is no way to measure hallucination without a human (or a very carefully validated LLM-judge) checking generated answers against ground truth — building that evaluation pipeline is out of scope for this demo.

What's shown instead is a small illustrative number (1–8%) that nudges based on the *average confidence of non-escalated answers this session* — lower average confidence among the answers that weren't escalated produces a slightly higher illustrative estimate, and vice versa (see `computeDashboardStats` in `computeStats.ts` for the exact formula). It moves in a plausible direction as you use the app, which makes it feel alive in a demo, but it is not measuring real hallucination and is labeled "(simulated)" for exactly that reason. Shipping a fake-precise number here would be a worse product decision than an honestly-labeled illustrative one — that's the actual point being demonstrated by this metric existing at all.

## Recent activity table

The raw material behind every metric above, in one place: the 12 most recent turns with customer, question, resolved intent, route taken, confidence, escalation flag, and feedback. Useful for exactly the kind of spot-checking a real support-ops team would do — "show me the low-confidence ones from today."
