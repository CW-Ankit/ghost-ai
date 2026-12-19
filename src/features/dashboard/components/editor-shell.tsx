'use client'

import React from 'react'
import { useAuth } from '@clerk/nextjs'
import { GhostUserButton } from '@/features/auth'
import { Bell, Menu } from 'lucide-react'
import { EditorButton } from '@/components/ui/editor-button'
import { ProjectSidebar } from './project-sidebar'
import { ClientOnly } from '@/components/ui/client-only'
import { useProjectActions } from '@/hooks/use-project-actions'
import { NotificationsPanel } from './notifications-panel'
import { api } from '@/convex/_generated/api'
import { useQuery } from 'convex/react'

export type WorkspaceCollectionView = 'active' | 'archive' | 'trash'

interface EditorShellProps {
  defaultDesktopSidebarOpen?: boolean
  actions: ReturnType<typeof useProjectActions>
  activeProjectId?: string
  searchQuery?: string
  sortBy?: string
  collectionView?: WorkspaceCollectionView
  onSelectCollectionView?: (view: WorkspaceCollectionView) => void
  locationSlot: React.ReactNode
  searchSlot: React.ReactNode
  actionsSlot: React.ReactNode
  children: React.ReactNode
}

export function EditorShell({
  defaultDesktopSidebarOpen = true,
  actions,
  activeProjectId,
  searchQuery,
  sortBy,
  collectionView,
  onSelectCollectionView,
  locationSlot,
  searchSlot,
  actionsSlot,
  children,
}: EditorShellProps) {
  const { userId } = useAuth()
  const [desktopSidebarOpen, setDesktopSidebarOpen] = React.useState(defaultDesktopSidebarOpen)
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false)
  const [notificationsOpen, setNotificationsOpen] = React.useState(false)
  const notifications = useQuery(api.notifications.listMine)

  // Sync recipient identity once per browser session per user instead of on every route navigation.
  React.useEffect(() => {
    if (!userId || typeof window === 'undefined') return
    const sessionKey = `ghost-ai:notifications-synced:${userId}`
    try {
      if (window.sessionStorage.getItem(sessionKey) === '1') return
      window.sessionStorage.setItem(sessionKey, '1')
    } catch {
      // Proceed without caching if sessionStorage is unavailable
    }
    void fetch('/api/notifications/sync', { method: 'POST' }).catch(() => {
      try {
        window.sessionStorage.removeItem(sessionKey)
      } catch {
        // ignore
      }
    })
  }, [userId])

  React.useEffect(() => {
    if (!notificationsOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [notificationsOpen])

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSidebarOpen((prev) => !prev)
    } else {
      setDesktopSidebarOpen((prev) => !prev)
    }
  }

  return (
    <div className="h-screen w-full overflow-hidden bg-[linear-gradient(160deg,var(--bg-shell)_0%,var(--bg-shell-deep)_100%)] text-text-primary flex flex-col">
      {/* Upper Dark-Navy Quick Action Bar */}
      <header className="h-16 shrink-0 px-3 sm:px-4 flex items-center justify-between gap-3">
        {/* Left: Hamburger + Current Location */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <EditorButton
            tone="socket"
            size="icon-md"
            onClick={handleToggleSidebar}
            aria-label="Toggle sidebar"
            aria-expanded={desktopSidebarOpen || mobileSidebarOpen}
            aria-controls="editor-sidebar"
            className="bg-[linear-gradient(180deg,var(--bg-shell-surface)_0%,var(--bg-shell)_100%)] hover:bg-[linear-gradient(180deg,color-mix(in_oklab,var(--bg-shell-surface)_85%,white)_0%,var(--bg-shell-surface)_100%)]"
          >
            <Menu className="h-4 w-4" />
          </EditorButton>

          <div className="flex items-center gap-2 min-w-0">{locationSlot}</div>
        </div>

        {/* Center: Big Search Control */}
        <div className="flex-1 flex justify-center min-w-0 px-1 sm:px-4">{searchSlot}</div>

        {/* Right: Contextual Page Quick Actions + AI Switch + Account */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {actionsSlot}

          <EditorButton
            tone={notificationsOpen ? 'surface' : 'ghost3d'}
            size="icon-md"
            onClick={() => setNotificationsOpen((open) => !open)}
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            className="relative"
          >
            <Bell className="h-4 w-4" />
            {(notifications?.unreadCount ?? 0) > 0 && (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-sm bg-accent-primary ring-2 ring-[var(--bg-shell-deep)]" />
            )}
          </EditorButton>

          <ClientOnly>
            <div className="flex items-center">
              <GhostUserButton variant="header" />
            </div>
          </ClientOnly>
        </div>
      </header>

      {/* Lower Body: Smooth Inline Sidebar + Rounded Work Box */}
      <div className="relative flex-1 min-h-0 flex px-2.5 pb-2.5 sm:px-3.5 sm:pb-3.5">
        <ProjectSidebar
          id="editor-sidebar"
          isDesktopOpen={desktopSidebarOpen}
          isMobileOpen={mobileSidebarOpen}
          onCloseDesktop={() => setDesktopSidebarOpen(false)}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          actions={actions}
          activeProjectId={activeProjectId}
          searchQuery={searchQuery}
          sortBy={sortBy}
          collectionView={collectionView}
          onSelectCollectionView={onSelectCollectionView}
        />

        <main className="flex-1 min-w-0 h-full rounded-3xl bg-bg-base shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden relative flex flex-col">
          {children}
        </main>
        {notificationsOpen && (
          <NotificationsPanel
            isOpen={notificationsOpen}
            onClose={() => setNotificationsOpen(false)}
            data={notifications}
          />
        )}
      </div>
    </div>
  )
}
