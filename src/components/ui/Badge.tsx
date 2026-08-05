import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral'

const TONE_CLASSES: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200',
  success: 'bg-success-50 text-success-700 ring-1 ring-inset ring-success-500/30',
  warning: 'bg-warning-50 text-warning-700 ring-1 ring-inset ring-warning-500/30',
  danger: 'bg-danger-50 text-danger-700 ring-1 ring-inset ring-danger-500/30',
  neutral: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
}

export function Badge({ tone = 'neutral', icon, className, children }: { tone?: Tone; icon?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', TONE_CLASSES[tone], className)}>
      {icon}
      {children}
    </span>
  )
}

export function confidenceTone(confidence: number): Tone {
  if (confidence >= 0.75) return 'success'
  if (confidence >= 0.6) return 'brand'
  if (confidence >= 0.4) return 'warning'
  return 'danger'
}
