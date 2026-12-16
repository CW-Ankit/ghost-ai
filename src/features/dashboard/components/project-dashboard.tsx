'use client'

import React, { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Select } from '@base-ui/react/select'
import {
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Folder,
  Grid3X3,
  List,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  Share2,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
} from 'lucide-react'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { TRASH_RETENTION_TIERS } from '@/convex/lib/specTemplates'
import { EmptyStateIllustration } from '@/components/layouts/empty-state-illustration'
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
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider border',
        status === 'DRAFT' && 'bg-bg-elevated/90 border-border-default text-text-secondary',
        status === 'REVIEW' && 'bg-accent-primary-dim border-accent-primary/35 text-accent-primary',
        status === 'ARCHIVED' && 'bg-bg-subtle/90 border-border-subtle text-text-muted'
      )}
    >
      {status === 'REVIEW' ? 'In Review' : status === 'ARCHIVED' ? 'Archived' : 'Draft'}
    </span>
  )
}

interface ProjectMenuContentProps {
  project: ProjectWithMeta
  collectionView: WorkspaceCollectionView
  isManageable: boolean
  onOpen: (roomId: string) => void
  onTogglePin: (id: string) => void
  onShare: (project: ProjectWithMeta) => void
  onEditTags: (project: ProjectWithMeta) => void
  onDuplicate: (project: ProjectWithMeta) => void
  onRename: (project: ProjectWithMeta) => void
  onUpdateStatus: (id: string, status: ProjectStatus) => void
  onRestoreTrash: (id: string) => void
  onDelete: (project: ProjectWithMeta) => void
  onClose: () => void
}

