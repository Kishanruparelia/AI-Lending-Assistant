import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppLanguage, AssistantMeta, ChatMessage, Conversation, TopicMemory, WorkflowStep } from '@/types/chat'
import { useSettingsStore } from './settingsStore'
import { useTelemetryStore } from './telemetryStore'
import { orchestrate } from '@/services/orchestrator/agentOrchestrator'
import { t } from '@/services/i18n/strings'

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** Placeholder meta for a message that's still in flight — `workflow` fills in live via
 * onStage as the orchestrator progresses, before the real result (confidence, sources, ...)
 * is known. Replaced wholesale once orchestrate() resolves. */
function pendingMeta(): AssistantMeta {
  return {
    route: 'clarification',
    intent: 'pending',
    intentLabel: '',
    confidence: 0,
    confidenceFactors: [],
    sources: [],
    toolCalls: [],
    workflow: [],
    followUps: [],
    escalationOffered: false,
    escalationReason: null,
    latencyMs: 0,
  }
}

function emptyMemory(): TopicMemory {
  return { lastIntentId: null, lastEntity: null, lastLoanQuestion: null }
}

function createConversation(customerId: string, language: AppLanguage): Conversation {
  const now = Date.now()
  return {
    id: createId('conv'),
    title: 'New conversation',
    customerId,
    createdAt: now,
    updatedAt: now,
    messages: [],
    memory: emptyMemory(),
    escalated: false,
    language,
  }
}

interface ChatState {
  conversations: Record<string, Conversation>
  /** Most-recent-first; Zustand/localStorage don't guarantee object key order, so the sidebar list order lives here. */
  conversationOrder: string[]
  activeConversationId: string | null
  streamingMessageId: string | null

  activeConversation: () => Conversation | null
  newConversation: () => string
  selectConversation: (id: string) => void
  ensureConversationForCustomer: (customerId: string) => string
  sendMessage: (text: string) => Promise<void>
  setFeedback: (messageId: string, value: 'up' | 'down') => void
  escalateToHuman: (conversationId: string) => void
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: {},
      conversationOrder: [],
      activeConversationId: null,
      streamingMessageId: null,

      activeConversation: () => {
        const { activeConversationId, conversations } = get()
        return activeConversationId ? (conversations[activeConversationId] ?? null) : null
      },

      newConversation: () => {
        const { language, activeCustomerId } = useSettingsStore.getState()
        const conv = createConversation(activeCustomerId, language)
        set((state) => ({
          conversations: { ...state.conversations, [conv.id]: conv },
          conversationOrder: [conv.id, ...state.conversationOrder],
          activeConversationId: conv.id,
        }))
        return conv.id
      },

      selectConversation: (id) => {
        if (get().conversations[id]) set({ activeConversationId: id })
      },

      ensureConversationForCustomer: (customerId) => {
        const { conversations, conversationOrder, activeConversationId } = get()
        const active = activeConversationId ? conversations[activeConversationId] : null
        if (active && active.customerId === customerId) return active.id

        const existing = conversationOrder.find((id) => conversations[id]?.customerId === customerId)
        if (existing) {
          set({ activeConversationId: existing })
          return existing
        }
        return get().newConversation()
      },

      sendMessage: async (text) => {
        const trimmed = text.trim()
        if (!trimmed) return

        const settings = useSettingsStore.getState()
        let convId = get().activeConversationId
        if (!convId || !get().conversations[convId]) {
          convId = get().newConversation()
        }
        const activeId = convId
        const conv = get().conversations[activeId]

        const userMessage: ChatMessage = { id: createId('msg'), role: 'user', content: trimmed, createdAt: Date.now() }
        const assistantId = createId('msg')
        const assistantPlaceholder: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: '',
          createdAt: Date.now(),
          streaming: true,
          feedback: null,
          meta: pendingMeta(),
        }
        const autoTitle = conv.messages.length === 0 ? trimmed.slice(0, 60) + (trimmed.length > 60 ? '…' : '') : conv.title

        set((state) => {
          const target = state.conversations[activeId]
          return {
            conversations: {
              ...state.conversations,
              [activeId]: { ...target, title: autoTitle, messages: [...target.messages, userMessage, assistantPlaceholder], updatedAt: Date.now() },
            },
            streamingMessageId: assistantId,
          }
        })

