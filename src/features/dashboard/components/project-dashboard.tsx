'use client'

import React, { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Select } from '@base-ui/react/select'
import {
  Archive,
  ArrowUpRight,
  ArrowUpDown,
  Check,
  ChevronDown,
  Clock,
  Folder,
  Grid3X3,
  LayoutTemplate,
  List,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { CanvasPreview } from './canvas-preview'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { useProjectActions } from '@/hooks/use-project-actions'
import { Doc } from '@/convex/_generated/dataModel'
import { parseSearchQuery, searchProjects, type SearchableProject } from '@/lib/search/search-engine'
import { EmptyStateIllustration } from '@/components/layouts/empty-state-illustration'

type ProjectWithMeta = Doc<'projects'> & {
  isPinned?: boolean
  canManage?: boolean
  activeUsers?: number
}

type SortOption = 'recent' | 'oldest' | 'name-asc' | 'name-desc'

const SORT_ITEMS: Array<{ value: SortOption; label: string }> = [
  { value: 'recent', label: 'Recent' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name-asc', label: 'A–Z' },
  { value: 'name-desc', label: 'Z–A' },
] as const

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp
  const mins = Math.max(0, Math.floor(diffMs / 60000))
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider border',
        status === 'DRAFT' && 'bg-white/[0.04] border-white/[0.08] text-text-muted',
        status === 'REVIEW' && 'bg-accent-primary-dim border-accent-primary/30 text-accent-primary',
        status === 'ARCHIVED' && 'bg-state-error/10 border-state-error/25 text-state-error'
      )}
    >
      {status === 'REVIEW' ? 'In Review' : status === 'ARCHIVED' ? 'Archived' : 'Draft'}
    </span>
  )
}

interface ProjectMenuContentProps {
  project: ProjectWithMeta
  onTogglePin: (id: string) => void
  onRename: (project: Doc<'projects'>) => void
  onArchive: (id: string) => void
  onDelete: (project: Doc<'projects'>) => void
  onClose: () => void
}

function ProjectMenuContent({
  project,
  onTogglePin,
  onRename,
  onArchive,
  onDelete,
  onClose,
}: ProjectMenuContentProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onTogglePin(project._id)
          onClose()
        }}
        className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
      >
        {project.isPinned ? (
          <PinOff className="h-3.5 w-3.5 text-text-muted shrink-0" />
        ) : (
          <Pin className="h-3.5 w-3.5 text-accent-primary shrink-0" />
        )}
        <span>{project.isPinned ? 'Unpin' : 'Pin to top'}</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onRename(project)
          onClose()
        }}
        className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
      >
        <Pencil className="h-3.5 w-3.5 text-text-muted shrink-0" />
        <span>Rename</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onArchive(project._id)
          onClose()
        }}
        className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer"
      >
        <Archive className="h-3.5 w-3.5 text-text-muted shrink-0" />
        <span>Archive</span>
      </button>
      <hr className="my-1 border-white/[0.06]" />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDelete(project)
          onClose()
        }}
        className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-state-error/90 hover:bg-state-error/10 hover:text-state-error focus-visible:bg-state-error/10 focus-visible:outline-none transition-colors cursor-pointer"
      >
        <Trash2 className="h-3.5 w-3.5 shrink-0" />
        <span>Delete</span>
      </button>
    </div>
  )
}

interface ProjectCardProps {
  project: ProjectWithMeta
  isOwner: boolean
  onTogglePin: (id: string) => void
  onArchive: (id: string) => void
  onRename: (project: Doc<'projects'>) => void
  onDelete: (project: Doc<'projects'>) => void
  onClick: (roomId: string) => void
}

