import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, MessageSquarePlus, Plug, RotateCcw, Search, Sparkles, Volume2, X } from 'lucide-react'
import { useChatStore } from '@/store/chatStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useUiStore } from '@/store/uiStore'
import { CUSTOMER_LIST } from '@/data/customers'
import { Disclosure } from '@/components/ui/Disclosure'
import { Toggle } from '@/components/ui/Toggle'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { ollamaProvider } from '@/services/llm'
import { embeddingProvider, type RetrievalStatus } from '@/services/rag'
import { t } from '@/services/i18n/strings'

function relativeTime(ts: number): string {
  const diffMin = Math.round((Date.now() - ts) / 60000)
  if (diffMin < 1) return 'now'
  if (diffMin < 60) return `${diffMin}m`
  const diffHr = Math.round(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h`
  return `${Math.round(diffHr / 24)}d`
}

export function Sidebar() {
  const location = useLocation()
  const { conversations, conversationOrder, activeConversationId, newConversation, selectConversation, ensureConversationForCustomer } = useChatStore()
  const {
    language,
    activeCustomerId,
    providerId,
    retrievalProviderId,
    ollamaBaseUrl,
    ollamaModel,
    voiceOutputEnabled,
    setLanguage,
    setActiveCustomer,
    setProviderId,
    setRetrievalProviderId,
    setOllamaBaseUrl,
    setOllamaModel,
    toggleVoiceOutput,
  } = useSettingsStore()
  const [checkStatus, setCheckStatus] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [embeddingStatus, setEmbeddingStatus] = useState<RetrievalStatus>(() => embeddingProvider.getStatus?.() ?? { state: 'idle', detail: '', progress: 0 })
  const { mobileSidebarOpen, closeMobileSidebar } = useUiStore()

  useEffect(() => embeddingProvider.onStatusChange?.(setEmbeddingStatus), [])

  // Pre-warm the model the moment "Semantic Search" is selected (including right after a
  // page reload with it already persisted as the choice), rather than silently stalling the
  // user's first real message on a multi-second download.
  useEffect(() => {
    if (retrievalProviderId === 'embeddings') void embeddingProvider.preload?.()
  }, [retrievalProviderId])

  const handleCustomerChange = (customerId: string) => {
    setActiveCustomer(customerId)
    ensureConversationForCustomer(customerId)
    closeMobileSidebar()
  }

  const resetDemoData = () => {
    if (!window.confirm('Clear all conversations and analytics from this browser and start fresh?')) return
    localStorage.removeItem('ai-lending-assistant/chat')
    localStorage.removeItem('ai-lending-assistant/telemetry')
    window.location.reload()
  }

  const checkOllama = async () => {
    setChecking(true)
    setCheckStatus(null)
    const result = await ollamaProvider.checkAvailability?.()
    setChecking(false)
    setCheckStatus(result ? result.detail : 'Unable to check')
  }

  return (
    <>
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/30 sm:hidden" onClick={closeMobileSidebar} aria-hidden="true" />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex h-full w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-50 transition-transform duration-200 sm:static sm:translate-x-0',
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
          <Sparkles className="h-4 w-4" />
        </div>
        <span className="flex-1 text-sm font-semibold text-slate-800">{t(language, 'appName')}</span>
        <button type="button" onClick={closeMobileSidebar} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 sm:hidden" aria-label="Close menu">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3">
        <Button
          variant="outline"
          size="md"
          className="w-full"
          icon={<MessageSquarePlus className="h-4 w-4" />}
          onClick={() => {
            newConversation()
            closeMobileSidebar()
          }}
        >
          {t(language, 'newConversation')}
        </Button>
      </div>

      <div className="mt-4 px-3">
        <label className="mb-1 block px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{t(language, 'switchCustomer')}</label>
        <select
          value={activeCustomerId}
          onChange={(e) => handleCustomerChange(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-brand-300 focus:outline-none"
        >
          {CUSTOMER_LIST.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.city}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-3 px-3">
        <div className="flex overflow-hidden rounded-lg border border-slate-200 bg-white text-xs">
          {(['en', 'hi'] as const).map((lng) => (
            <button
              key={lng}
              onClick={() => setLanguage(lng)}
              className={cn('flex-1 py-1.5 font-medium transition-colors', language === lng ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50')}
            >
              {lng === 'en' ? 'English' : 'हिन्दी'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex-1 overflow-y-auto px-3">
        <p className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{t(language, 'conversations')}</p>
        <div className="space-y-0.5">
          {conversationOrder.map((id) => {
            const conv = conversations[id]
            if (!conv) return null
            const customer = CUSTOMER_LIST.find((c) => c.id === conv.customerId)
            const isActive = id === activeConversationId
            return (
              <button
                key={id}
                onClick={() => {
                  selectConversation(id)
                  if (customer) setActiveCustomer(customer.id)
                  closeMobileSidebar()
                }}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs transition-colors',
                  isActive ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-white/70',
                )}
              >
                {customer && <Avatar name={customer.name} color={customer.avatarColor} size={22} />}
                <span className="flex-1 truncate text-slate-700">{conv.title}</span>
                {conv.escalated && (
                  <Badge tone="warning" className="px-1.5 py-0">
                    !
                  </Badge>
                )}
                <span className="shrink-0 text-slate-400">{relativeTime(conv.updatedAt)}</span>
              </button>
            )
          })}
          {conversationOrder.length === 0 && <p className="px-2 py-4 text-center text-xs text-slate-400">No conversations yet</p>}
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-200 px-3 py-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <Volume2 className="h-3.5 w-3.5" />
            {t(language, 'speakerOn')}
          </span>
          <Toggle checked={voiceOutputEnabled} onChange={toggleVoiceOutput} label={t(language, 'speakerOn')} />
        </div>

        <Disclosure
          trigger={
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Plug className="h-3.5 w-3.5" />
              {t(language, 'responseEngine')}
            </span>
          }
        >
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value as 'simulated' | 'ollama')}
              className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
            >
              <option value="simulated">{t(language, 'responseEngineSimulated')}</option>
              <option value="ollama">{t(language, 'responseEngineOllama')}</option>
            </select>
            {providerId === 'ollama' && (
              <div className="space-y-1.5">
                <input
                  value={ollamaBaseUrl}
                  onChange={(e) => setOllamaBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
                />
                <input
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  placeholder="llama3.2"
                  className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
                />
                <Button variant="secondary" size="sm" className="w-full" onClick={checkOllama} disabled={checking}>
                  {checking ? 'Checking…' : 'Test connection'}
                </Button>
                {checkStatus && <p className="text-[11px] text-slate-500">{checkStatus}</p>}
              </div>
            )}
          </div>
        </Disclosure>

        <Disclosure
          trigger={
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Search className="h-3.5 w-3.5" />
              {t(language, 'retrievalEngine')}
            </span>
          }
        >
          <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
            <select
              value={retrievalProviderId}
              onChange={(e) => setRetrievalProviderId(e.target.value as 'tfidf' | 'embeddings')}
              className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
            >
              <option value="tfidf">{t(language, 'retrievalEngineTfidf')}</option>
              <option value="embeddings">{t(language, 'retrievalEngineEmbeddings')}</option>
            </select>
            {retrievalProviderId === 'embeddings' && (
              <div className="space-y-1.5">
                <p
                  className={cn(
                    'text-[11px]',
                    embeddingStatus.state === 'ready' && 'text-success-600',
                    embeddingStatus.state === 'error' && 'text-danger-600',
                    (embeddingStatus.state === 'idle' || embeddingStatus.state === 'loading') && 'text-slate-500',
                  )}
                >
                  {embeddingStatus.detail}
                </p>
                {embeddingStatus.state === 'loading' && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-brand-500 transition-all"
                      style={{ width: `${Math.round(embeddingStatus.progress * 100)}%` }}
                    />
                  </div>
                )}
                {(embeddingStatus.state === 'idle' || embeddingStatus.state === 'error') && (
                  <Button variant="secondary" size="sm" className="w-full" onClick={() => void embeddingProvider.preload?.()}>
                    {t(language, 'retrievalPreloadCta')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </Disclosure>

        <Link
          to={location.pathname === '/admin' ? '/chat' : '/admin'}
          onClick={closeMobileSidebar}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-white"
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          {location.pathname === '/admin' ? t(language, 'backToChat') : t(language, 'admin')}
        </Link>

        <button
          type="button"
          onClick={resetDemoData}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-400 hover:bg-white hover:text-slate-600"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset demo data
        </button>
      </div>
      </aside>
    </>
  )
}
