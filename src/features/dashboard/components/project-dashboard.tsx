'use client'

import React, { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Select } from '@base-ui/react/select'
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  ChevronDown,
  Folder,
  Grid3X3,
  Info,
  LayoutTemplate,
  List,
  MoreVertical,
  Pin,
  RotateCcw,
  Share2,
  Trash2,
  Users,
} from 'lucide-react'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { cn, formatRelativeTime } from '@/lib/utils'
import { CanvasPreview } from './canvas-preview'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { useProjectActions, type ProjectStatus } from '@/hooks/use-project-actions'
import { Doc } from '@/convex/_generated/dataModel'
import {
  selectProjectCollection,
  type ProjectSortOrder,
  type SearchableProject,
} from '@/lib/search/search-engine'
import { DEFAULT_TRASH_RETENTION_DAYS } from '@/convex/lib/specTemplates'
import { toCanvasSnapshot } from '@/convex/lib/canvasSnapshot'
import type { CanvasTemplate } from '@/lib/templates'
import { EmptyStateIllustration } from '@/components/layouts/empty-state-illustration'
import { Skeleton } from '@/components/layouts/loading-skeleton'
import { ProjectMenuContent } from './project-menu-content'
import type { WorkspaceCollectionView } from './editor-shell'

type ProjectWithMeta = Doc<'projects'> & {
  isPinned?: boolean
  canManage?: boolean
  activeUsers?: number
}

type SortOption = ProjectSortOrder

const SORT_ITEMS: Array<{ value: SortOption; label: string }> = [
  { value: 'recent', label: 'Recent' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name-asc', label: 'A–Z' },
  { value: 'name-desc', label: 'Z–A' },
] as const

function formatTrashCountdown(trashExpiresAt?: number): string {
  if (!trashExpiresAt) return 'Deletes in 7d'
  const remainingMs = trashExpiresAt - Date.now()
  if (remainingMs <= 0) return 'Expiring soon'
  const totalHours = Math.ceil(remainingMs / (1000 * 60 * 60))
  if (totalHours < 24) return `Deletes in ${totalHours}h`
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  return hours > 0 ? `Deletes in ${days}d ${hours}h` : `Deletes in ${days}d`
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'DRAFT') return null
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider',
        status === 'REVIEW' && 'bg-white/[0.10] text-text-primary',
        status === 'ARCHIVED' && 'bg-bg-subtle/90 text-text-muted'
      )}
    >
      {status === 'REVIEW' ? 'In review' : 'Archived'}
    </span>
  )
}

interface ProjectCardProps {
  project: ProjectWithMeta
  collectionView: WorkspaceCollectionView
  isManageable: boolean
  activeTag: string | null
  onSelectTag: (tag: string) => void
  onTogglePin: (id: string) => void
  onShare: (project: ProjectWithMeta) => void
  onEditTags: (project: ProjectWithMeta) => void
  onViewDetails: (project: ProjectWithMeta) => void
  onDuplicate: (project: ProjectWithMeta) => void
  onUpdateStatus: (id: string, status: ProjectStatus) => void
  onRestoreTrash: (id: string) => void
  onRename: (project: ProjectWithMeta) => void
  onDelete: (project: ProjectWithMeta) => void
  onClick: (roomId: string) => void
}

