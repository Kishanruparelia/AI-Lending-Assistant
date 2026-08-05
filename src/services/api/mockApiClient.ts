/**
 * Every "backend" call in this project goes through here. It's a stand-in for a real
 * REST/gRPC client hitting core banking / loan-management systems — same shape (async,
 * can fail, has latency), just backed by the in-memory mock dataset instead of a network call.
 * Swapping this for `fetch('/api/...')` later would not require touching any calling code.
 */

export type ApiResult<T> = { ok: true; data: T; latencyMs: number } | { ok: false; error: string; latencyMs: number }

function randomLatency(minMs: number, maxMs: number): number {
  return Math.round(minMs + Math.random() * (maxMs - minMs))
}

export async function withLatency<T>(resolver: () => T, minMs = 250, maxMs = 700): Promise<ApiResult<T>> {
  const latencyMs = randomLatency(minMs, maxMs)
  await new Promise((resolve) => setTimeout(resolve, latencyMs))
  try {
    const data = resolver()
    return { ok: true, data, latencyMs }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unknown error', latencyMs }
  }
}

export class NotFoundError extends Error {}