function ProjectCard({
  project,
  isOwner,
  onTogglePin,
  onArchive,
  onRename,
  onDelete,
  onClick,
}: ProjectCardProps) {
  const router = useRouter()
  const [showMenu, setShowMenu] = useState(false)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onClick(project.roomId)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick(project.roomId)
        }
      }}
      onMouseEnter={() => router.prefetch(`/editor/${project.roomId}`)}
      className={cn(
        'group relative flex flex-col rounded-2xl p-3.5 cursor-pointer transition-all duration-200 outline-none',
        'bg-shell/90 border border-white/[0.07] shadow-[0_14px_34px_-16px_rgba(0,0,0,0.85)]',
        'hover:border-accent-primary/35 hover:bg-shell-surface focus-visible:ring-2 focus-visible:ring-accent-primary/60'
      )}
    >
      {/* Visual Preview Banner */}
      <div className="relative h-32 w-full mb-3.5">
        <CanvasPreview snapshot={project.canvasSnapshot} />

        {/* Top-left Status & Live Presence */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
          <StatusBadge status={project.status} />
          {(project.activeUsers ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-bg-base/85 border border-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-state-success">
              <span className="h-1.5 w-1.5 rounded-full bg-state-success animate-pulse" />
              {project.activeUsers} live
            </span>
          )}
        </div>

        {/* Top-right Pin Indicator + Actions */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          {project.isPinned && (
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-bg-base/80 border border-white/[0.08] text-accent-primary"
              title="Pinned"
            >
              <Pin className="h-3 w-3" />
            </span>
          )}

          {isOwner && (
            <>
              <EditorButton
                ref={menuTriggerRef}
                tone="socket"
                size="icon-sm"
                aria-label="Project options"
                aria-expanded={showMenu}
                className={cn(
                  'h-7 w-7 transition-opacity',
                  showMenu
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                )}
                onClick={(e) => {
                  e.stopPropagation()
                  setShowMenu((prev) => !prev)
                }}
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </EditorButton>
              <AnchoredPopup
                open={showMenu}
                onOpenChange={setShowMenu}
                anchorRef={menuTriggerRef}
                align="end"
                minWidth={184}
                maxWidth={212}
                enableArrowNavigation
                className="p-1.5"
              >
                <ProjectMenuContent
                  project={project}
                  onTogglePin={onTogglePin}
                  onRename={onRename}
                  onArchive={onArchive}
                  onDelete={onDelete}
                  onClose={() => setShowMenu(false)}
                />
              </AnchoredPopup>
            </>
          )}
        </div>
      </div>

      {/* Title + Room Slug */}
      <div className="space-y-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-text-primary truncate group-hover:text-white transition-colors">
            {project.name}
          </h3>
          <ArrowUpRight className="h-3.5 w-3.5 text-text-faint opacity-0 group-hover:opacity-100 group-hover:text-accent-primary transition-all shrink-0" />
        </div>
        <p className="text-[11px] text-text-faint font-mono truncate">ghost.ai/{project.roomId}</p>
      </div>

      {/* Footer Meta */}
      <div className="mt-3.5 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-text-muted">
        <span>
          {project.nodeCount
            ? `${project.nodeCount} node${project.nodeCount === 1 ? '' : 's'}`
            : 'Blank board'}
        </span>
        <span className="text-text-faint">{formatRelativeTime(project.updatedAt)}</span>
      </div>
    </div>
  )
}

interface ProjectListViewProps {
  projects: ProjectWithMeta[]
  selectedProjects: string[]
  setSelectedProjects: React.Dispatch<React.SetStateAction<string[]>>
  canManageRows: boolean
  onOpen: (roomId: string) => void
  onTogglePin: (id: string) => void
  onArchive: (id: string) => void
  onRename: (project: Doc<'projects'>) => void
  onDelete: (project: Doc<'projects'>) => void
}