function ProjectCard({
  project,
  collectionView,
  isManageable,
  activeTag,
  onSelectTag,
  onTogglePin,
  onShare,
  onEditTags,
  onViewDetails,
  onDuplicate,
  onUpdateStatus,
  onRestoreTrash,
  onRename,
  onDelete,
  onClick,
}: ProjectCardProps) {
  const router = useRouter()
  const [showMenu, setShowMenu] = useState(false)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const tags = project.tags ?? []
  const isTrash = collectionView === 'trash'

  const handleActivate = () => {
    if (isTrash) return
    onClick(project.roomId)
  }

  return (
    <div
      role={isTrash ? undefined : 'button'}
      tabIndex={isTrash ? undefined : 0}
      onClick={handleActivate}
      onKeyDown={
        isTrash
          ? undefined
          : (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleActivate()
              }
            }
      }
      onMouseEnter={isTrash ? undefined : () => router.prefetch(`/editor/${project.roomId}`)}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-bg-surface transition-[border-color,background-color] duration-150 outline-none',
        !isTrash &&
          'cursor-pointer hover:border-white/[0.14] hover:bg-bg-elevated focus-visible:ring-2 focus-visible:ring-accent-primary-text/60'
      )}
    >
      {/* Full-bleed Visual Preview */}
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-white/[0.05] bg-bg-shell-deep">
        <CanvasPreview snapshot={project.canvasSnapshot} className="rounded-none" />

        {/* Top-left Status & Live Presence (exceptions only) */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
          {isTrash ? (
            <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium bg-state-error/15 text-state-error tabular-nums backdrop-blur-sm">
              {formatTrashCountdown(project.trashExpiresAt)}
            </span>
          ) : (
            <StatusBadge status={project.status} />
          )}
          {!isTrash && (project.activeUsers ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-bg-base/85 backdrop-blur-sm px-1.5 py-0.5 text-[10px] font-medium text-state-success tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full bg-state-success" />
              {project.activeUsers} live
            </span>
          )}
        </div>

        {/* Top-right Hover-Revealed Actions */}
        <div
          className={cn(
            'absolute top-2.5 right-2.5 flex items-center gap-1 transition-opacity duration-150',
            showMenu
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto'
          )}
        >
          {collectionView === 'active' && (
            <EditorButton
              tone={project.isPinned ? 'primarySoft' : 'socket'}
              size="icon-sm"
              aria-label={project.isPinned ? `Unpin ${project.name}` : `Pin ${project.name}`}
              title={project.isPinned ? 'Unpin' : 'Pin to top'}
              className="h-7 w-7 bg-bg-base/80 backdrop-blur-md hover:bg-bg-elevated"
              onClick={(e) => {
                e.stopPropagation()
                onTogglePin(project._id)
              }}
            >
              <Pin
                className={cn(
                  'h-3.5 w-3.5',
                  project.isPinned ? 'text-text-primary' : 'text-text-muted'
                )}
              />
            </EditorButton>
          )}

          <EditorButton
            ref={menuTriggerRef}
            tone="socket"
            size="icon-sm"
            aria-label={`Project options for ${project.name}`}
            aria-expanded={showMenu}
            className="h-7 w-7 bg-bg-base/80 backdrop-blur-md hover:bg-bg-elevated"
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
            minWidth={192}
            maxWidth={224}
            enableArrowNavigation
            className="p-1.5"
          >
            <ProjectMenuContent
              project={project}
              collectionView={collectionView}
              isManageable={isManageable}
              onOpen={onClick}
              onTogglePin={onTogglePin}
              onShare={onShare}
              onEditTags={onEditTags}
              onViewDetails={onViewDetails}
              onDuplicate={onDuplicate}
              onRename={onRename}
              onUpdateStatus={onUpdateStatus}
              onRestoreTrash={onRestoreTrash}
              onDelete={onDelete}
              onClose={() => setShowMenu(false)}
            />
          </AnchoredPopup>
        </div>
      </div>

      {/* Compact Footer */}
      {isTrash ? (
        <div className="px-3.5 py-3 flex flex-col gap-2.5 min-w-0">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-text-primary truncate">{project.name}</h3>
            <p className="mt-0.5 text-[11px] text-text-muted tabular-nums">
              Edited {formatRelativeTime(project.updatedAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <EditorButton
              tone="surface"
              size="xs"
              onClick={() => onRestoreTrash(project._id)}
              className="flex-1 text-xs"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Restore</span>
            </EditorButton>
            <EditorButton
              tone="destructive"
              size="xs"
              onClick={() => onDelete(project)}
              className="flex-1 text-xs"
            >
              <Trash2 className="h-3 w-3" />
              <span>Delete</span>
            </EditorButton>
          </div>
        </div>
      ) : (
        <div className="px-3.5 py-3 flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <h3 className="text-sm font-medium text-text-primary truncate">{project.name}</h3>
            {project.isPinned && (
              <Pin
                className="h-3 w-3 shrink-0 text-text-muted"
                aria-label="Pinned"
              />
            )}
          </div>
          <p className="text-xs text-text-muted tabular-nums truncate">
            Edited {formatRelativeTime(project.updatedAt)}
          </p>

          {tags.length > 0 && (
            <div
              className="mt-1.5 flex flex-wrap items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              {tags.slice(0, 3).map((tag) => {
                const selected = activeTag?.toLowerCase() === tag.toLowerCase()
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSelectTag(tag)}
                    className={cn(
                      'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer',
                      selected
                        ? 'bg-white/[0.12] text-text-primary'
                        : 'bg-white/[0.04] text-text-muted hover:bg-white/[0.08] hover:text-text-primary'
                    )}
                  >
                    #{tag}
                  </button>
                )
              })}
              {tags.length > 3 && (
                <span className="text-[10px] text-text-faint font-mono tabular-nums">
                  +{tags.length - 3}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface ProjectListViewProps {
  projects: ProjectWithMeta[]
  collectionView: WorkspaceCollectionView
  selectedProjects: string[]
  setSelectedProjects: React.Dispatch<React.SetStateAction<string[]>>
  canManageRows: boolean
  onOpen: (roomId: string) => void
  onTogglePin: (id: string) => void
  onShare: (project: ProjectWithMeta) => void
  onEditTags: (project: ProjectWithMeta) => void
  onViewDetails: (project: ProjectWithMeta) => void
  onDuplicate: (project: ProjectWithMeta) => void
  onUpdateStatus: (id: string, status: ProjectStatus) => void
  onRestoreTrash: (id: string) => void
  onRename: (project: ProjectWithMeta) => void
  onDelete: (project: ProjectWithMeta) => void
}

function ProjectListView({
  projects,
  collectionView,
  selectedProjects,
  setSelectedProjects,
  canManageRows,
  onOpen,
  onTogglePin,
  onShare,
  onEditTags,
  onViewDetails,
  onDuplicate,
  onUpdateStatus,
  onRestoreTrash,
  onRename,
  onDelete,
}: ProjectListViewProps) {
  const [menuProject, setMenuProject] = useState<ProjectWithMeta | null>(null)
  const menuAnchorRef = useRef<HTMLElement | null>(null)
  const isTrash = collectionView === 'trash'

  const allManageableIds = projects
    .filter((p) => canManageRows && (p.canManage ?? true))
    .map((p) => p._id)
  const allSelected =
    allManageableIds.length > 0 && allManageableIds.every((id) => selectedProjects.includes(id))

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-12 items-center gap-3 px-3 py-2 text-[11px] font-medium text-text-muted">
        <div className="col-span-6 sm:col-span-6 flex items-center gap-3">
          {allManageableIds.length > 0 && (
            <div
              className={cn(
                'flex items-center transition-opacity',
                allSelected || selectedProjects.length > 0
                  ? 'opacity-100'
                  : 'opacity-40 hover:opacity-100 focus-within:opacity-100'
              )}
            >
              <Checkbox
                checked={allSelected}
                aria-label="Select all projects"
                onCheckedChange={(checked) => {
                  setSelectedProjects(checked ? allManageableIds : [])
                }}
              />
            </div>
          )}
          <span>Project</span>
        </div>
        <div className="hidden sm:block sm:col-span-2">{isTrash ? 'Expires' : 'Status'}</div>
        <div className="col-span-4 sm:col-span-2 text-right">Edited</div>
        <div className="col-span-2 sm:col-span-2 text-right">Actions</div>
      </div>

      <div className="space-y-0.5">
        {projects.map((project) => {
          const isRowManageable = canManageRows && (project.canManage ?? true)
          const checked = selectedProjects.includes(project._id)

          return (
            <div
              key={project._id}
              onClick={() => {
                if (!isTrash) onOpen(project.roomId)
              }}
              className={cn(
                'group grid grid-cols-12 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
                checked && 'bg-white/[0.04]',
                !isTrash && 'hover:bg-white/[0.04] cursor-pointer'
              )}
            >
              <div className="col-span-6 sm:col-span-6 flex items-center gap-3 min-w-0 pr-2">
                {allManageableIds.length > 0 && (
                  <div
                    className={cn(
                      'flex items-center shrink-0 transition-opacity',
                      checked || selectedProjects.length > 0
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                    )}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isRowManageable ? (
                      <Checkbox
                        checked={checked}
                        aria-label={`Select ${project.name}`}
                        onCheckedChange={(next) => {
                          if (next) {
                            setSelectedProjects((prev) => [...prev, project._id])
                          } else {
                            setSelectedProjects((prev) => prev.filter((id) => id !== project._id))
                          }
                        }}
                      />
                    ) : (
                      <span className="h-4 w-4" />
                    )}
                  </div>
                )}

                <div className="h-9 w-14 shrink-0 rounded-lg overflow-hidden border border-white/[0.06] bg-bg-shell-deep">
                  <CanvasPreview snapshot={project.canvasSnapshot} compact className="rounded-none" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-medium text-text-primary truncate">
                      {project.name}
                    </span>
                    {(project.activeUsers ?? 0) > 0 && !isTrash && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-state-success shrink-0"
                        title={`${project.activeUsers} live`}
                      />
                    )}
                  </div>
                  {(project.tags?.length ?? 0) > 0 && !isTrash && (
                    <div className="hidden md:flex items-center gap-1.5 mt-0.5 truncate">
                      {project.tags!.slice(0, 2).map((tag) => (
                        <span key={tag} className="text-[10px] text-text-faint">
                          #{tag}
                        </span>
                      ))}
                      {project.tags!.length > 2 && (
                        <span className="text-[10px] text-text-faint font-mono tabular-nums">
                          +{project.tags!.length - 2}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="hidden sm:block sm:col-span-2">
                {isTrash ? (
                  <span className="text-xs text-state-error font-medium tabular-nums">
                    {formatTrashCountdown(project.trashExpiresAt)}
                  </span>
                ) : (
                  <StatusBadge status={project.status} />
                )}
              </div>

              <div className="col-span-4 sm:col-span-2 text-right text-xs text-text-muted">
                {formatRelativeTime(project.updatedAt)}
              </div>

              <div
                className="col-span-2 sm:col-span-2 flex items-center justify-end gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                {collectionView === 'active' && (
                  <button
                    type="button"
                    aria-label={project.isPinned ? `Unpin ${project.name}` : `Pin ${project.name}`}
                    title={project.isPinned ? 'Unpin' : 'Pin to top'}
                    className={cn(
                      'inline-flex h-7 w-7 items-center justify-center rounded-lg transition-all cursor-pointer hover:bg-white/[0.06]',
                      project.isPinned
                        ? 'opacity-100 text-text-primary'
                        : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 text-text-muted hover:text-text-primary'
                    )}
                    onClick={() => onTogglePin(project._id)}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                )}

                {isTrash && (
                  <button
                    type="button"
                    aria-label={`Restore ${project.name}`}
                    title="Restore"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-text-primary transition-colors hover:bg-white/[0.06] cursor-pointer"
                    onClick={() => onRestoreTrash(project._id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}

                <button
                  type="button"
                  aria-label={`Project options for ${project.name}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-white/[0.06] hover:text-text-primary cursor-pointer"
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
                </button>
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
        minWidth={192}
        maxWidth={224}
        enableArrowNavigation
        className="p-1.5"
      >
        {menuProject && (
          <ProjectMenuContent
            project={menuProject}
            collectionView={collectionView}
            isManageable={canManageRows && (menuProject.canManage ?? true)}
            onOpen={onOpen}
            onTogglePin={onTogglePin}
            onShare={onShare}
            onEditTags={onEditTags}
            onViewDetails={onViewDetails}
            onDuplicate={onDuplicate}
            onRename={onRename}
            onUpdateStatus={onUpdateStatus}
            onRestoreTrash={onRestoreTrash}
            onDelete={onDelete}
            onClose={() => setMenuProject(null)}
          />
        )}
      </AnchoredPopup>
    </div>
  )
}

function ContinueHero({
  project,
  activeTag,
  onSelectTag,
  onOpen,
  onShare,
  onViewDetails,
}: {
  project: ProjectWithMeta
  activeTag: string | null
  onSelectTag: (tag: string) => void
  onOpen: (roomId: string) => void
  onShare: (project: ProjectWithMeta) => void
  onViewDetails: (project: ProjectWithMeta) => void
}) {
  const tags = project.tags ?? []
  const liveCount = project.activeUsers ?? 0

  return (
    <section aria-label="Continue where you left off">
      <div className="group grid grid-cols-1 md:grid-cols-[minmax(240px,340px)_1fr] overflow-hidden rounded-2xl border border-white/[0.06] bg-bg-surface transition-colors duration-150 hover:border-white/[0.12]">
        <Link
          href={`/editor/${project.roomId}`}
          prefetch={true}
          className="relative aspect-[16/9] md:aspect-auto md:min-h-[168px] w-full overflow-hidden border-b md:border-b-0 md:border-r border-white/[0.06] bg-bg-shell-deep block outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-primary-text/60"
          aria-label={`Open ${project.name}`}
        >
          <CanvasPreview snapshot={project.canvasSnapshot} className="rounded-none" />
          {(project.status !== 'DRAFT' || liveCount > 0) && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
              <StatusBadge status={project.status} />
              {liveCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-bg-base/85 backdrop-blur-sm px-2 py-0.5 text-[10px] font-medium text-state-success tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-state-success" />
                  {liveCount} live
                </span>
              )}
            </div>
          )}
        </Link>

        <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 min-w-0">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-medium text-text-muted">
              <span>Continue where you left off</span>
              {project.isPinned && (
                <Pin className="h-3 w-3 text-text-muted shrink-0" aria-label="Pinned" />
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <h2 className="font-heading text-base sm:text-lg font-semibold tracking-tight text-text-primary truncate">
                {project.name}
              </h2>
              {project.description?.trim() && (
                <p className="text-xs text-text-secondary line-clamp-2 max-w-2xl">
                  {project.description.trim()}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted tabular-nums">
              <span>Edited {formatRelativeTime(project.updatedAt)}</span>
              {project.status === 'REVIEW' && (
                <>
                  <span aria-hidden="true" className="text-text-faint">
                    ·
                  </span>
                  <span className="text-text-secondary">In review</span>
                </>
              )}
              {liveCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-text-faint">
                    ·
                  </span>
                  <span className="text-state-success">
                    {liveCount} active collaborator{liveCount === 1 ? '' : 's'}
                  </span>
                </>
              )}
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {tags.slice(0, 5).map((tag) => {
                  const selected = activeTag?.toLowerCase() === tag.toLowerCase()
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onSelectTag(tag)}
                      className={cn(
                        'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer',
                        selected
                          ? 'bg-white/[0.12] text-text-primary'
                          : 'bg-white/[0.04] text-text-secondary hover:bg-white/[0.08] hover:text-text-primary'
                      )}
                    >
                      #{tag}
                    </button>
                  )
                })}
                {tags.length > 5 && (
                  <span className="text-[11px] text-text-faint font-mono tabular-nums">
                    +{tags.length - 5}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <EditorButton
              tone="primary"
              size="sm"
              onClick={() => onOpen(project.roomId)}
            >
              <span>Open canvas</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </EditorButton>
            <EditorButton
              tone="surface"
              size="sm"
              onClick={() => onShare(project)}
            >
              <Share2 className="h-3.5 w-3.5 text-text-secondary" />
              <span>Share</span>
            </EditorButton>
            <EditorButton
              tone="ghost3d"
              size="sm"
              onClick={() => onViewDetails(project)}
            >
              <Info className="h-3.5 w-3.5 text-text-muted" />
              <span>Details</span>
            </EditorButton>
          </div>
        </div>
      </div>
    </section>
  )
}

function StarterTemplatesRow({
  templates,
  onSelectTemplate,
  onBrowseTemplates,
}: {
  templates: CanvasTemplate[]
  onSelectTemplate: (template: CanvasTemplate) => void
  onBrowseTemplates?: () => void
}) {
  if (templates.length === 0) return null

  return (
    <section className="space-y-3 pt-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <LayoutTemplate className="h-3.5 w-3.5 text-text-muted" />
          <h2 className="text-xs font-medium text-text-secondary">Start from a template</h2>
        </div>
        {onBrowseTemplates && (
          <EditorButton
            tone="ghost3d"
            size="xs"
            onClick={onBrowseTemplates}
            className="text-xs text-text-muted hover:text-text-primary"
          >
            <span>Browse all</span>
            <ArrowRight className="h-3 w-3" />
          </EditorButton>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {templates.map((tpl) => {
          const snapshot = toCanvasSnapshot(tpl.nodes ?? [], tpl.edges ?? [])
          return (
            <button
              key={tpl.slug}
              type="button"
              onClick={() => onSelectTemplate(tpl)}
              className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-bg-surface text-left transition-[border-color,background-color] duration-150 hover:border-white/[0.14] hover:bg-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary-text/60 cursor-pointer"
            >
              <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/[0.05] bg-bg-shell-deep">
                <CanvasPreview snapshot={snapshot} className="rounded-none" />
              </div>
              <div className="px-3.5 py-2.5 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-text-primary truncate">
                  {tpl.name}
                </p>
                <p className="mt-0.5 text-[11px] text-text-muted truncate">{tpl.category}</p>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function ProjectDashboard({
  onNewProject,
  onBrowseTemplates,
  onSelectTemplate,
  searchQuery,
  setSearchQuery,
  sortBy,
  setSortBy,
  viewMode,
  setViewMode,
  collectionView,
  onChangeCollectionView,
  actions,
}: {
  onNewProject: () => void
  onBrowseTemplates?: () => void
  onSelectTemplate?: (template: CanvasTemplate) => void
  searchQuery: string
  setSearchQuery: (val: string) => void
  sortBy: SortOption
  setSortBy: React.Dispatch<React.SetStateAction<SortOption>>
  viewMode: 'grid' | 'list'
  setViewMode: (val: 'grid' | 'list') => void
  collectionView: WorkspaceCollectionView
  onChangeCollectionView: (view: WorkspaceCollectionView) => void
  actions: ReturnType<typeof useProjectActions>
}) {
  const router = useRouter()
  const projects = useQuery(api.projects.list)
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'my-projects' | 'shared'>('my-projects')

  const isFiltered = Boolean(searchQuery.trim() || activeTag)

  const filterKey = `${collectionView}|${activeTab}|${searchQuery}`
  const [lastFilterKey, setLastFilterKey] = useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    if (selectedProjects.length > 0) setSelectedProjects([])
  }

  const handleProjectClick = (roomId: string) => {
    router.push(`/editor/${roomId}`)
  }

  const dashboardLists = useMemo(() => {
    const owned = (projects?.owned ?? []) as ProjectWithMeta[]
    const shared = (projects?.shared ?? []) as ProjectWithMeta[]
    const trashed = (projects?.trashed ?? []) as ProjectWithMeta[]

    const activeOwned = owned.filter((p) => p.status !== 'ARCHIVED')
    const activeShared = shared.filter((p) => p.status !== 'ARCHIVED')
    const archived = [...owned, ...shared].filter(
      (p) => p.status === 'ARCHIVED' && (p.canManage ?? true)
    )
    const activeAll = [...activeOwned, ...activeShared]

    const filterList = (list: ProjectWithMeta[], pinFirst: boolean) =>
      selectProjectCollection(list as Array<ProjectWithMeta & SearchableProject>, {
        searchQuery,
        sortBy,
        activeTag,
        pinFirst,
      }) as ProjectWithMeta[]

    const featuredProject =
      collectionView === 'active' && activeAll.length > 0
        ? [...activeAll].sort(
            (a, b) =>
              Math.max(b.lastAccessedAt ?? 0, b.updatedAt ?? 0) -
              Math.max(a.lastAccessedAt ?? 0, a.updatedAt ?? 0)
          )[0] ?? null
        : null

    const filteredMyProjects =
      collectionView === 'active' && activeTab === 'my-projects'
        ? filterList(activeOwned, true)
        : activeOwned
    const filteredSharedProjects =
      collectionView === 'active' && activeTab === 'shared'
        ? filterList(activeShared, true)
        : activeShared
    const filteredArchivedProjects =
      collectionView === 'archive' ? filterList(archived, false) : archived
    const filteredTrashedProjects =
      collectionView === 'trash' ? filterList(trashed, false) : trashed

    const visiblePoolForTags =
      collectionView === 'archive'
        ? archived
        : collectionView === 'trash'
          ? trashed
          : activeAll
    const allTags = Array.from(new Set(visiblePoolForTags.flatMap((p) => p.tags || []))).sort()

    return {
      activeAllCount: activeAll.length,
      archivedProjects: archived,
      trashedProjects: trashed,
      featuredProject,
      filteredMyProjects,
      filteredSharedProjects,
      filteredArchivedProjects,
      filteredTrashedProjects,
      allTags,
    }
  }, [projects, collectionView, activeTab, searchQuery, sortBy, activeTag])

  const shouldShowStarterTemplates =
    projects !== undefined &&
    collectionView === 'active' &&
    !isFiltered &&
    dashboardLists.activeAllCount <= 2

  const starterTemplatesQuery = useQuery(
    api.templates.list,
    shouldShowStarterTemplates ? { limit: 4 } : 'skip'
  )
  const starterTemplates = (starterTemplatesQuery ?? []) as CanvasTemplate[]

  if (projects === undefined) {
    return (
      <GhostScrollArea
        orientation="vertical"
        className="h-full w-full"
        viewportClassName="flex flex-col px-5 py-6 sm:px-8 sm:py-7"
      >
        <div className="flex flex-1 min-h-full flex-col space-y-6">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-7 w-40 rounded-lg" />
            <Skeleton className="h-10 w-48 rounded-2xl" />
          </div>
          {collectionView === 'active' && (
            <div className="grid grid-cols-1 md:grid-cols-[minmax(240px,340px)_1fr] overflow-hidden rounded-2xl border border-white/[0.06] bg-bg-surface">
              <Skeleton className="aspect-[16/9] md:aspect-auto md:min-h-[168px] w-full rounded-none" />
              <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <Skeleton className="h-3 w-36 rounded-md" />
                  <Skeleton className="h-5 w-1/2 rounded-md" />
                  <Skeleton className="h-3 w-28 rounded-md" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-28 rounded-xl" />
                  <Skeleton className="h-8 w-20 rounded-xl" />
                </div>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-white/[0.06] bg-bg-surface"
              >
                <Skeleton className="aspect-[16/10] w-full rounded-none" />
                <div className="px-3.5 py-3 space-y-2">
                  <Skeleton className="h-4 w-2/3 rounded-md" />
                  <Skeleton className="h-3 w-1/3 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </GhostScrollArea>
    )
  }

  const {
    archivedProjects,
    trashedProjects,
    featuredProject,
    filteredMyProjects,
    filteredSharedProjects,
    filteredArchivedProjects,
    filteredTrashedProjects,
    allTags,
  } = dashboardLists

  const isSearchActive = Boolean(searchQuery.trim())
  const isOrgMode = Boolean(projects?.activeOrgId)

  const currentList =
    collectionView === 'archive'
      ? filteredArchivedProjects
      : collectionView === 'trash'
        ? filteredTrashedProjects
        : activeTab === 'my-projects'
          ? filteredMyProjects
          : filteredSharedProjects

  const canManageCurrentView =
    collectionView === 'archive' || collectionView === 'trash' || activeTab === 'my-projects'

  const clearFilters = () => {
    setSearchQuery('')
    setActiveTag(null)
  }

  const toggleTagFilter = (tag: string) => {
    setActiveTag((prev) =>
      prev && prev.toLowerCase() === tag.toLowerCase() ? null : tag
    )
  }

  return (
    <>
      <GhostScrollArea
        orientation="vertical"
        className="h-full w-full"
        viewportClassName="flex flex-col px-5 py-6 sm:px-8 sm:py-7"
      >
        <div className="flex flex-1 min-h-full flex-col space-y-6">
          {/* Workspace Header & Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h1 className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-text-primary">
                {collectionView === 'archive'
                  ? 'Archive'
                  : collectionView === 'trash'
                    ? 'Trash'
                    : isOrgMode
                      ? 'Team workspace'
                      : 'My workspace'}
              </h1>
              {collectionView !== 'active' && (
                <p className="text-xs text-text-muted mt-0.5 tabular-nums">
                  {collectionView === 'archive'
                    ? `${archivedProjects.length} archived project${archivedProjects.length === 1 ? '' : 's'}`
                    : `${trashedProjects.length} item${trashedProjects.length === 1 ? '' : 's'} in Trash`}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentList.length > 0 && (
                <>
                  <div className="flex items-center gap-1 rounded-xl bg-bg-surface p-1">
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
                      title={
                        isSearchActive ? 'Sorted by relevance while searching' : 'Change project order'
                      }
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
                        <Select.Popup className="min-w-[168px] rounded-2xl bg-bg-elevated/95 backdrop-blur-2xl p-1.5 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.88)] outline-none transition-[opacity,transform] duration-150 data-[starting-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[ending-style]:opacity-0 data-[ending-style]:-translate-y-1">
                          <Select.List className="flex flex-col gap-0.5">
                            {SORT_ITEMS.map((item) => (
                              <Select.Item
                                key={item.value}
                                value={item.value}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-text-secondary cursor-pointer select-none outline-none transition-colors data-[highlighted]:bg-white/[0.08] data-[highlighted]:text-text-primary data-[selected]:text-text-primary data-[selected]:font-medium"
                              >
                                <Select.ItemText>{item.label}</Select.ItemText>
                                <Select.ItemIndicator>
                                  <Check className="h-3.5 w-3.5 text-text-primary" />
                                </Select.ItemIndicator>
                              </Select.Item>
                            ))}
                          </Select.List>
                        </Select.Popup>
                      </Select.Positioner>
                    </Select.Portal>
                  </Select.Root>
                </>
              )}

              {collectionView === 'active' ? (
                <div
                  role="tablist"
                  aria-label="Project collections"
                  className="inline-flex items-center gap-1 rounded-2xl bg-bg-surface p-1"
                >
                  <EditorButton
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'my-projects'}
                    tone={activeTab === 'my-projects' ? 'surface' : 'ghost3d'}
                    size="sm"
                    onClick={() => setActiveTab('my-projects')}
                    className="px-3 text-xs"
                  >
                    <Folder
                      className={cn(
                        'h-3.5 w-3.5',
                        activeTab === 'my-projects' ? 'text-text-primary' : 'text-text-muted'
                      )}
                    />
                    <span>{isOrgMode ? 'Team' : 'Mine'}</span>
                    <span className="ml-0.5 text-[11px] text-text-muted tabular-nums">
                      {filteredMyProjects.length}
                    </span>
                  </EditorButton>
                  <EditorButton
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'shared'}
                    tone={activeTab === 'shared' ? 'surface' : 'ghost3d'}
                    size="sm"
                    onClick={() => setActiveTab('shared')}
                    className="px-3 text-xs"
                  >
                    <Users
                      className={cn(
                        'h-3.5 w-3.5',
                        activeTab === 'shared' ? 'text-text-primary' : 'text-text-muted'
                      )}
                    />
                    <span>Shared</span>
                    <span className="ml-0.5 text-[11px] text-text-muted tabular-nums">
                      {filteredSharedProjects.length}
                    </span>
                  </EditorButton>
                </div>
              ) : (
                <EditorButton
                  tone="surface"
                  size="sm"
                  onClick={() => onChangeCollectionView('active')}
                  className="px-3 text-xs"
                >
                  <Folder className="h-3.5 w-3.5 text-text-secondary" />
                  <span>Back to projects</span>
                </EditorButton>
              )}
            </div>
          </div>

          {/* Continue Where You Left Off Hero (Active view only) */}
          {collectionView === 'active' && featuredProject && !isFiltered && (
            <ContinueHero
              project={featuredProject}
              activeTag={activeTag}
              onSelectTag={toggleTagFilter}
              onOpen={handleProjectClick}
              onShare={(p) => actions.openShareDialog(p)}
              onViewDetails={(p) => actions.openDetailsDialog(p)}
            />
          )}

          {/* Tag Filters */}
          {allTags.length > 0 && collectionView !== 'trash' && (
            <div aria-label="Filter by tag" className="flex items-center min-w-0">
              <GhostScrollArea
                orientation="horizontal"
                hideScrollbar
                edgeFade
                className="flex-1 min-w-0"
              >
                <div className="flex items-center gap-1.5 w-max py-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveTag(null)}
                    className={cn(
                      'inline-flex h-7 items-center rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer',
                      activeTag === null
                        ? 'bg-white/[0.10] text-text-primary'
                        : 'text-text-muted hover:bg-white/[0.05] hover:text-text-primary'
                    )}
                  >
                    All
                  </button>
                  {allTags.map((tag) => {
                    const selected = activeTag?.toLowerCase() === tag.toLowerCase()
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTagFilter(tag)}
                        className={cn(
                          'inline-flex h-7 items-center rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer',
                          selected
                            ? 'bg-white/[0.10] text-text-primary'
                            : 'text-text-muted hover:bg-white/[0.05] hover:text-text-primary'
                        )}
                      >
                        #{tag}
                      </button>
                    )
                  })}
                </div>
              </GhostScrollArea>
            </div>
          )}

          {/* Bulk Action Bar */}
          {selectedProjects.length > 0 && (
            <div className="p-3.5 bg-bg-elevated rounded-2xl flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-medium text-text-primary">
                {selectedProjects.length} selected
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
                {collectionView === 'trash' ? (
                  <>
                    <EditorButton
                      tone="primarySoft"
                      size="sm"
                      onClick={() => {
                        void actions.handleBulkRestoreFromTrash(selectedProjects)
                        setSelectedProjects([])
                      }}
                      className="text-xs"
                    >
                      Restore
                    </EditorButton>
                    <EditorButton
                      tone="destructive"
                      size="sm"
                      onClick={() => {
                        void actions.handleBulkDelete(selectedProjects)
                        setSelectedProjects([])
                      }}
                      className="text-xs"
                    >
                      Delete forever
                    </EditorButton>
                  </>
                ) : collectionView === 'archive' ? (
                  <>
                    <EditorButton
                      tone="primarySoft"
                      size="sm"
                      onClick={() => {
                        void actions.handleBulkUpdateStatus(selectedProjects, 'DRAFT')
                        setSelectedProjects([])
                      }}
                      className="text-xs"
                    >
                      Restore
                    </EditorButton>
                    <EditorButton
                      tone="destructive"
                      size="sm"
                      onClick={() => {
                        void actions.handleBulkMoveToTrash(selectedProjects)
                        setSelectedProjects([])
                      }}
                      className="text-xs"
                    >
                      Move to Trash
                    </EditorButton>
                  </>
                ) : (
                  <>
                    <EditorButton
                      tone="aiSoft"
                      size="sm"
                      onClick={() => {
                        void actions.handleBulkUpdateStatus(selectedProjects, 'ARCHIVED')
                        setSelectedProjects([])
                      }}
                      className="text-xs"
                    >
                      Archive
                    </EditorButton>
                    <EditorButton
                      tone="destructive"
                      size="sm"
                      onClick={() => {
                        void actions.handleBulkMoveToTrash(selectedProjects)
                        setSelectedProjects([])
                      }}
                      className="text-xs"
                    >
                      Move to Trash
                    </EditorButton>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Main Projects Content */}
          <section className="flex-1 flex flex-col min-h-0">
            {currentList.length > 0 ? (
              viewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {currentList.map((project) => (
                    <ProjectCard
                      key={project._id}
                      project={project}
                      collectionView={collectionView}
                      isManageable={canManageCurrentView && (project.canManage ?? true)}
                      activeTag={activeTag}
                      onSelectTag={toggleTagFilter}
                      onTogglePin={(id) => actions.handleTogglePin(id)}
                      onShare={(p) => actions.openShareDialog(p)}
                      onEditTags={(p) => actions.openTagsDialog(p)}
                      onViewDetails={(p) => actions.openDetailsDialog(p)}
                      onDuplicate={(p) => actions.handleDuplicateProject(p)}
                      onUpdateStatus={(id, status) => actions.handleUpdateStatus(id, status)}
                      onRestoreTrash={(id) => actions.handleRestoreFromTrash(id)}
                      onRename={(p) => actions.openRenameDialog(p)}
                      onDelete={(p) => actions.openDeleteDialog(p)}
                      onClick={handleProjectClick}
                    />
                  ))}
                </div>
              ) : (
                <ProjectListView
                  projects={currentList}
                  collectionView={collectionView}
                  selectedProjects={selectedProjects}
                  setSelectedProjects={setSelectedProjects}
                  canManageRows={canManageCurrentView}
                  onOpen={handleProjectClick}
                  onTogglePin={(id) => actions.handleTogglePin(id)}
                  onShare={(p) => actions.openShareDialog(p)}
                  onEditTags={(p) => actions.openTagsDialog(p)}
                  onViewDetails={(p) => actions.openDetailsDialog(p)}
                  onDuplicate={(p) => actions.handleDuplicateProject(p)}
                  onUpdateStatus={(id, status) => actions.handleUpdateStatus(id, status)}
                  onRestoreTrash={(id) => actions.handleRestoreFromTrash(id)}
                  onRename={(p) => actions.openRenameDialog(p)}
                  onDelete={(p) => actions.openDeleteDialog(p)}
                />
              )
            ) : (
              <div className="flex-1 min-h-[320px] flex flex-col items-center justify-center text-center px-6 py-16">
                <EmptyStateIllustration
                  type={
                    isFiltered
                      ? 'search'
                      : collectionView === 'active' && activeTab === 'shared'
                        ? 'shared'
                        : 'projects'
                  }
                  className="mb-6"
                />

                {isFiltered ? (
                  <>
                    <p className="text-sm font-semibold text-text-primary">No matching projects</p>
                    <EditorButton tone="socket" size="sm" onClick={clearFilters} className="mt-4">
                      Clear filters
                    </EditorButton>
                  </>
                ) : collectionView === 'archive' ? (
                  <p className="text-sm font-semibold text-text-primary">Archive is empty</p>
                ) : collectionView === 'trash' ? (
                  <p className="text-sm font-semibold text-text-primary">Trash is empty</p>
                ) : activeTab === 'shared' ? (
                  <p className="text-sm font-semibold text-text-primary">No shared projects</p>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-text-primary">No projects yet</p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <EditorButton tone="primary" size="md" onClick={onNewProject}>
                        <span>New project</span>
                      </EditorButton>
                      {onBrowseTemplates && (
                        <EditorButton tone="surface" size="md" onClick={onBrowseTemplates}>
                          <span>Browse templates</span>
                        </EditorButton>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {shouldShowStarterTemplates && starterTemplates.length > 0 && (
            <StarterTemplatesRow
              templates={starterTemplates}
              onSelectTemplate={(tpl) => {
                if (onSelectTemplate) {
                  onSelectTemplate(tpl)
                } else {
                  actions.openCreateDialog(tpl.slug)
                }
              }}
              onBrowseTemplates={onBrowseTemplates}
            />
          )}

          {collectionView === 'archive' && (
            <p className="mt-auto pt-6 pb-1 text-center text-[11px] text-text-faint/80">
              Archived projects stay hidden until restored.
            </p>
          )}

          {collectionView === 'trash' && (
            <p className="mt-auto pt-6 pb-1 text-center text-[11px] text-text-faint/80">
              Deleted items are permanently removed after {DEFAULT_TRASH_RETENTION_DAYS} days.
            </p>
          )}
        </div>
      </GhostScrollArea>
    </>
  )
}
