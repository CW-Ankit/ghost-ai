'use client'

import React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { GhostOrgSwitcher, GhostUserButton } from '@/features/auth'
import {
  Archive,
  Copy,
  FileText,
  Folder,
  Info,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Share2,
  Tag,
  Trash2,
  X,
} from 'lucide-react'
import { EditorButton } from '@/components/ui/editor-button'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { ClientOnly } from '@/components/ui/client-only'
import { cn } from '@/lib/utils'
import {
  selectProjectCollection,
  type SearchableProject,
} from '@/lib/search/search-engine'
import { useProjectActions } from '@/hooks/use-project-actions'
import { Doc } from '@/convex/_generated/dataModel'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface ProjectWithMeta extends Omit<Doc<'projects'>, 'canvasSnapshot'> {
  isPinned?: boolean
  activeUsers?: number
  canManage?: boolean
}

interface ProjectSidebarProps {
  id?: string
  isDesktopOpen: boolean
  isMobileOpen: boolean
  onCloseDesktop: () => void
  onCloseMobile: () => void
  actions: ReturnType<typeof useProjectActions>
  activeProjectId?: string
  searchQuery?: string
  sortBy?: 'name-asc' | 'name-desc' | 'recent' | 'oldest' | string
  collectionView?: 'active' | 'archive' | 'trash'
  onSelectCollectionView?: (view: 'active' | 'archive' | 'trash') => void
}

