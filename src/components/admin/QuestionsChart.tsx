import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card } from '@/components/ui/Card'
import type { CountedLabel } from '@/services/analytics/computeStats'

export function QuestionsChart({ data }: { data: CountedLabel[] }) {
  if (data.length === 0) {
    return (
      <Card className="p-4">
        <p className="text-sm font-medium text-slate-700">Most common questions</p>
        <p className="mt-8 pb-8 text-center text-sm text-slate-400">No conversations yet</p>
      </Card>
    )
  }

  const chartData = [...data].reverse()

  return (
    <Card className="p-4">
      <p className="text-sm font-medium text-slate-700">Most common questions</p>
      <div className="mt-2" style={{ width: '100%', height: Math.max(180, chartData.length * 34) }}>
        <ResponsiveContainer>
          <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="label"
              width={170}
              tick={{ fontSize: 11.5, fill: '#475569' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#e2e8f0' }} />
            <Bar dataKey="count" fill="#6366f1" radius={[0, 6, 6, 0]} barSize={16} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
