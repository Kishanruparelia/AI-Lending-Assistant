import { Sidebar } from '@/components/chat/Sidebar'
import { MobileTopBar } from '@/components/chat/MobileTopBar'
import { AdminDashboard } from '@/components/admin/AdminDashboard'
import { useSettingsStore } from '@/store/settingsStore'

export function AdminPage() {
  const language = useSettingsStore((s) => s.language)

  return (
    <div className="flex h-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar language={language} />
        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50">
          <AdminDashboard />
        </div>
      </div>
    </div>
  )
}
