import { Brain, Database, MessageCircle, Search, UserRound, Wand2 } from 'lucide-react'
import type { WorkflowStage, WorkflowStep } from '@/types/chat'
import { cn } from '@/lib/utils'

const STAGE_ICON: Record<WorkflowStage, typeof Brain> = {
  thinking: Brain,
  'searching-kb': Search,
  'calling-api': Database,
  escalating: UserRound,
  composing: Wand2,
  responding: MessageCircle,
}

export function AgentWorkflowTrace({ steps, live }: { steps: WorkflowStep[]; live?: boolean }) {
  if (steps.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {steps.map((step, i) => {
        const Icon = STAGE_ICON[step.stage]
        const isLast = i === steps.length - 1
        return (
          <div key={`${step.stage}-${i}`} className="flex items-center gap-1.5">
            <span
              title={step.detail}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                'border-slate-200 bg-slate-50 text-slate-500',
                live && isLast && 'animate-pulse border-brand-200 bg-brand-50 text-brand-700',
              )}
            >
              <Icon className="h-3 w-3" />
              {step.label}
              <span className="text-slate-400">{step.durationMs}ms</span>
            </span>
            {!isLast && <span className="h-px w-2 bg-slate-200" />}
          </div>
        )
      })}
    </div>
  )
}
