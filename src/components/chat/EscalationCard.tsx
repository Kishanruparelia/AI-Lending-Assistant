import { useState } from 'react'
import { HeartHandshake } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useChatStore } from '@/store/chatStore'
import type { AppLanguage, EscalationReason } from '@/types/chat'
import { escalationReasonLabel, t } from '@/services/i18n/strings'

export function EscalationCard({
  conversationId,
  reason,
  language,
}: {
  conversationId: string
  reason: EscalationReason
  language: AppLanguage
}) {
  const escalateToHuman = useChatStore((s) => s.escalateToHuman)
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  return (
    <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50/60 p-3">
      <div className="flex items-start gap-2">
        <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        <div className="flex-1">
          <p className="text-sm font-medium text-brand-900">{t(language, 'escalationOffer')}</p>
          {reason && <p className="mt-0.5 text-xs text-brand-700/80">{escalationReasonLabel(language, reason)}</p>}
          <div className="mt-2.5 flex gap-2">
            <Button variant="primary" size="sm" onClick={() => escalateToHuman(conversationId)}>
              {t(language, 'escalationCta')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDismissed(true)}>
              {t(language, 'escalationDismiss')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
