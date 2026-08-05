import { useEffect, useRef } from 'react'
import { Sparkles } from 'lucide-react'
import type { ChatMessage } from '@/types/chat'
import type { AppLanguage } from '@/types/chat'
import { MessageBubble } from './MessageBubble'
import { useChatStore } from '@/store/chatStore'
import { t } from '@/services/i18n/strings'

const EXAMPLE_QUESTIONS_EN = [
  'What is my EMI?',
  'How many EMIs are remaining?',
  'What is my outstanding balance?',
  'How do I close my loan?',
  'What happens if I miss an EMI?',
  'How can I update my KYC?',
]
const EXAMPLE_QUESTIONS_HI = [
  'मेरी ईएमआई कितनी है?',
  'कितनी ईएमआई बाकी हैं?',
  'मेरा बकाया कितना है?',
  'मैं अपना लोन कैसे बंद करूं?',
  'अगर मैं ईएमआई चूक जाऊं तो क्या होगा?',
  'मैं अपना केवाईसी कैसे अपडेट करूं?',
]

export function MessageList({
  messages,
  conversationId,
  language,
  customerName,
  customerColor,
}: {
  messages: ChatMessage[]
  conversationId: string
  language: AppLanguage
  customerName: string
  customerColor: string
}) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const sendMessage = useChatStore((s) => s.sendMessage)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, messages[messages.length - 1]?.content])

  if (messages.length === 0) {
    const examples = language === 'hi' ? EXAMPLE_QUESTIONS_HI : EXAMPLE_QUESTIONS_EN
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white">
          <Sparkles className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold text-slate-800">{t(language, 'appName')}</h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500">{t(language, 'tagline')}</p>
        <div className="mt-5 grid max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
          {examples.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6">
      {messages.map((m) => (
        <MessageBubble key={m.id} message={m} conversationId={conversationId} language={language} customerName={customerName} customerColor={customerColor} />
      ))}
      <div ref={bottomRef} />
    </div>
  )
}
