import ReactMarkdown from 'react-markdown'
import { Bot } from 'lucide-react'
import type { ChatMessage } from '@/types/chat'
import type { AppLanguage } from '@/types/chat'
import { Card } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { SourceCitationList } from './SourceCitation'
import { AgentWorkflowTrace } from './AgentWorkflowTrace'
import { ExplainabilityPanel } from './ExplainabilityPanel'
import { EscalationCard } from './EscalationCard'
import { FeedbackButtons } from './FeedbackButtons'
import { FollowUpChips } from './FollowUpChips'
import { TypingIndicator } from './TypingIndicator'

export function MessageBubble({
  message,
  conversationId,
  language,
  customerName,
  customerColor,
}: {
  message: ChatMessage
  conversationId: string
  language: AppLanguage
  customerName: string
  customerColor: string
}) {
  if (message.role === 'system') {
    return (
      <div className="flex justify-center">
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">{message.content}</span>
      </div>
    )
  }

  if (message.role === 'user') {
    return (
      <div className="flex items-start justify-end gap-2.5">
        <div className="max-w-[75%] rounded-2xl rounded-tr-sm bg-brand-600 px-3.5 py-2.5 text-sm text-white shadow-sm">
          {message.content}
        </div>
        <Avatar name={customerName} color={customerColor} size={28} />
      </div>
    )
  }

  const meta = message.meta
  const isThinking = message.streaming && !message.content

  return (
    <div className="flex items-start gap-2.5">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
        <Bot className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <Card className="px-3.5 py-3 shadow-sm">
          {meta && meta.workflow.length > 0 && (
            <div className="mb-2.5">
              <AgentWorkflowTrace steps={meta.workflow} live={message.streaming} />
            </div>
          )}

          {isThinking ? (
            <TypingIndicator />
          ) : (
            <div className="md text-[13.5px] text-slate-700">
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>
          )}

          {meta && meta.sources.length > 0 && <SourceCitationList sources={meta.sources} language={language} />}

          {meta && !message.streaming && meta.route !== 'chitchat' && (
            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <ExplainabilityPanel meta={meta} language={language} />
            </div>
          )}

          {meta?.escalationOffered && !message.streaming && (
            <EscalationCard conversationId={conversationId} reason={meta.escalationReason} language={language} />
          )}
        </Card>

        {!message.streaming && meta && meta.followUps.length > 0 && <FollowUpChips followUps={meta.followUps} language={language} />}

        {!message.streaming && message.content && (
          <div className="mt-1.5 px-1">
            <FeedbackButtons messageId={message.id} feedback={message.feedback} language={language} />
          </div>
        )}
      </div>
    </div>
  )
}
