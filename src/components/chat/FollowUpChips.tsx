import { Sparkles } from 'lucide-react'
import { useChatStore } from '@/store/chatStore'
import type { AppLanguage } from '@/types/chat'
import { t } from '@/services/i18n/strings'

export function FollowUpChips({ followUps, language }: { followUps: string[]; language: AppLanguage }) {
  const sendMessage = useChatStore((s) => s.sendMessage)
  if (followUps.length === 0) return null

  return (
    <div className="mt-3">
      <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        <Sparkles className="h-3 w-3" />
        {t(language, 'followUpSuggestions')}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {followUps.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendMessage(q)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}
