'use client'

import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  ExternalLink,
  Info,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  Share2,
  Tag,
  Trash2,
} from 'lucide-react'
import type { Doc } from '@/convex/_generated/dataModel'
import type { ProjectStatus } from '@/hooks/use-project-actions'
import type { WorkspaceCollectionView } from './editor-shell'

export type ProjectMenuTarget = Omit<Doc<'projects'>, 'canvasSnapshot'> & {
  isPinned?: boolean
  canManage?: boolean
  activeUsers?: number
}

interface ProjectMenuContentProps<T extends ProjectMenuTarget = ProjectMenuTarget> {
  project: T
  collectionView: WorkspaceCollectionView
  isManageable: boolean
  onOpen: (roomId: string) => void
  onTogglePin: (id: string) => void
  onShare: (project: T) => void
  onEditTags: (project: T) => void
  onViewDetails: (project: T) => void
  onDuplicate: (project: T) => void
  onRename: (project: T) => void
  onUpdateStatus: (id: string, status: ProjectStatus) => void
  onRestoreTrash: (id: string) => void
  onDelete: (project: T) => void
  onClose: () => void
}

const MENU_ITEM_CLASS =
  'w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-text-secondary hover:bg-white/[0.07] hover:text-text-primary focus-visible:bg-white/[0.09] focus-visible:text-text-primary focus-visible:outline-none transition-colors cursor-pointer'

const DESTRUCTIVE_ITEM_CLASS =
  'w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-state-error/90 hover:bg-state-error/10 hover:text-state-error focus-visible:bg-state-error/10 focus-visible:outline-none transition-colors cursor-pointer'

export function ProjectMenuContent<T extends ProjectMenuTarget>({
  project,
  collectionView,
  isManageable,
  onOpen,
  onTogglePin,
  onShare,
  onEditTags,
  onViewDetails,
  onDuplicate,
  onRename,
  onUpdateStatus,
  onRestoreTrash,
  onDelete,
  onClose,
}: ProjectMenuContentProps<T>) {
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
          className={MENU_ITEM_CLASS}
        >
          <RotateCcw className="h-3.5 w-3.5 text-text-secondary shrink-0" />
          <span>Restore project</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onViewDetails(project)
            onClose()
          }}
          className={MENU_ITEM_CLASS}
        >
          <Info className="h-3.5 w-3.5 text-text-muted shrink-0" />
          <span>Details</span>
        </button>
        <div className="my-1" />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(project)
            onClose()
          }}
          className={DESTRUCTIVE_ITEM_CLASS}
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
        className={MENU_ITEM_CLASS}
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
          className={MENU_ITEM_CLASS}
        >
          {project.isPinned ? (
            <PinOff className="h-3.5 w-3.5 text-text-muted shrink-0" />
          ) : (
            <Pin className="h-3.5 w-3.5 text-text-secondary shrink-0" />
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
        className={MENU_ITEM_CLASS}
      >
        <Share2 className="h-3.5 w-3.5 text-text-secondary shrink-0" />
        <span>Share &amp; invite</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onViewDetails(project)
          onClose()
        }}
        className={MENU_ITEM_CLASS}
      >
        <Info className="h-3.5 w-3.5 text-text-muted shrink-0" />
        <span>Details</span>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDuplicate(project)
          onClose()
        }}
        className={MENU_ITEM_CLASS}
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
            className={MENU_ITEM_CLASS}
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
            className={MENU_ITEM_CLASS}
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
                className={MENU_ITEM_CLASS}
              >
                <Check className="h-3.5 w-3.5 text-text-muted shrink-0" />
                <span>{project.status === 'REVIEW' ? 'Move to draft' : 'Mark in review'}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onUpdateStatus(project._id, 'ARCHIVED')
                  onClose()
                }}
                className={MENU_ITEM_CLASS}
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
              className={MENU_ITEM_CLASS}
            >
              <ArchiveRestore className="h-3.5 w-3.5 text-text-secondary shrink-0" />
              <span>Restore to active</span>
            </button>
          )}

          <div className="my-1" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDelete(project)
              onClose()
            }}
            className={DESTRUCTIVE_ITEM_CLASS}
          >
            <Trash2 className="h-3.5 w-3.5 shrink-0" />
            <span>Move to Trash</span>
          </button>
        </>
      )}
    </div>
  )
}
