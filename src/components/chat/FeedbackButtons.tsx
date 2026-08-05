import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useChatStore } from '@/store/chatStore'
import type { AppLanguage } from '@/types/chat'
import { t } from '@/services/i18n/strings'

export function FeedbackButtons({ messageId, feedback, language }: { messageId: string; feedback: 'up' | 'down' | null | undefined; language: AppLanguage }) {
  const setFeedback = useChatStore((s) => s.setFeedback)

  if (feedback) {
    return <p className="text-xs text-slate-400">{t(language, 'feedbackThanks')}</p>
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-slate-400">{t(language, 'feedbackPrompt')}</span>
      <button
        type="button"
        aria-label="Helpful"
        onClick={() => setFeedback(messageId, 'up')}
        className={cn('rounded-md p-1 text-slate-400 transition-colors hover:bg-success-50 hover:text-success-600')}
      >
        <ThumbsUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        aria-label="Not helpful"
        onClick={() => setFeedback(messageId, 'down')}
        className={cn('rounded-md p-1 text-slate-400 transition-colors hover:bg-danger-50 hover:text-danger-600')}
      >
        <ThumbsDown className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
