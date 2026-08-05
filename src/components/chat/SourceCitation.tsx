import { BookText } from 'lucide-react'
import type { SourceCitation as SourceCitationType } from '@/types/chat'
import type { AppLanguage } from '@/types/chat'
import { t } from '@/services/i18n/strings'

export function SourceCitationList({ sources, language }: { sources: SourceCitationType[]; language: AppLanguage }) {
  if (sources.length === 0) return null
  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{t(language, 'sources')}</p>
      <ul className="space-y-1">
        {sources.map((s) => (
          <li key={`${s.docId}-${s.heading}`} className="flex items-start gap-1.5 text-xs text-slate-500">
            <BookText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
            <span>
              <span className="font-medium text-slate-700">
                {s.title} {s.version}
              </span>
              {' — '}
              {s.heading}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
