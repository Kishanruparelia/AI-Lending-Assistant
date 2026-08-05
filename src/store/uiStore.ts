import { create } from 'zustand'

/** Purely transient UI state (not persisted) — currently just the mobile sidebar drawer,
 * which needs to be toggled from a hamburger button that lives outside <Sidebar> itself. */
interface UiState {
  mobileSidebarOpen: boolean
  toggleMobileSidebar: () => void
  closeMobileSidebar: () => void
}

export const useUiStore = create<UiState>((set) => ({
  mobileSidebarOpen: false,
  toggleMobileSidebar: () => set((s) => ({ mobileSidebarOpen: !s.mobileSidebarOpen })),
  closeMobileSidebar: () => set({ mobileSidebarOpen: false }),
}))