function ProjectMenuContent({
  project,
  collectionView,
  isManageable,
  onOpen,
  onTogglePin,
  onShare,
  onEditTags,
  onDuplicate,
  onRename,
  onUpdateStatus,
  onRestoreTrash,
  onDelete,
  onClose,
}: ProjectMenuContentProps) {
  const itemClass =
    'w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer'

  if (collectionView === 'trash') {
    return (
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRestoreTrash(project._id)
            onClose()
          }}
          className={itemClass}
        >
          <RotateCcw className="h-3.5 w-3.5 text-accent-primary shrink-0" />
          <span>Restore project</span>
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
          <span>Delete forever</span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-0.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onOpen(project.roomId)
          onClose()
        }}
        className={itemClass}
      >
        <ExternalLink className="h-3.5 w-3.5 text-text-muted shrink-0" />
        <span>Open canvas</span>
      </button>

      {collectionView === 'active' && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onTogglePin(project._id)
            onClose()
          }}
          className={itemClass}
        >
          {project.isPinned ? (
            <PinOff className="h-3.5 w-3.5 text-text-muted shrink-0" />
          ) : (
            <Pin className="h-3.5 w-3.5 text-accent-primary shrink-0" />
          )}
          <span>{project.isPinned ? 'Unpin' : 'Pin to top'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onShare(project)
          onClose()
        }}
        className={itemClass}
      >
        <Share2 className="h-3.5 w-3.5 text-accent-primary shrink-0" />
        <span>Share &amp; invite</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDuplicate(project)
          onClose()
        }}
        className={itemClass}
      >
        <Copy className="h-3.5 w-3.5 text-text-muted shrink-0" />
        <span>Duplicate</span>
      </button>

      {isManageable && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onEditTags(project)
              onClose()
            }}
            className={itemClass}
          >
            <Tag className="h-3.5 w-3.5 text-text-muted shrink-0" />
            <span>Edit tags</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onRename(project)
              onClose()
            }}
            className={itemClass}
          >
            <Pencil className="h-3.5 w-3.5 text-text-muted shrink-0" />
            <span>Rename</span>
          </button>

          {collectionView === 'active' ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onUpdateStatus(project._id, project.status === 'REVIEW' ? 'DRAFT' : 'REVIEW')
                  onClose()
                }}
                className={itemClass}
              >
                <Check className="h-3.5 w-3.5 text-text-muted shrink-0" />
                <span>{project.status === 'REVIEW' ? 'Move to Draft' : 'Mark In Review'}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onUpdateStatus(project._id, 'ARCHIVED')
                  onClose()
                }}
                className={itemClass}
              >
                <Archive className="h-3.5 w-3.5 text-text-muted shrink-0" />
                <span>Archive</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onUpdateStatus(project._id, 'DRAFT')
                onClose()
              }}
              className={itemClass}
            >
              <ArchiveRestore className="h-3.5 w-3.5 text-accent-primary shrink-0" />
              <span>Restore to Active</span>
            </button>
          )}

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
            <span>Move to Trash</span>
          </button>
        </>
      )}
    </div>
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
        'relative flex flex-col rounded-2xl p-3.5 transition-colors duration-150 outline-none',
        'bg-bg-surface border border-border-default',
        !isTrash &&
          'cursor-pointer hover:border-accent-primary/45 hover:bg-bg-elevated focus-visible:ring-2 focus-visible:ring-accent-primary/60'
      )}
    >
      {/* Visual Preview Banner */}
      <div className="relative h-32 w-full mb-3">
        <CanvasPreview snapshot={project.canvasSnapshot} />

        {/* Top-left Status & Live Presence */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
          {isTrash ? (
            <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium border bg-state-error/10 border-state-error/30 text-state-error">
              {formatTrashCountdown(project.trashExpiresAt)}
            </span>
          ) : (
            <StatusBadge status={project.status} />
          )}
          {!isTrash && (project.activeUsers ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-bg-base/90 border border-border-default px-1.5 py-0.5 text-[10px] font-medium text-state-success">
              <span className="h-1.5 w-1.5 rounded-sm bg-state-success animate-pulse" />
              {project.activeUsers} live
            </span>
          )}
        </div>

        {/* Top-right Always-Visible Actions */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          {collectionView === 'active' && (
            <EditorButton
              tone={project.isPinned ? 'primarySoft' : 'socket'}
              size="icon-sm"
              aria-label={project.isPinned ? `Unpin ${project.name}` : `Pin ${project.name}`}
              title={project.isPinned ? 'Unpin' : 'Pin to top'}
              className="h-7 w-7"
              onClick={(e) => {
                e.stopPropagation()
                onTogglePin(project._id)
              }}
            >
              {project.isPinned ? (
                <Pin className="h-3.5 w-3.5 text-accent-primary" />
              ) : (
                <Pin className="h-3.5 w-3.5 text-text-muted" />
              )}
            </EditorButton>
          )}

          <EditorButton
            ref={menuTriggerRef}
            tone="socket"
            size="icon-sm"
            aria-label={`Project options for ${project.name}`}
            aria-expanded={showMenu}
            className="h-7 w-7"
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

      {/* Title + Room Slug */}
      <div className="space-y-1 min-w-0">
        <h3 className="text-sm font-semibold text-text-primary truncate">{project.name}</h3>
        <p className="text-[11px] text-text-faint font-mono truncate">ghost.ai/{project.roomId}</p>
      </div>

      {/* Tags Row */}
      {collectionView !== 'trash' && (tags.length > 0 || isManageable) && (
        <div
          className="mt-2.5 flex flex-wrap items-center gap-1.5 min-h-[22px]"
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
                  'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium border transition-colors cursor-pointer',
                  selected
                    ? 'bg-accent-primary-dim border-accent-primary/45 text-accent-primary'
                    : 'bg-bg-elevated border-border-default text-text-secondary hover:border-border-subtle hover:text-text-primary'
                )}
              >
                #{tag}
              </button>
            )
          })}
          {tags.length > 3 && (
            <span className="text-[10px] text-text-muted font-mono">+{tags.length - 3}</span>
          )}
          {isManageable && (
            <button
              type="button"
              onClick={() => onEditTags(project)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-text-muted hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer"
              title="Edit tags"
            >
              <Tag className="h-2.5 w-2.5" />
              {tags.length === 0 && <span>Add tag</span>}
            </button>
          )}
        </div>
      )}

      {/* Footer Meta or Trash Quick Actions */}
      {isTrash ? (
        <div className="mt-3 pt-2.5 border-t border-border-default flex items-center justify-between gap-2">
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
      ) : (
        <div className="mt-3 pt-2.5 border-t border-border-default flex items-center justify-between text-[11px] text-text-muted">
          <span>
            {project.nodeCount
              ? `${project.nodeCount} node${project.nodeCount === 1 ? '' : 's'}${
                  project.edgeCount ? ` · ${project.edgeCount} edge${project.edgeCount === 1 ? '' : 's'}` : ''
                }`
              : 'Blank board'}
          </span>
          <span className="text-text-faint">{formatRelativeTime(project.updatedAt)}</span>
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
  activeTag: string | null
  onSelectTag: (tag: string) => void
  onOpen: (roomId: string) => void
  onTogglePin: (id: string) => void
  onShare: (project: ProjectWithMeta) => void
  onEditTags: (project: ProjectWithMeta) => void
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
  activeTag,
  onSelectTag,
  onOpen,
  onTogglePin,
  onShare,
  onEditTags,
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
    <div className="rounded-2xl bg-bg-surface border border-border-default overflow-hidden">
      <div className="grid grid-cols-12 items-center gap-2 px-4 sm:px-5 py-2.5 bg-bg-elevated/80 border-b border-border-default text-[10px] font-semibold text-text-muted uppercase tracking-[0.12em]">
        <div className="col-span-1 flex items-center">
          {allManageableIds.length > 0 && (
            <Checkbox
              checked={allSelected}
              aria-label="Select all projects"
              onCheckedChange={(checked) => {
                setSelectedProjects(checked ? allManageableIds : [])
              }}
            />
          )}
        </div>
        <div className="col-span-6 sm:col-span-4">Blueprint</div>
        <div className="hidden md:block md:col-span-2">{isTrash ? 'Expires' : 'Tags'}</div>
        <div className="hidden sm:block sm:col-span-2">Status</div>
        <div className="hidden lg:block lg:col-span-1">Graph</div>
        <div className="col-span-3 sm:col-span-3 md:col-span-2 lg:col-span-1 text-right">Edited</div>
        <div className="col-span-2 sm:col-span-2 md:col-span-1 text-right">Actions</div>
      </div>

      <div>
        {projects.map((project) => {
          const isRowManageable = canManageRows && (project.canManage ?? true)
          const checked = selectedProjects.includes(project._id)
          const tags = project.tags ?? []

          return (
            <div
              key={project._id}
              onClick={() => {
                if (!isTrash) onOpen(project.roomId)
              }}
              className={cn(
                'grid grid-cols-12 items-center gap-2 px-4 sm:px-5 py-3 border-b border-border-default/70 last:border-b-0 transition-colors',
                !isTrash && 'hover:bg-bg-elevated/70 cursor-pointer'
              )}
            >
              <div className="col-span-1 flex items-center" onClick={(e) => e.stopPropagation()}>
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
                ) : null}
              </div>

              <div className="col-span-6 sm:col-span-4 flex items-center gap-3 min-w-0 pr-2">
                <div className="h-9 w-9 shrink-0 rounded-lg overflow-hidden">
                  <CanvasPreview snapshot={project.canvasSnapshot} compact />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-medium text-text-primary truncate">
                      {project.name}
                    </span>
                    {(project.activeUsers ?? 0) > 0 && !isTrash && (
                      <span
                        className="h-1.5 w-1.5 rounded-sm bg-state-success shrink-0"
                        title={`${project.activeUsers} live`}
                      />
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-text-faint truncate">
                    ghost.ai/{project.roomId}
                  </div>
                </div>
              </div>

              <div
                className="hidden md:flex md:col-span-2 items-center gap-1 flex-wrap"
                onClick={(e) => e.stopPropagation()}
              >
                {isTrash ? (
                  <span className="text-xs text-state-error font-medium">
                    {formatTrashCountdown(project.trashExpiresAt)}
                  </span>
                ) : tags.length > 0 ? (
                  <>
                    {tags.slice(0, 2).map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => onSelectTag(tag)}
                        className={cn(
                          'rounded-md px-1.5 py-0.5 text-[10px] border cursor-pointer transition-colors',
                          activeTag?.toLowerCase() === tag.toLowerCase()
                            ? 'bg-accent-primary-dim border-accent-primary/45 text-accent-primary'
                            : 'bg-bg-elevated border-border-default text-text-secondary hover:text-text-primary'
                        )}
                      >
                        #{tag}
                      </button>
                    ))}
                    {tags.length > 2 && (
                      <span className="text-[10px] text-text-muted">+{tags.length - 2}</span>
                    )}
                  </>
                ) : isRowManageable ? (
                  <button
                    type="button"
                    onClick={() => onEditTags(project)}
                    className="text-[11px] text-text-faint hover:text-text-secondary cursor-pointer"
                  >
                    + Add tag
                  </button>
                ) : (
                  <span className="text-xs text-text-faint">—</span>
                )}
              </div>

              <div className="hidden sm:block sm:col-span-2">
                {isTrash ? (
                  <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider border bg-state-error/10 border-state-error/25 text-state-error">
                    Trashed
                  </span>
                ) : (
                  <StatusBadge status={project.status} />
                )}
              </div>

              <div className="hidden lg:block lg:col-span-1 text-xs text-text-muted">
                {project.nodeCount ? `${project.nodeCount}n` : '—'}
              </div>

              <div className="col-span-3 sm:col-span-3 md:col-span-2 lg:col-span-1 text-right text-xs text-text-muted">
                {formatRelativeTime(project.updatedAt)}
              </div>

              <div
                className="col-span-2 sm:col-span-2 md:col-span-1 flex items-center justify-end gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                {collectionView === 'active' && (
                  <EditorButton
                    tone={project.isPinned ? 'primarySoft' : 'ghost3d'}
                    size="icon-sm"
                    aria-label={project.isPinned ? `Unpin ${project.name}` : `Pin ${project.name}`}
                    title={project.isPinned ? 'Unpin' : 'Pin to top'}
                    className="h-7 w-7"
                    onClick={() => onTogglePin(project._id)}
                  >
                    <Pin
                      className={cn(
                        'h-3.5 w-3.5',
                        project.isPinned ? 'text-accent-primary' : 'text-text-muted'
                      )}
                    />
                  </EditorButton>
                )}

                {isTrash && (
                  <EditorButton
                    tone="ghost3d"
                    size="icon-sm"
                    aria-label={`Restore ${project.name}`}
                    title="Restore"
                    className="h-7 w-7 text-accent-primary"
                    onClick={() => onRestoreTrash(project._id)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </EditorButton>
                )}

                <EditorButton
                  tone="ghost3d"
                  size="icon-sm"
                  aria-label={`Project options for ${project.name}`}
                  className="h-7 w-7 text-text-muted hover:text-text-primary"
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

export function ProjectDashboard({
  onNewProject,
  onBrowseTemplates,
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
  const [retentionDialogOpen, setRetentionDialogOpen] = useState(false)

  const filterKey = `${collectionView}|${activeTab}|${searchQuery}`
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
            <div className="h-6 w-44 rounded-lg bg-bg-elevated animate-pulse" />
            <div className="h-3.5 w-32 rounded-md bg-bg-surface animate-pulse" />
          </div>
          <div className="h-9 w-48 rounded-xl bg-bg-elevated animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-bg-surface border border-border-default p-3.5 space-y-3"
            >
              <div className="h-32 w-full rounded-xl bg-bg-elevated animate-pulse" />
              <div className="h-4 w-2/3 rounded-md bg-bg-elevated animate-pulse" />
              <div className="h-3 w-1/2 rounded-md bg-bg-subtle animate-pulse" />
            </div>
          ))}
        </div>
      </GhostScrollArea>
    )
  }

  const allOwned = (projects?.owned ?? []) as ProjectWithMeta[]
  const allShared = (projects?.shared ?? []) as ProjectWithMeta[]
  const trashedProjects = (projects?.trashed ?? []) as ProjectWithMeta[]

  const activeOwned = allOwned.filter((p) => p.status !== 'ARCHIVED')
  const activeShared = allShared.filter((p) => p.status !== 'ARCHIVED')
  const archivedProjects = [...allOwned, ...allShared].filter(
    (p) => p.status === 'ARCHIVED' && (p.canManage ?? true)
  )

  const filterList = (list: ProjectWithMeta[], pinFirst: boolean) =>
    selectProjectCollection(list as Array<ProjectWithMeta & SearchableProject>, {
      searchQuery,
      sortBy,
      activeTag,
      pinFirst,
    }) as ProjectWithMeta[]

  const activeAll = [...activeOwned, ...activeShared]
  const recentProjects = [...filterList(activeAll, false)]
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 4)

  const filteredMyProjects = filterList(activeOwned, true)
  const filteredSharedProjects = filterList(activeShared, true)
  const filteredArchivedProjects = filterList(archivedProjects, false)
  const filteredTrashedProjects = filterList(trashedProjects, false)

  const visiblePoolForTags =
    collectionView === 'archive'
      ? archivedProjects
      : collectionView === 'trash'
        ? trashedProjects
        : activeAll
  const allTags = Array.from(new Set(visiblePoolForTags.flatMap((p) => p.tags || []))).sort()

  const isFiltered = Boolean(searchQuery.trim() || activeTag)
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
        viewportClassName="px-5 py-6 sm:px-8 sm:py-7"
      >
        <div className="flex flex-col space-y-6">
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
              <p className="text-xs text-text-muted mt-0.5">
                {collectionView === 'archive'
                  ? `${archivedProjects.length} archived blueprint${archivedProjects.length === 1 ? '' : 's'}`
                  : collectionView === 'trash'
                    ? `${trashedProjects.length} item${trashedProjects.length === 1 ? '' : 's'} in Trash · 7-day retention`
                    : `${activeOwned.length} ${isOrgMode ? 'team' : 'owned'} blueprint${activeOwned.length === 1 ? '' : 's'}${
                        activeShared.length > 0 ? ` · ${activeShared.length} shared` : ''
                      }`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {collectionView === 'active' ? (
                <div
                  role="tablist"
                  aria-label="Project collections"
                  className="inline-flex items-center gap-1 rounded-2xl bg-bg-surface border border-border-default p-1"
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
                        activeTab === 'my-projects' ? 'text-accent-primary' : 'text-text-muted'
                      )}
                    />
                    <span>{isOrgMode ? 'Team' : 'Mine'}</span>
                    <span className="ml-0.5 text-[11px] text-text-muted">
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
                        activeTab === 'shared' ? 'text-accent-primary' : 'text-text-muted'
                      )}
                    />
                    <span>Shared</span>
                    <span className="ml-0.5 text-[11px] text-text-muted">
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
                  <Folder className="h-3.5 w-3.5 text-accent-primary" />
                  <span>Back to Projects</span>
                </EditorButton>
              )}

              <div className="flex items-center gap-1 rounded-xl bg-bg-surface border border-border-default p-1">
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
                    <Select.Popup className="min-w-[168px] rounded-2xl bg-bg-elevated/95 backdrop-blur-2xl border border-border-default p-1.5 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.88)] outline-none transition-[opacity,transform] duration-150 data-[starting-style]:opacity-0 data-[starting-style]:-translate-y-1 data-[ending-style]:opacity-0 data-[ending-style]:-translate-y-1">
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

          {/* Trash 7-Day Retention Policy Banner */}
          {collectionView === 'trash' && (
            <div className="rounded-2xl bg-bg-surface border border-border-default p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-bg-elevated border border-border-default text-accent-primary shrink-0">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-text-primary">
                    Starter Plan · 7-day Trash retention
                  </p>
                  <p className="text-xs text-text-muted mt-0.5">
                    Trashed canvases are automatically deleted after 7 days. Upgrade to Pro (30
                    days) or Team (90 days) to extend recovery windows.
                  </p>
                </div>
              </div>
              <EditorButton
                tone="primarySoft"
                size="sm"
                onClick={() => setRetentionDialogOpen(true)}
                className="shrink-0 text-xs"
              >
                Extend retention
              </EditorButton>
            </div>
          )}

          {/* Recent Quick-Jump Strip (Active view only) */}
          {collectionView === 'active' && recentProjects.length > 0 && !isFiltered && (
            <section className="space-y-2.5">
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
                    className="p-3 rounded-2xl bg-bg-surface border border-border-default hover:border-accent-primary/45 hover:bg-bg-elevated flex items-center gap-3 transition-colors"
                  >
                    <div className="h-11 w-11 shrink-0 rounded-xl overflow-hidden">
                      <CanvasPreview snapshot={project.canvasSnapshot} compact />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs sm:text-sm font-medium text-text-primary truncate">
                          {project.name}
                        </p>
                        {project.isPinned && (
                          <Pin className="h-3 w-3 text-accent-primary shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-text-muted truncate mt-0.5">
                        Edited {formatRelativeTime(project.updatedAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Tag Filters */}
          {allTags.length > 0 && collectionView !== 'trash' && (
            <GhostScrollArea orientation="horizontal" className="w-full" viewportClassName="pb-1">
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
                    tone={
                      activeTag?.toLowerCase() === tag.toLowerCase() ? 'primarySoft' : 'socket'
                    }
                    size="xs"
                    onClick={() => toggleTagFilter(tag)}
                  >
                    #{tag}
                  </EditorButton>
                ))}
              </div>
            </GhostScrollArea>
          )}

          {/* Bulk Action Bar */}
          {selectedProjects.length > 0 && (
            <div className="p-3.5 bg-bg-elevated border border-accent-primary/30 rounded-2xl flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs sm:text-sm font-medium text-accent-primary">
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
          <section className="flex-1 min-h-0">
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
                  activeTag={activeTag}
                  onSelectTag={toggleTagFilter}
                  onOpen={handleProjectClick}
                  onTogglePin={(id) => actions.handleTogglePin(id)}
                  onShare={(p) => actions.openShareDialog(p)}
                  onEditTags={(p) => actions.openTagsDialog(p)}
                  onDuplicate={(p) => actions.handleDuplicateProject(p)}
                  onUpdateStatus={(id, status) => actions.handleUpdateStatus(id, status)}
                  onRestoreTrash={(id) => actions.handleRestoreFromTrash(id)}
                  onRename={(p) => actions.openRenameDialog(p)}
                  onDelete={(p) => actions.openDeleteDialog(p)}
                />
              )
            ) : (
              <div className="min-h-[320px] flex flex-col items-center justify-center text-center px-6 py-16">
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
                    <p className="text-sm font-semibold text-text-primary">No projects found.</p>
                    <p className="text-xs text-text-muted mt-1.5 max-w-sm">
                      Try another keyword, tag, or clear active filters.
                    </p>
                    <EditorButton tone="socket" size="sm" onClick={clearFilters} className="mt-5">
                      Clear filters
                    </EditorButton>
                  </>
                ) : collectionView === 'archive' ? (
                  <>
                    <p className="text-sm font-semibold text-text-primary">Archive is empty</p>
                    <p className="text-xs text-text-muted mt-1.5 max-w-sm">
                      Archived canvases are moved out of your active workspace and stored here.
                    </p>
                  </>
                ) : collectionView === 'trash' ? (
                  <>
                    <p className="text-sm font-semibold text-text-primary">Trash is empty</p>
                    <p className="text-xs text-text-muted mt-1.5 max-w-sm">
                      Deleted canvases stay in Trash for 7 days so you can recover them anytime.
                    </p>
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

      {/* Trash Retention Upgrade Packs Dialog */}
      <Dialog open={retentionDialogOpen} onOpenChange={setRetentionDialogOpen}>
        <DialogContent showCloseButton className="sm:max-w-[540px]">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-base font-semibold font-heading">
              Extend Trash retention
            </DialogTitle>
            <DialogDescription className="text-xs text-text-muted">
              Keep deleted canvases recoverable longer by upgrading your workspace pack.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 py-1">
            {TRASH_RETENTION_TIERS.map((tier) => {
              const isCurrent = tier.id === 'starter'
              return (
                <div
                  key={tier.id}
                  className={cn(
                    'rounded-2xl border p-3.5 flex items-start justify-between gap-3',
                    isCurrent
                      ? 'bg-bg-elevated border-accent-primary/40'
                      : 'bg-bg-surface border-border-default'
                  )}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-text-primary">{tier.name}</span>
                      <span className="rounded-md bg-bg-subtle px-2 py-0.5 text-[10px] font-mono text-accent-primary">
                        {tier.retentionDays} days
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">{tier.summary}</p>
                  </div>
                  <span className="text-xs font-semibold text-text-primary shrink-0">
                    {tier.priceLabel}
                  </span>
                </div>
              )
            })}
          </div>

          <DialogFooter>
            <EditorButton
              tone="socket"
              size="sm"
              onClick={() => setRetentionDialogOpen(false)}
            >
              Close
            </EditorButton>
            <Link
              href="/#pricing"
              onClick={() => setRetentionDialogOpen(false)}
              className={editorButtonClass({ tone: 'primary', size: 'sm' })}
            >
              View Plans
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
