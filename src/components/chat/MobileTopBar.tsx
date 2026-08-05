import { Menu, Sparkles } from 'lucide-react'
import { useUiStore } from '@/store/uiStore'
import type { AppLanguage } from '@/types/chat'
import { t } from '@/services/i18n/strings'

/** Only rendered below the `sm` breakpoint — on desktop the sidebar is always visible so
 * this row (and the hamburger it hosts) would be redundant. */
export function MobileTopBar({ language }: { language: AppLanguage }) {
  const toggleMobileSidebar = useUiStore((s) => s.toggleMobileSidebar)

  return (
    <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:hidden">
      <button type="button" onClick={toggleMobileSidebar} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>
      <div className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-white">
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <span className="text-sm font-semibold text-slate-800">{t(language, 'appName')}</span>
    </div>
  )
}
