import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/utils'

function CircularGauge({ value, colorClass }: { value: number; colorClass: string }) {
  const radius = 42
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - value)

  return (
    <svg viewBox="0 0 100 100" className="h-28 w-28 -rotate-90">
      <circle cx="50" cy="50" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="10" />
      <circle
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        className={colorClass}
        stroke="currentColor"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  )
}

function Gauge({
  title,
  value,
  note,
  colorClass,
}: {
  title: string
  value: number | null
  note: string
  colorClass: string
}) {
  return (
    <Card className="flex flex-col items-center p-4 text-center">
      <p className="text-sm font-medium text-slate-700">{title}</p>
      <div className="relative mt-2 flex items-center justify-center">
        <CircularGauge value={value ?? 0} colorClass={colorClass} />
        <span className="absolute text-xl font-semibold text-slate-800">{value === null ? '—' : `${Math.round(value * 100)}%`}</span>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-400">{note}</p>
    </Card>
  )
}

export function AccuracyGauges({ retrievalAccuracy, hallucinationRate }: { retrievalAccuracy: number | null; hallucinationRate: number }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <Gauge
        title="RAG retrieval accuracy"
        value={retrievalAccuracy}
        note="Proxy metric: share of KB answers whose top match cleared the grounding threshold."
        colorClass={cn('text-success-500')}
      />
      <Gauge
        title="Est. hallucination rate"
        value={hallucinationRate}
        note="Simulated estimate — no human-labeled eval set exists in this demo. See docs."
        colorClass={cn('text-warning-500')}
      />
    </div>
  )
}