export function ProjectSidebar({
  id = 'editor-sidebar',
  isDesktopOpen,
  isMobileOpen,
  onCloseDesktop: _onCloseDesktop,
  onCloseMobile,
  actions,
  activeProjectId,
  searchQuery = '',
  sortBy = 'recent',
  collectionView = 'active',
  onSelectCollectionView,
}: ProjectSidebarProps) {
  const router = useRouter()
  const [menuState, setMenuState] = React.useState<{
    project: ProjectWithMeta
    canManage: boolean
  } | null>(null)
  const menuAnchorRef = React.useRef<HTMLElement | null>(null)
  const [activeTab, setActiveTab] = React.useState<'primary' | 'shared'>('primary')

  React.useEffect(() => {
    if (!isMobileOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isMobileOpen, onCloseMobile])

  const projects = useQuery(api.projects.listSummary, {})

  const activeOwned = projects
    ? (projects.owned as ProjectWithMeta[]).filter((p) => p.status !== 'ARCHIVED')
    : []
  const activeShared = projects
    ? (projects.shared as ProjectWithMeta[]).filter((p) => p.status !== 'ARCHIVED')
    : []
  const archivedCount = projects
    ? [...projects.owned, ...projects.shared].filter((p) => p.status === 'ARCHIVED').length
    : 0
  const trashedCount = projects?.trashed?.length ?? 0

  const allActiveProjects = [...activeOwned, ...activeShared]
  const pinnedProjects = selectProjectCollection(
    allActiveProjects as Array<ProjectWithMeta & SearchableProject>,
    { searchQuery, sortBy, pinFirst: false }
  ).filter((p) => p.isPinned)
  const primaryProjects = selectProjectCollection(
    activeOwned as Array<ProjectWithMeta & SearchableProject>,
    { searchQuery, sortBy, pinFirst: false }
  ).filter((p) => !p.isPinned)
  const sharedProjects = selectProjectCollection(
    activeShared as Array<ProjectWithMeta & SearchableProject>,
    { searchQuery, sortBy, pinFirst: false }
  ).filter((p) => !p.isPinned)

  const isOrgMode = Boolean(projects?.activeOrgId)
  const visibleList = activeTab === 'primary' ? primaryProjects : sharedProjects

  const navigateCollection = (next: 'active' | 'archive' | 'trash') => {
    if (onSelectCollectionView) {
      onSelectCollectionView(next)
    } else {
      router.push(next === 'active' ? '/editor' : `/editor?view=${next}`)
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onCloseMobile()
    }
  }

  const renderProjectRow = (project: ProjectWithMeta, allowManageActions: boolean) => {
    const canManage = allowManageActions && (project.canManage ?? true)
    const isActive = activeProjectId === project._id

    return (
      <div
        key={project._id}
        className={cn(
          'flex items-center justify-between gap-1 pr-1.5 rounded-xl transition-colors text-xs',
          isActive
            ? 'bg-white/[0.09] text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
            : 'text-text-secondary hover:text-text-primary hover:bg-white/[0.05]'
        )}
      >
        <Link
          href={`/editor/${project.roomId}`}
          onClick={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              onCloseMobile()
            }
          }}
          className="font-medium truncate flex items-center gap-2 min-w-0 flex-1 pl-2.5 py-2 pr-1"
        >
          <FileText
            className={cn('h-3.5 w-3.5 shrink-0', isActive ? 'text-text-primary' : 'text-text-muted')}
          />
          <span className="truncate">{project.name}</span>
          {(project.activeUsers ?? 0) > 0 && (
            <span
              className="flex h-1.5 w-1.5 shrink-0 rounded-full bg-state-success animate-pulse"
              title={`${project.activeUsers} active`}
            />
          )}
        </Link>

        <div className="flex items-center gap-0.5 shrink-0">
          {project.isPinned && (
            <Pin className="h-3 w-3 text-text-muted shrink-0 mr-0.5" aria-hidden="true" />
          )}

          <EditorButton
            tone="ghost3d"
            size="icon-sm"
            aria-label={`Actions for ${project.name}`}
            aria-expanded={menuState?.project._id === project._id}
            className="h-6 w-6 text-text-muted hover:text-text-primary"
            onClick={(e) => {
              e.stopPropagation()
              if (menuState?.project._id === project._id) {
                setMenuState(null)
              } else {
                menuAnchorRef.current = e.currentTarget
                setMenuState({ project, canManage })
              }
            }}
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </EditorButton>
        </div>
      </div>
    )
  }

  const sidebarContent = (
    <div className="flex flex-col h-full w-full max-w-[264px] select-none">
      {/* Top: Organization Switcher + Mobile Close */}
      <div className="px-2.5 pt-1 pb-3 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between lg:hidden px-1 pb-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Workspace
          </span>
          <EditorButton
            tone="socket"
            size="icon-sm"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
          >
            <X className="h-3.5 w-3.5" />
          </EditorButton>
        </div>

        <div className="rounded-2xl bg-black/25 p-1.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35),0_1px_0_rgba(255,255,255,0.04)]">
          <ClientOnly>
            <GhostOrgSwitcher />
          </ClientOnly>
        </div>
      </div>

      {/* Projects Region */}
      <div className="flex-1 min-h-0 flex flex-col px-2.5 pb-1 gap-3">
        {pinnedProjects.length > 0 && (
          <div className="space-y-1.5 shrink-0">
            <div className="px-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-muted">
              <Pin className="h-3 w-3 text-text-muted" />
              <span>Pinned</span>
            </div>
            <GhostScrollArea
              orientation="vertical"
              className="max-h-36"
              viewportClassName="max-h-36 pr-1"
            >
              <div className="flex flex-col gap-0.5">
                {pinnedProjects.map((p) =>
                  renderProjectRow(p, p.canManage ?? true)
                )}
              </div>
            </GhostScrollArea>
          </div>
        )}

        <div className="flex-1 min-h-0 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-1 px-1 shrink-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-text-muted px-1">
              Projects
            </span>
            <div className="flex items-center gap-1 bg-black/25 p-0.5 rounded-xl">
              <EditorButton
                tone={activeTab === 'primary' ? 'surface' : 'ghost3d'}
                size="xs"
                onClick={() => setActiveTab('primary')}
                aria-label={isOrgMode ? 'Team projects' : 'My projects'}
                title={isOrgMode ? 'Team projects' : 'My projects'}
                className="h-6 px-2 text-[11px] rounded-lg"
              >
                <span>{isOrgMode ? 'Team' : 'Mine'}</span>
              </EditorButton>
              <EditorButton
                tone={activeTab === 'shared' ? 'surface' : 'ghost3d'}
                size="xs"
                onClick={() => setActiveTab('shared')}
                aria-label="Shared projects"
                title="Shared projects"
                className="h-6 px-2 text-[11px] rounded-lg"
              >
                <span>Shared</span>
              </EditorButton>
            </div>
          </div>

          <GhostScrollArea
            orientation="vertical"
            className="flex-1 min-h-0"
            viewportClassName="pr-1.5"
          >
            <div className="flex flex-col gap-0.5 pb-1">
              {visibleList.length > 0 ? (
                visibleList.map((p) => renderProjectRow(p, activeTab === 'primary'))
              ) : (
                <div className="py-6 px-3 text-center text-xs text-text-muted rounded-xl bg-white/[0.02]">
                  {activeTab === 'primary'
                    ? isOrgMode
                      ? 'No active team projects.'
                      : 'No active projects.'
                    : 'No shared projects.'}
                </div>
              )}
            </div>
          </GhostScrollArea>
        </div>

        {/* Workspace Views: Active, Archive, Trash */}
        <div className="pt-2 space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => navigateCollection('active')}
            className={cn(
              'w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              collectionView === 'active' && !activeProjectId
                ? 'bg-white/[0.09] text-text-primary'
                : 'text-text-secondary hover:bg-white/[0.05] hover:text-text-primary'
            )}
          >
            <span className="flex items-center gap-2">
              <Folder className="h-3.5 w-3.5 text-text-secondary" />
              <span>All projects</span>
            </span>
            <span className="text-[11px] font-mono tabular-nums text-text-muted">
              {allActiveProjects.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateCollection('archive')}
            className={cn(
              'w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              collectionView === 'archive'
                ? 'bg-white/[0.09] text-text-primary'
                : 'text-text-secondary hover:bg-white/[0.05] hover:text-text-primary'
            )}
          >
            <span className="flex items-center gap-2">
              <Archive className="h-3.5 w-3.5 text-text-muted" />
              <span>Archive</span>
            </span>
            {archivedCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-text-muted">{archivedCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateCollection('trash')}
            className={cn(
              'w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              collectionView === 'trash'
                ? 'bg-white/[0.09] text-text-primary'
                : 'text-text-secondary hover:bg-white/[0.05] hover:text-text-primary'
            )}
          >
            <span className="flex items-center gap-2">
              <Trash2 className="h-3.5 w-3.5 text-text-muted" />
              <span>Trash</span>
            </span>
            {trashedCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-text-muted">{trashedCount}</span>
            )}
          </button>
        </div>

        {/* Footer Account Switcher */}
        <div className="pt-1 shrink-0">
          <div className="rounded-2xl bg-black/25 p-1.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35),0_1px_0_rgba(255,255,255,0.04)]">
            <ClientOnly>
              <GhostUserButton variant="sidebar" />
            </ClientOnly>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile / Tablet Backdrop */}
      <div
        aria-hidden={!isMobileOpen}
        onClick={onCloseMobile}
        className={cn(
          'fixed inset-0 z-40 bg-black/55 backdrop-blur-sm transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:hidden',
          isMobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
      />

      {/* Mobile / Tablet Slide Drawer */}
      <aside
        id={`${id}-mobile`}
        aria-label="Workspace navigation"
        aria-hidden={!isMobileOpen}
        inert={!isMobileOpen ? true : undefined}
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[276px] p-3 bg-[linear-gradient(180deg,var(--bg-shell)_0%,var(--bg-shell-deep)_100%)] shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:hidden',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop Inline Collapsible Sidebar */}
      <aside
        id={id}
        aria-label="Workspace navigation"
        aria-hidden={!isDesktopOpen}
        inert={!isDesktopOpen ? true : undefined}
        className={cn(
          'hidden lg:block shrink-0 h-full overflow-hidden transition-[width,opacity,transform,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          isDesktopOpen
            ? 'w-[264px] mr-3 opacity-100 translate-x-0'
            : 'w-0 mr-0 opacity-0 -translate-x-4 pointer-events-none'
        )}
      >
        {sidebarContent}
      </aside>

      <AnchoredPopup
        open={Boolean(menuState)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setMenuState(null)
        }}
        anchorRef={menuAnchorRef}
        align="end"
        minWidth={192}
        maxWidth={224}
        enableArrowNavigation
        className="p-1.5"
      >
        {menuState && (
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              onClick={() => {
                actions.openShareDialog(menuState.project)
                setMenuState(null)
              }}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5 text-text-secondary shrink-0" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => {
                actions.handleTogglePin(menuState.project._id)
                setMenuState(null)
              }}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
            >
              {menuState.project.isPinned ? (
                <PinOff className="h-3.5 w-3.5 text-text-muted shrink-0" />
              ) : (
                <Pin className="h-3.5 w-3.5 text-text-muted shrink-0" />
              )}
              <span>{menuState.project.isPinned ? 'Unpin' : 'Pin to top'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                actions.openDetailsDialog(menuState.project)
                setMenuState(null)
              }}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
            >
              <Info className="h-3.5 w-3.5 text-text-muted shrink-0" />
              <span>Details</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void actions.handleDuplicateProject(menuState.project)
                setMenuState(null)
              }}
              className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-text-muted shrink-0" />
              <span>Duplicate</span>
            </button>
            {menuState.canManage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    actions.openTagsDialog(menuState.project)
                    setMenuState(null)
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
                >
                  <Tag className="h-3.5 w-3.5 text-text-muted shrink-0" />
                  <span>Edit tags</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    actions.openRenameDialog(menuState.project)
                    setMenuState(null)
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-text-muted shrink-0" />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void actions.handleUpdateStatus(menuState.project._id, 'ARCHIVED')
                    setMenuState(null)
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
                >
                  <Archive className="h-3.5 w-3.5 text-text-muted shrink-0" />
                  <span>Archive</span>
                </button>
                <div className="my-1" />
                <button
                  type="button"
                  onClick={() => {
                    actions.openDeleteDialog(menuState.project)
                    setMenuState(null)
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-state-error/90 hover:bg-state-error/10 hover:text-state-error focus-visible:bg-state-error/10 focus-visible:outline-none transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Move to Trash</span>
                </button>
              </>
            )}
          </div>
        )}
      </AnchoredPopup>
    </>
  )
}
