import { useMemo } from 'react'
import { MessagesSquare, Percent, Timer, UserRound } from 'lucide-react'
import { useChatStore } from '@/store/chatStore'
import { useTelemetryStore } from '@/store/telemetryStore'
import { computeDashboardStats } from '@/services/analytics/computeStats'
import { KpiCard } from './KpiCard'
import { QuestionsChart } from './QuestionsChart'
import { FeedbackChart } from './FeedbackChart'
import { AccuracyGauges } from './AccuracyGauges'
import { ConversationsTable } from './ConversationsTable'

export function AdminDashboard() {
  const conversationCount = useChatStore((s) => Object.keys(s.conversations).length)
  const events = useTelemetryStore((s) => s.events)
  const stats = useMemo(() => computeDashboardStats(events, conversationCount), [events, conversationCount])

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-6 py-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Admin Dashboard</h1>
        <p className="mt-0.5 text-sm text-slate-500">Live analytics computed from this session's real conversation activity.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total conversations" value={String(stats.totalConversations)} sub={`${stats.totalMessages} assistant replies`} icon={<MessagesSquare className="h-4.5 w-4.5" />} />
        <KpiCard
          label="Avg response time"
          value={stats.totalMessages === 0 ? '—' : `${(stats.avgResponseTimeMs / 1000).toFixed(1)}s`}
          sub="End-to-end, per reply"
          icon={<Timer className="h-4.5 w-4.5" />}
        />
        <KpiCard
          label="Human escalations"
          value={String(stats.escalationCount)}
          sub={stats.totalMessages === 0 ? 'No data yet' : `${Math.round(stats.escalationRate * 100)}% of replies`}
          icon={<UserRound className="h-4.5 w-4.5" />}
          tone={stats.escalationRate > 0.3 ? 'warning' : 'neutral'}
        />
        <KpiCard
          label="Positive feedback"
          value={stats.positiveFeedbackRate === null ? '—' : `${Math.round(stats.positiveFeedbackRate * 100)}%`}
          sub={`${stats.feedbackUpCount + stats.feedbackDownCount} responses rated`}
          icon={<Percent className="h-4.5 w-4.5" />}
          tone="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <QuestionsChart data={stats.mostCommonQuestions} />
        <FeedbackChart up={stats.feedbackUpCount} down={stats.feedbackDownCount} />
      </div>

      <AccuracyGauges retrievalAccuracy={stats.retrievalAccuracy} hallucinationRate={stats.estimatedHallucinationRate} />

      <ConversationsTable events={events} />
    </div>
  )
}
