import { useState, type KeyboardEvent } from 'react'
import { Mic, Send, Square } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useChatStore } from '@/store/chatStore'
import { useSpeechRecognition } from '@/hooks/useSpeech'
import type { AppLanguage } from '@/types/chat'
import { t } from '@/services/i18n/strings'

export function ChatInput({ language }: { language: AppLanguage }) {
  const [value, setValue] = useState('')
  const sendMessage = useChatStore((s) => s.sendMessage)
  const isStreaming = useChatStore((s) => s.streamingMessageId !== null)

  const { isSupported: micSupported, isListening, start, stop } = useSpeechRecognition((text) => {
    setValue((prev) => (prev ? `${prev} ${text}` : text))
  }, language)

  const submit = () => {
    const trimmed = value.trim()
    if (!trimmed || isStreaming) return
    sendMessage(trimmed)
    setValue('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="border-t border-slate-200 bg-white/80 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm focus-within:border-brand-300">
        {micSupported && (
          <button
            type="button"
            onClick={() => (isListening ? stop() : start())}
            aria-label="Voice input"
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
              isListening ? 'animate-pulse bg-danger-50 text-danger-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600',
            )}
          >
            <Mic className="h-4.5 w-4.5" />
          </button>
        )}
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder={isListening ? t(language, 'listening') : t(language, 'inputPlaceholder')}
          className="max-h-32 flex-1 resize-none bg-transparent px-1.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={submit}
          disabled={!value.trim() || isStreaming}
          aria-label={t(language, 'send')}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
            value.trim() && !isStreaming ? 'bg-brand-600 text-white hover:bg-brand-700' : 'bg-slate-100 text-slate-300',
          )}
        >
          {isStreaming ? <Square className="h-3.5 w-3.5" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </div>
  )
}