        const appendToken = (chunk: string) => {
          set((state) => {
            const target = state.conversations[activeId]
            if (!target) return state
            return {
              conversations: {
                ...state.conversations,
                [activeId]: {
                  ...target,
                  messages: target.messages.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)),
                },
              },
            }
          })
        }

        const appendStage = (step: WorkflowStep) => {
          set((state) => {
            const target = state.conversations[activeId]
            if (!target) return state
            return {
              conversations: {
                ...state.conversations,
                [activeId]: {
                  ...target,
                  messages: target.messages.map((m) =>
                    m.id === assistantId && m.meta ? { ...m, meta: { ...m.meta, workflow: [...m.meta.workflow, step] } } : m,
                  ),
                },
              },
            }
          })
        }

        try {
          const result = await orchestrate(
            {
              userText: trimmed,
              customerId: conv.customerId,
              memory: conv.memory,
              language: settings.language,
              providerId: settings.providerId,
              retrievalProviderId: settings.retrievalProviderId,
            },
            appendToken,
            appendStage,
          )

          set((state) => {
            const target = state.conversations[activeId]
            if (!target) return state
            return {
              conversations: {
                ...state.conversations,
                [activeId]: {
                  ...target,
                  memory: result.updatedMemory,
                  escalated: target.escalated || result.meta.escalationOffered,
                  messages: target.messages.map((m) =>
                    m.id === assistantId ? { ...m, content: result.content, meta: result.meta, streaming: false } : m,
                  ),
                },
              },
              streamingMessageId: null,
            }
          })

          useTelemetryStore.getState().logEvent({
            id: createId('evt'),
            conversationId: activeId,
            messageId: assistantId,
            timestamp: Date.now(),
            customerId: conv.customerId,
            questionText: trimmed,
            intentLabel: result.meta.intentLabel,
            route: result.meta.route,
            confidence: result.meta.confidence,
            retrievalTopScore: result.meta.sources[0]?.similarity ?? null,
            retrievalProviderId: result.meta.retrievalProviderId ?? null,
            latencyMs: result.meta.latencyMs,
            escalated: result.meta.escalationOffered,
            escalationReason: result.meta.escalationReason,
            feedback: null,
            language: settings.language,
          })
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Something went wrong generating a response.'
          set((state) => {
            const target = state.conversations[activeId]
            if (!target) return state
            return {
              conversations: {
                ...state.conversations,
                [activeId]: {
                  ...target,
                  messages: target.messages.map((m) => (m.id === assistantId ? { ...m, content: `Something went wrong: ${message}`, streaming: false } : m)),
                },
              },
              streamingMessageId: null,
            }
          })
        }
      },

      setFeedback: (messageId, value) => {
        set((state) => {
          const convId = Object.keys(state.conversations).find((id) => state.conversations[id].messages.some((m) => m.id === messageId))
          if (!convId) return state
          const target = state.conversations[convId]
          return {
            conversations: {
              ...state.conversations,
              [convId]: {
                ...target,
                messages: target.messages.map((m) => (m.id === messageId ? { ...m, feedback: value } : m)),
              },
            },
          }
        })
        useTelemetryStore.getState().setFeedback(messageId, value)
      },

      escalateToHuman: (conversationId) => {
        const conv = get().conversations[conversationId]
        if (!conv) return
        const strings = t(conv.language, 'escalationConnecting')
        const connectingMessage: ChatMessage = {
          id: createId('msg'),
          role: 'system',
          content: strings,
          createdAt: Date.now(),
          isEscalationHandoff: true,
        }
        set((state) => {
          const target = state.conversations[conversationId]
          if (!target) return state
          return {
            conversations: {
              ...state.conversations,
              [conversationId]: { ...target, escalated: true, messages: [...target.messages, connectingMessage], updatedAt: Date.now() },
            },
          }
        })
        setTimeout(() => {
          const target = get().conversations[conversationId]
          if (!target) return
          const joinedMessage: ChatMessage = {
            id: createId('msg'),
            role: 'system',
            content: t(target.language, 'escalationConnected'),
            createdAt: Date.now(),
            isEscalationHandoff: true,
          }
          set((state) => {
            const t2 = state.conversations[conversationId]
            if (!t2) return state
            return {
              conversations: { ...state.conversations, [conversationId]: { ...t2, messages: [...t2.messages, joinedMessage], updatedAt: Date.now() } },
            }
          })
        }, 1400)
      },
    }),
    {
      name: 'ai-lending-assistant/chat',
      partialize: (state) => ({
        conversations: state.conversations,
        conversationOrder: state.conversationOrder,
        activeConversationId: state.activeConversationId,
      }),
      onRehydrateStorage: () => (state) => {
        // A message can only ever be persisted mid-stream if the tab closed at exactly the
        // wrong instant; there's no in-flight request to resume after a reload, so clear it
        // rather than leave a bubble stuck on "typing" forever.
        if (!state) return
        for (const conv of Object.values(state.conversations)) {
          for (const m of conv.messages) {
            if (m.streaming) m.streaming = false
          }
        }
        state.streamingMessageId = null
      },
    },
  ),
)
