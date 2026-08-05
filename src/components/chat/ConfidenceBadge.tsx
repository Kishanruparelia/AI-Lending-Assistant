import { Gauge } from 'lucide-react'
import { Badge, confidenceTone } from '@/components/ui/Badge'
import type { AppLanguage } from '@/types/chat'
import { t } from '@/services/i18n/strings'

export function ConfidenceBadge({ confidence, language }: { confidence: number; language: AppLanguage }) {
  return (
    <Badge tone={confidenceTone(confidence)} icon={<Gauge className="h-3 w-3" />}>
      {t(language, 'confidence')} {Math.round(confidence * 100)}%
    </Badge>
  )
}
