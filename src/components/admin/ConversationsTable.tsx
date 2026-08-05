import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge, confidenceTone } from '@/components/ui/Badge'
import { CUSTOMER_PROFILES } from '@/data/customers'
import type { TelemetryEvent } from '@/types/analytics'

function timeAgo(ts: number): string {
  const diffMin = Math.round((Date.now() - ts) / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return `${Math.round(diffHr / 24)}d ago`
}

export function ConversationsTable({ events }: { events: TelemetryEvent[] }) {
  const recent = [...events].sort((a, b) => b.timestamp - a.timestamp).slice(0, 12)

  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-slate-100 p-4">
        <p className="text-sm font-medium text-slate-700">Recent activity</p>
      </div>
      {recent.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-400">No conversations yet — go ask the assistant something.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                <th className="px-4 py-2 font-medium">Customer</th>
                <th className="px-4 py-2 font-medium">Question</th>
                <th className="px-4 py-2 font-medium">Intent</th>
                <th className="px-4 py-2 font-medium">Route</th>
                <th className="px-4 py-2 font-medium">Confidence</th>
                <th className="px-4 py-2 font-medium">Escalated</th>
                <th className="px-4 py-2 font-medium">Feedback</th>
                <th className="px-4 py-2 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((e) => {
                const customer = CUSTOMER_PROFILES[e.customerId]?.customer
                return (
                  <tr key={e.id} className="border-b border-slate-50 text-slate-600 last:border-0 hover:bg-slate-50/60">
                    <td className="max-w-[120px] truncate px-4 py-2.5 font-medium text-slate-700">{customer?.name ?? e.customerId}</td>
                    <td className="max-w-[220px] truncate px-4 py-2.5">{e.questionText}</td>
                    <td className="max-w-[160px] truncate px-4 py-2.5">{e.intentLabel}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone="neutral">{e.route}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={confidenceTone(e.confidence)}>{Math.round(e.confidence * 100)}%</Badge>
                    </td>
                    <td className="px-4 py-2.5">{e.escalated ? <Badge tone="warning">yes</Badge> : <span className="text-slate-300">—</span>}</td>
                    <td className="px-4 py-2.5">
                      {e.feedback === 'up' && <ThumbsUp className="h-3.5 w-3.5 text-success-600" />}
                      {e.feedback === 'down' && <ThumbsDown className="h-3.5 w-3.5 text-danger-600" />}
                      {!e.feedback && <span className="text-slate-300">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-400">{timeAgo(e.timestamp)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