function ProjectListView({
  projects,
  selectedProjects,
  setSelectedProjects,
  canManageRows,
  onOpen,
  onTogglePin,
  onArchive,
  onRename,
  onDelete,
}: ProjectListViewProps) {
  const [menuProject, setMenuProject] = useState<ProjectWithMeta | null>(null)
  const menuAnchorRef = useRef<HTMLElement | null>(null)

  return (
    <div className="rounded-2xl bg-shell/90 border border-white/[0.07] overflow-hidden shadow-[0_14px_34px_-16px_rgba(0,0,0,0.85)]">
      <div className="grid grid-cols-12 px-4 sm:px-5 py-2.5 bg-white/[0.02] border-b border-white/[0.06] text-[10px] font-semibold text-text-muted uppercase tracking-[0.12em]">
        <div className="col-span-1 flex items-center" />
        <div className="col-span-6 sm:col-span-5">Blueprint</div>
        <div className="hidden sm:block sm:col-span-2">Status</div>
        <div className="col-span-2 hidden md:block">Nodes</div>
        <div className="col-span-4 sm:col-span-3 md:col-span-1 text-right">Edited</div>
        <div className="col-span-1" />
      </div>

      <div>
        {projects.map((project) => {
          // Rows the user cannot manage never get a checkbox (or menu): the
          // bulk backend silently skips them, which would make selections lie.
          const isRowManageable = canManageRows && (project.canManage ?? true)
          const checked = selectedProjects.includes(project._id)
          return (
            <div
              key={project._id}
              onClick={() => onOpen(project.roomId)}
              className="grid grid-cols-12 px-4 sm:px-5 py-3 border-b border-white/[0.05] last:border-b-0 hover:bg-white/[0.04] transition-colors cursor-pointer group items-center"
            >
              <div className="col-span-1 flex items-center" onClick={(e) => e.stopPropagation()}>
                {isRowManageable ? (
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(next) => {
                      if (next) {
                        setSelectedProjects((prev) => [...prev, project._id])
                      } else {
                        setSelectedProjects((prev) => prev.filter((id) => id !== project._id))
                      }
                    }}
                  />
                ) : null}
              </div>

              <div className="col-span-6 sm:col-span-5 flex items-center gap-3 min-w-0 pr-2">
                <div className="h-9 w-9 shrink-0 rounded-lg overflow-hidden">
                  <CanvasPreview snapshot={project.canvasSnapshot} compact />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-medium text-text-primary truncate group-hover:text-white">
                      {project.name}
                    </span>
                    {project.isPinned && <Pin className="h-3 w-3 text-accent-primary shrink-0" />}
                  </div>
                  <div className="text-[10px] font-mono text-text-faint truncate">
                    ghost.ai/{project.roomId}
                  </div>
                </div>
              </div>

              <div className="hidden sm:block sm:col-span-2">
                <StatusBadge status={project.status} />
              </div>

              <div className="col-span-2 hidden md:block text-xs text-text-muted">
                {project.nodeCount ? `${project.nodeCount} nodes` : '—'}
              </div>

              <div className="col-span-4 sm:col-span-3 md:col-span-1 text-right text-xs text-text-muted">
                {formatRelativeTime(project.updatedAt)}
              </div>

              <div className="col-span-1 flex justify-end" onClick={(e) => e.stopPropagation()}>
                {isRowManageable && (
                  <EditorButton
                    tone="ghost3d"
                    size="icon-sm"
                    aria-label="Project options"
                    className="h-7 w-7 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 text-text-muted hover:text-text-primary"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (menuProject?._id === project._id) {
                        setMenuProject(null)
                      } else {
                        menuAnchorRef.current = e.currentTarget
                        setMenuProject(project)
                      }
                    }}
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </EditorButton>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <AnchoredPopup
        open={Boolean(menuProject)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setMenuProject(null)
        }}
        anchorRef={menuAnchorRef}
        align="end"
        minWidth={184}
        maxWidth={212}
        enableArrowNavigation
        className="p-1.5"
      >
        {menuProject && (
          <ProjectMenuContent
            project={menuProject}
            onTogglePin={onTogglePin}
            onRename={onRename}
            onArchive={onArchive}
            onDelete={onDelete}
            onClose={() => setMenuProject(null)}
          />
        )}
      </AnchoredPopup>
    </div>
  )
}

export function ProjectDashboard({
  onNewProject,
  onBrowseTemplates,
  searchQuery,
  setSearchQuery,
  sortBy,
  setSortBy,
  viewMode,
  setViewMode,
  actions,
}: {
  onNewProject: () => void
  onBrowseTemplates?: () => void
  searchQuery: string
  setSearchQuery: (val: string) => void
  sortBy: SortOption
  setSortBy: React.Dispatch<React.SetStateAction<SortOption>>
  viewMode: 'grid' | 'list'
  setViewMode: (val: 'grid' | 'list') => void
  actions: ReturnType<typeof useProjectActions>
}) {
  const router = useRouter()
  const projects = useQuery(api.projects.list)
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'my-projects' | 'shared'>('my-projects')
  const parsedSearch = useMemo(() => parseSearchQuery(searchQuery), [searchQuery])

  // Bulk selections only make sense within the current tab and filter, so
  // drop them whenever the tab or the search query changes (state adjustment
  // during render — no effect needed).
  const filterKey = `${activeTab}|${searchQuery}`
  const [lastFilterKey, setLastFilterKey] = useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    if (selectedProjects.length > 0) setSelectedProjects([])
  }

  const handleProjectClick = (roomId: string) => {
    router.push(`/editor/${roomId}`)
  }

  if (projects === undefined) {
    return (
      <GhostScrollArea
        orientation="vertical"
        className="h-full w-full"
        viewportClassName="p-5 sm:p-8 space-y-6"
      >
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-6 w-44 rounded-lg bg-white/[0.06] animate-pulse" />
            <div className="h-3.5 w-32 rounded-md bg-white/[0.04] animate-pulse" />
          </div>
          <div className="h-9 w-48 rounded-xl bg-white/[0.05] animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-shell/80 border border-white/[0.06] p-3.5 space-y-3"
            >
              <div className="h-32 w-full rounded-xl bg-white/[0.04] animate-pulse" />
              <div className="h-4 w-2/3 rounded-md bg-white/[0.06] animate-pulse" />
              <div className="h-3 w-1/2 rounded-md bg-white/[0.04] animate-pulse" />
            </div>
          ))}
        </div>
      </GhostScrollArea>
    )
  }

  const myProjects = (projects?.owned ?? []) as ProjectWithMeta[]
  const sharedProjects = (projects?.shared ?? []) as ProjectWithMeta[]
  const allProjects = [...myProjects, ...sharedProjects]
  const allTags = Array.from(new Set(allProjects.flatMap((p) => p.tags || []))).sort()

  const sortProjects = (list: ProjectWithMeta[]) => {
    return [...list].sort((a, b) => {
      // Pinned projects always float to the top within every sort mode.
      const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned))
      if (pinDiff !== 0) return pinDiff
      switch (sortBy) {
        case 'name-asc':
          return a.name.localeCompare(b.name)
        case 'name-desc':
          return b.name.localeCompare(a.name)
        case 'oldest':
          return (a.createdAt || 0) - (b.createdAt || 0)
        case 'recent':
        default:
          return (b.updatedAt || 0) - (a.updatedAt || 0)
      }
    })
  }

  const filterList = (list: ProjectWithMeta[]) => {
    const byTag = activeTag ? list.filter((p) => p.tags && p.tags.includes(activeTag)) : list
    if (!searchQuery.trim()) return sortProjects(byTag)
    return searchProjects(byTag as SearchableProject[], parsedSearch).map(
      (r) => r.project as ProjectWithMeta
    )
  }

  const filteredProjects = filterList(allProjects)
  const recentProjects = [...filteredProjects]
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 4)

  const filteredMyProjects = filterList(myProjects)
  const filteredSharedProjects = filterList(sharedProjects)

  const isFiltered = Boolean(searchQuery.trim() || activeTag)
  const isSearchActive = Boolean(searchQuery.trim())
  const currentList = activeTab === 'my-projects' ? filteredMyProjects : filteredSharedProjects
  const isOrgMode = Boolean(projects?.activeOrgId)

  const clearFilters = () => {
    setSearchQuery('')
    setActiveTag(null)
  }

  return (
    <GhostScrollArea
      orientation="vertical"
      className="h-full w-full"
      viewportClassName="px-5 py-6 sm:px-8 sm:py-7"
    >
      <div className="flex flex-col space-y-7">
      {/* Workspace Header & Segmented Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-text-primary">
            {isOrgMode ? 'Team workspace' : 'My workspace'}
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            {myProjects.length} {isOrgMode ? 'team' : 'owned'} blueprint
            {myProjects.length === 1 ? '' : 's'}
            {sharedProjects.length > 0 ? ` · ${sharedProjects.length} shared` : ''}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Project collections"
            className="inline-flex items-center gap-1 rounded-2xl bg-shell border border-white/[0.07] p-1 w-full sm:w-fit"
          >
            <EditorButton
              type="button"
              role="tab"
              aria-selected={activeTab === 'my-projects'}
              tone={activeTab === 'my-projects' ? 'surface' : 'ghost3d'}
              size="sm"
              onClick={() => setActiveTab('my-projects')}
              className="flex-1 sm:flex-initial px-3.5 text-xs"
            >
              <Folder
                className={cn(
                  'h-3.5 w-3.5',
                  activeTab === 'my-projects' ? 'text-accent-primary' : 'text-text-muted'
                )}
              />
              <span>{isOrgMode ? 'Team Projects' : 'My Projects'}</span>
              <span className="ml-0.5 text-[11px] text-text-muted">{filteredMyProjects.length}</span>
            </EditorButton>
            <EditorButton
              type="button"
              role="tab"
              aria-selected={activeTab === 'shared'}
              tone={activeTab === 'shared' ? 'surface' : 'ghost3d'}
              size="sm"
              onClick={() => setActiveTab('shared')}
              className="flex-1 sm:flex-initial px-3.5 text-xs"
            >
              <Users
                className={cn(
                  'h-3.5 w-3.5',
                  activeTab === 'shared' ? 'text-accent-primary' : 'text-text-muted'
                )}
              />
              <span>Shared</span>
              <span className="ml-0.5 text-[11px] text-text-muted">
                {filteredSharedProjects.length}
              </span>
            </EditorButton>
          </div>

          <div className="flex items-center justify-end gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-black/25 p-1">
              <EditorButton
                tone={viewMode === 'grid' ? 'surface' : 'ghost3d'}
                size="icon-sm"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                title="Show projects as cards"
                aria-pressed={viewMode === 'grid'}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
              </EditorButton>
              <EditorButton
                tone={viewMode === 'list' ? 'surface' : 'ghost3d'}
                size="icon-sm"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                title="Show projects as a list"
                aria-pressed={viewMode === 'list'}
              >
                <List className="h-3.5 w-3.5" />
              </EditorButton>
            </div>

            <Select.Root
              items={SORT_ITEMS}
              value={sortBy}
              onValueChange={(value) => {
                if (value) setSortBy(value)
              }}
            >
              <Select.Trigger
                aria-label="Sort projects"
                disabled={isSearchActive}
                title={isSearchActive ? 'Sorted by relevance while searching' : 'Change project order'}
                className={editorButtonClass({
                  tone: 'surface',
                  size: 'sm',
                  className: 'px-2.5 text-xs text-text-secondary hover:text-text-primary gap-1.5',
                })}
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-text-muted" />
                <Select.Value />
                <Select.Icon className="text-text-muted">
                  <ChevronDown className="h-3.5 w-3.5" />
                </Select.Icon>
              </Select.Trigger>

              <Select.Portal>
                <Select.Positioner sideOffset={8} align="end" className="z-[70]">
                  <Select.Popup className="min-w-[168px] rounded-2xl bg-shell/95 backdrop-blur-2xl border border-white/[0.08] p-1.5 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.06)] outline-none transition-[opacity,transform] duration-150 data-[starting-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[ending-style]:opacity-0 data-[ending-style]:-translate-y-1">
                    <Select.List className="flex flex-col gap-0.5">
                      {SORT_ITEMS.map((item) => (
                        <Select.Item
                          key={item.value}
                          value={item.value}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-text-secondary cursor-pointer select-none outline-none transition-colors data-[highlighted]:bg-white/[0.08] data-[highlighted]:text-text-primary data-[selected]:text-text-primary data-[selected]:font-medium"
                        >
                          <Select.ItemText>{item.label}</Select.ItemText>
                          <Select.ItemIndicator>
                            <Check className="h-3.5 w-3.5 text-accent-primary" />
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                    </Select.List>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </div>
        </div>
      </div>

      {/* Recent Quick-Jump Strip */}
      {recentProjects.length > 0 && !isFiltered && (
        <section className="space-y-3">
          <h2 className="text-[11px] font-semibold text-text-muted uppercase tracking-[0.12em] flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-accent-primary" />
            <span>Recent projects</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {recentProjects.map((project) => (
              <Link
                key={project._id}
                href={`/editor/${project.roomId}`}
                prefetch={true}
                className="p-3 rounded-2xl bg-shell/90 border border-white/[0.07] hover:border-accent-primary/35 hover:bg-shell-surface flex items-center gap-3 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.85)] transition-all group"
              >
                <div className="h-11 w-11 shrink-0 rounded-xl overflow-hidden">
                  <CanvasPreview snapshot={project.canvasSnapshot} compact />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs sm:text-sm font-medium text-text-primary truncate group-hover:text-white">
                      {project.name}
                    </p>
                    {(project.activeUsers ?? 0) > 0 && (
                      <span className="h-1.5 w-1.5 rounded-full bg-state-success shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-text-muted truncate mt-0.5">
                    Edited {formatRelativeTime(project.updatedAt)}
                  </p>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-text-faint opacity-0 group-hover:opacity-100 group-hover:text-accent-primary transition-all shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Tag Filters */}
      {allTags.length > 0 && (
        <GhostScrollArea orientation="horizontal" className="w-full" viewportClassName="pb-2">
          <div className="flex items-center gap-2 w-max">
            <span className="text-[11px] uppercase tracking-wider text-text-muted font-medium mr-1 shrink-0">
              Tags
            </span>
            <EditorButton
              tone={activeTag === null ? 'primarySoft' : 'socket'}
              size="xs"
              onClick={() => setActiveTag(null)}
            >
              All
            </EditorButton>
            {allTags.map((tag) => (
              <EditorButton
                key={tag}
                tone={activeTag === tag ? 'primarySoft' : 'socket'}
                size="xs"
                onClick={() => setActiveTag(activeTag === tag ? null : tag)}
              >
                #{tag}
              </EditorButton>
            ))}
          </div>
        </GhostScrollArea>
      )}

      {/* Bulk Action Floating Bar */}
      {selectedProjects.length > 0 && (
        <div className="p-3.5 bg-shell/95 border border-accent-primary/25 rounded-2xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.9)] flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
          <span className="text-xs sm:text-sm font-medium text-accent-primary">
            {selectedProjects.length} picked — what&apos;s the move?
          </span>
          <div className="flex items-center gap-2">
            <EditorButton
              tone="socket"
              size="sm"
              onClick={() => setSelectedProjects([])}
              className="text-xs"
            >
              Cancel
            </EditorButton>
            <EditorButton
              tone="aiSoft"
              size="sm"
              onClick={() => {
                actions.handleBulkUpdateStatus(selectedProjects, 'ARCHIVED')
                setSelectedProjects([])
              }}
              className="text-xs"
            >
              <span>Archive</span>
            </EditorButton>
            <EditorButton
              tone="destructive"
              size="sm"
              onClick={() => {
                actions.handleBulkDelete(selectedProjects)
                setSelectedProjects([])
              }}
              className="text-xs"
            >
              <span>Delete</span>
            </EditorButton>
          </div>
        </div>
      )}

      {/* Main Projects Content */}
      <section className="flex-1 min-h-0">
        {currentList.length > 0 ? (
          viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {currentList.map((project) => (
                <ProjectCard
                  key={project._id}
                  project={project}
                  isOwner={activeTab === 'my-projects' && (project.canManage ?? true)}
                  onTogglePin={(id) => actions.handleTogglePin(id)}
                  onArchive={(id) => actions.handleUpdateStatus(id, 'ARCHIVED')}
                  onRename={(p) => actions.openRenameDialog(p)}
                  onDelete={(p) => actions.openDeleteDialog(p)}
                  onClick={handleProjectClick}
                />
              ))}
            </div>
          ) : (
            <ProjectListView
              projects={currentList}
              selectedProjects={selectedProjects}
              setSelectedProjects={setSelectedProjects}
              canManageRows={activeTab === 'my-projects'}
              onOpen={handleProjectClick}
              onTogglePin={(id) => actions.handleTogglePin(id)}
              onArchive={(id) => actions.handleUpdateStatus(id, 'ARCHIVED')}
              onRename={(p) => actions.openRenameDialog(p)}
              onDelete={(p) => actions.openDeleteDialog(p)}
            />
          )
        ) : (
          <div className="min-h-[320px] flex flex-col items-center justify-center text-center px-6 py-16">
            <EmptyStateIllustration
              type={isFiltered ? 'search' : activeTab === 'shared' ? 'shared' : 'projects'}
              className="mb-6"
            />

            {isFiltered ? (
              <>
                <p className="text-sm font-semibold text-text-primary">
                  No projects found.
                </p>
                <p className="text-xs text-text-muted mt-1.5 max-w-sm">
                  Try another keyword, layer swatch, or reset active filters to see everything.
                </p>
                <EditorButton tone="socket" size="sm" onClick={clearFilters} className="mt-5">
                  Clear filters
                </EditorButton>
              </>
            ) : activeTab === 'shared' ? (
              <>
                <p className="text-sm font-semibold text-text-primary">
                  No shared projects yet.
                </p>
                <p className="text-xs text-text-muted mt-1.5 max-w-sm">
                  Projects shared with you will appear here.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-text-primary">No projects yet</p>
                <p className="text-xs text-text-muted mt-1.5 max-w-sm">
                  Create a project or start from a template.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <EditorButton tone="primary" size="md" onClick={onNewProject}>
                    <span>New project</span>
                  </EditorButton>
                  {onBrowseTemplates && (
                    <EditorButton tone="surface" size="md" onClick={onBrowseTemplates}>
                      <span>Browse Templates</span>
                    </EditorButton>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </section>
      </div>
    </GhostScrollArea>
  )
}
