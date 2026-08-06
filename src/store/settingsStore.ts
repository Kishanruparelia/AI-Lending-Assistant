import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppLanguage } from '@/types/chat'
import type { ProviderId } from '@/services/llm'
import { DEFAULT_OLLAMA_CONFIG, setOllamaConfig } from '@/services/llm'
import type { RetrievalProviderId } from '@/services/rag'
import { DEFAULT_CUSTOMER_ID } from '@/data/customers'

interface SettingsState {
  language: AppLanguage
  activeCustomerId: string
  providerId: ProviderId
  retrievalProviderId: RetrievalProviderId
  ollamaBaseUrl: string
  ollamaModel: string
  voiceOutputEnabled: boolean
  setLanguage: (language: AppLanguage) => void
  setActiveCustomer: (customerId: string) => void
  setProviderId: (providerId: ProviderId) => void
  setRetrievalProviderId: (retrievalProviderId: RetrievalProviderId) => void
  setOllamaBaseUrl: (baseUrl: string) => void
  setOllamaModel: (model: string) => void
  toggleVoiceOutput: () => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      language: 'en',
      activeCustomerId: DEFAULT_CUSTOMER_ID,
      providerId: 'simulated',
      retrievalProviderId: 'tfidf',
      ollamaBaseUrl: DEFAULT_OLLAMA_CONFIG.baseUrl,
      ollamaModel: DEFAULT_OLLAMA_CONFIG.model,
      voiceOutputEnabled: false,

      setLanguage: (language) => set({ language }),
      setActiveCustomer: (activeCustomerId) => set({ activeCustomerId }),
      setProviderId: (providerId) => set({ providerId }),
      setRetrievalProviderId: (retrievalProviderId) => set({ retrievalProviderId }),
      setOllamaBaseUrl: (baseUrl) => {
        setOllamaConfig({ baseUrl })
        set({ ollamaBaseUrl: baseUrl })
      },
      setOllamaModel: (model) => {
        setOllamaConfig({ model })
        set({ ollamaModel: model })
      },
      toggleVoiceOutput: () => set({ voiceOutputEnabled: !get().voiceOutputEnabled }),
    }),
    {
      name: 'ai-lending-assistant/settings',
      onRehydrateStorage: () => (state) => {
        // The module-level Ollama config (services/llm) lives outside Zustand, so a page
        // reload needs this one nudge to pick back up whatever was persisted.
        if (state) setOllamaConfig({ baseUrl: state.ollamaBaseUrl, model: state.ollamaModel })
      },
    },
  ),
)
