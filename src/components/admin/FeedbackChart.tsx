import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { Card } from '@/components/ui/Card'
import { ThumbsDown, ThumbsUp } from 'lucide-react'

export function FeedbackChart({ up, down }: { up: number; down: number }) {
  const total = up + down

  if (total === 0) {
    return (
      <Card className="p-4">
        <p className="text-sm font-medium text-slate-700">User feedback</p>
        <p className="mt-8 pb-8 text-center text-sm text-slate-400">No feedback submitted yet</p>
      </Card>
    )
  }

  const data = [
    { name: 'Helpful', value: up, color: '#10b981' },
    { name: 'Not helpful', value: down, color: '#ef4444' },
  ]

  return (
    <Card className="p-4">
      <p className="text-sm font-medium text-slate-700">User feedback</p>
      <div className="flex items-center gap-4">
        <div style={{ width: 120, height: 120 }} className="shrink-0">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={data} dataKey="value" innerRadius={34} outerRadius={55} paddingAngle={2} stroke="none">
                {data.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#e2e8f0' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-1.5 text-slate-600">
            <ThumbsUp className="h-3.5 w-3.5 text-success-600" />
            <span className="font-medium text-slate-800">{up}</span>
            <span className="text-slate-400">helpful</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <ThumbsDown className="h-3.5 w-3.5 text-danger-600" />
            <span className="font-medium text-slate-800">{down}</span>
            <span className="text-slate-400">not helpful</span>
          </div>
          <p className="pt-1 text-xs text-slate-400">{Math.round((up / total) * 100)}% positive</p>
        </div>
      </div>
    </Card>
  )
}
