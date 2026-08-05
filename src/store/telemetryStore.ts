import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { TelemetryEvent } from '@/types/analytics'

interface TelemetryState {
  events: TelemetryEvent[]
  logEvent: (event: TelemetryEvent) => void
  setFeedback: (messageId: string, value: 'up' | 'down') => void
  clear: () => void
}

/**
 * One row per assistant turn — this is the raw material the Admin Dashboard aggregates
 * (docs/ADMIN_DASHBOARD.md). Kept separate from chatStore because it's meant to accumulate
 * across every conversation and persona for the life of the session, independent of any
 * single conversation being viewed, renamed, or (in a real product) deleted.
 */
export const useTelemetryStore = create<TelemetryState>()(
  persist(
    (set) => ({
      events: [],
      logEvent: (event) => set((state) => ({ events: [...state.events, event] })),
      setFeedback: (messageId, value) =>
        set((state) => ({
          events: state.events.map((e) => (e.messageId === messageId ? { ...e, feedback: value } : e)),
        })),
      clear: () => set({ events: [] }),
    }),
    { name: 'ai-lending-assistant/telemetry' },
  ),
)
