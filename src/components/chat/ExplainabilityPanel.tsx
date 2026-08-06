import { useState } from 'react'
import { ChevronDown, Info } from 'lucide-react'
import type { AssistantMeta } from '@/types/chat'
import type { AppLanguage } from '@/types/chat'
import { t } from '@/services/i18n/strings'
import { cn } from '@/lib/utils'
import { getRetrievalProvider, type RetrievalProviderId } from '@/services/rag'
import { ConfidenceBadge } from './ConfidenceBadge'

/** Renders its own trigger row (label + confidence badge + chevron) so the expanded panel
 * below can take the message card's full width instead of being squeezed into half a flex
 * row next to the badge — see git history for the truncation bug this replaced. */
export function ExplainabilityPanel({ meta, language }: { meta: AssistantMeta; language: AppLanguage }) {
  const [open, setOpen] = useState(false)
  // Looked up from the message's own recorded provider (not the current Settings toggle) so
  // history stays correct if the user switches providers mid-session — see
  // AssistantMeta.retrievalProviderId.
  const retrievalProvider = getRetrievalProvider((meta.retrievalProviderId as RetrievalProviderId) ?? 'tfidf')

  return (
    <div className="w-full">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700">
          <Info className="h-3.5 w-3.5" />
          {t(language, 'howIAnswered')}
        </span>
        <span className="flex items-center gap-1.5">
          <ConfidenceBadge confidence={meta.confidence} language={language} />
          <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
        </span>
      </button>

      {open && (
        <div className="animate-slide-up mt-2 space-y-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
          <div className="space-y-1 text-slate-600">
            <div>
              <span className="text-slate-400">{t(language, 'route')}: </span>
              <span className="font-medium text-slate-700">{meta.route}</span>
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="text-slate-400">{t(language, 'latency')}: </span>
              <span className="font-medium text-slate-700">{meta.latencyMs}ms</span>
            </div>
            <div>
              <span className="text-slate-400">{t(language, 'intent')}: </span>
              <span className="font-medium text-slate-700">{meta.intentLabel}</span>
            </div>
          </div>

          {meta.confidenceFactors.length > 0 && (
            <div>
              <p className="mb-1 font-semibold text-slate-500">Confidence breakdown</p>
              <div className="space-y-1.5">
                {meta.confidenceFactors.map((f) => (
                  <div key={f.label}>
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span className="min-w-0 truncate">{f.label}</span>
                      <span className="shrink-0 font-medium text-slate-600">{Math.round(f.value * 100)}%</span>
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={cn('h-full rounded-full', f.value < 0 ? 'bg-danger-500' : 'bg-brand-500')}
                        style={{ width: `${Math.min(100, Math.abs(f.value) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {meta.toolCalls.length > 0 && (
            <div>
              <p className="mb-1 font-semibold text-slate-500">{t(language, 'toolsCalled')}</p>
              <ul className="space-y-0.5">
                {meta.toolCalls.map((tc) => (
                  <li key={tc.name} className="flex items-center justify-between text-slate-600">
                    <span className="font-mono">{tc.name}()</span>
                    <span className={cn(tc.ok ? 'text-success-600' : 'text-danger-600')}>
                      {tc.ok ? 'ok' : 'failed'} · {tc.latencyMs}ms
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {meta.retrievedChunks && meta.retrievedChunks.length > 0 && (
            <div>
              <p className="mb-1 font-semibold text-slate-500">
                {t(language, 'chunksRetrieved')} <span className="font-normal text-slate-400">— {retrievalProvider.label}</span>
              </p>
              <ul className="space-y-0.5">
                {meta.retrievedChunks.map((c) => (
                  <li key={c.chunkId} className="flex items-center justify-between gap-2 text-slate-600">
                    <span className="min-w-0 truncate">
                      {c.docTitle} — {c.heading}
                    </span>
                    <span className={cn('shrink-0 font-medium', c.score >= retrievalProvider.groundingThreshold ? 'text-success-600' : 'text-slate-400')}>
                      {c.score.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
