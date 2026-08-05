import { useEffect, useRef } from 'react'
import { Sidebar } from '@/components/chat/Sidebar'
import { MobileTopBar } from '@/components/chat/MobileTopBar'
import { MessageList } from '@/components/chat/MessageList'
import { ChatInput } from '@/components/chat/ChatInput'
import { useChatStore } from '@/store/chatStore'
import { useSettingsStore } from '@/store/settingsStore'
import { CUSTOMER_PROFILES } from '@/data/customers'
import { useSpeechSynthesis } from '@/hooks/useSpeech'

export function ChatPage() {
  const activeConversation = useChatStore((s) => (s.activeConversationId ? s.conversations[s.activeConversationId] : null))
  const ensureConversationForCustomer = useChatStore((s) => s.ensureConversationForCustomer)
  const activeCustomerId = useSettingsStore((s) => s.activeCustomerId)
  const language = useSettingsStore((s) => s.language)
  const voiceOutputEnabled = useSettingsStore((s) => s.voiceOutputEnabled)
  const { speak } = useSpeechSynthesis()
  const lastSpokenId = useRef<string | null>(null)

  useEffect(() => {
    ensureConversationForCustomer(activeCustomerId)
    // Only ever needs to run when there's no matching conversation yet for this customer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCustomerId])

  useEffect(() => {
    if (!voiceOutputEnabled || !activeConversation) return
    const last = activeConversation.messages[activeConversation.messages.length - 1]
    if (last && last.role === 'assistant' && !last.streaming && last.content && lastSpokenId.current !== last.id) {
      lastSpokenId.current = last.id
      speak(last.content, activeConversation.language)
    }
  }, [activeConversation, voiceOutputEnabled, speak])

  const customer = activeConversation ? CUSTOMER_PROFILES[activeConversation.customerId]?.customer : null

  return (
    <div className="flex h-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <MobileTopBar language={activeConversation?.language ?? language} />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {activeConversation ? (
            <MessageList
              messages={activeConversation.messages}
              conversationId={activeConversation.id}
              language={activeConversation.language}
              customerName={customer?.name ?? 'You'}
              customerColor={customer?.avatarColor ?? '#4f46e5'}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">Loading…</div>
          )}
        </div>
        <ChatInput language={activeConversation?.language ?? language} />
      </div>
    </div>
  )
}
