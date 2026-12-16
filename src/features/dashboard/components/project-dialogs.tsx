'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EditorButton } from '@/components/ui/editor-button'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { Input } from '@/components/ui/input'
import { ShareDialog } from './share-dialog'
import { useProjectActions } from '@/hooks/use-project-actions'
import type { CanvasTemplate } from '@/lib/templates'
import { DEFAULT_TRASH_RETENTION_DAYS } from '@/convex/lib/specTemplates'
import { cn, formatRelativeTime } from '@/lib/utils'
import { toast } from 'sonner'
import {
  Check,
  Copy,
  FolderPlus,
  Info,
  LayoutTemplate,
  Pencil,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react'

// Let's redefine it to take the hook state as props
interface ProjectDialogsProps {
  state: ReturnType<typeof useProjectActions>
}

export function ProjectDialogsComponent({ state }: ProjectDialogsProps) {
  const router = useRouter()
  const [copiedRoomId, setCopiedRoomId] = useState(false)
  const {
    activeDialog,
    isLoading,
    projectName,
    setProjectName,
    selectedTemplateSlug,
    setSelectedTemplateSlug,
    selectedProject,
    closeDialog,
    handleCreateProject,
    handleRenameProject,
  } = state

  const dbTemplates = useQuery(api.templates.list, activeDialog === 'create' ? {} : 'skip')
  const projectsList = useQuery(api.projects.list, activeDialog === 'tags' ? {} : 'skip')
  const templates = useMemo(() => (dbTemplates ?? []) as CanvasTemplate[], [dbTemplates])
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.slug === selectedTemplateSlug) ?? null,
    [templates, selectedTemplateSlug]
  )

  const [draftTags, setDraftTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [syncedTagProjectId, setSyncedTagProjectId] = useState<string | null>(null)

  if (activeDialog === 'tags' && selectedProject && selectedProject._id !== syncedTagProjectId) {
    setSyncedTagProjectId(selectedProject._id)
    setDraftTags(selectedProject.tags ?? [])
    setTagInput('')
  } else if (activeDialog !== 'tags' && syncedTagProjectId !== null) {
    setSyncedTagProjectId(null)
  }

  const workspaceTags = useMemo(() => {
    if (!projectsList) return []
    const all = [...projectsList.owned, ...projectsList.shared]
    return Array.from(new Set(all.flatMap((p) => p.tags ?? []))).sort()
  }, [projectsList])

  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (activeDialog === 'rename' && inputRef.current) {
      inputRef.current.focus()
    }
  }, [activeDialog])

  if (activeDialog === 'create') {
    const resolvedName = projectName.trim() || selectedTemplate?.name || ''
    return (
      <Dialog open={true} onOpenChange={closeDialog}>
        <DialogContent showCloseButton className="sm:max-w-[540px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(180deg,var(--bg-shell-surface)_0%,var(--bg-shell)_100%)] text-accent-primary ring-1 ring-white/10">
              <FolderPlus className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">New project</DialogTitle>
              <DialogDescription className="text-xs text-text-muted">
                Choose a project name.
              </DialogDescription>
            </div>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-text-muted uppercase tracking-wider">
                Project Name
              </label>
              <Input
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder={selectedTemplate ? selectedTemplate.name : 'e.g. Realtime Chat Engine'}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && resolvedName && !isLoading) {
                    e.preventDefault()
                    handleCreateProject(resolvedName, {
                      templateSlug: selectedTemplate?.slug,
                    })
                  }
                }}
                className="h-10 rounded-xl bg-bg-base/85 border-white/[0.09] text-text-primary placeholder:text-text-faint focus-visible:border-accent-primary/65"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                  <LayoutTemplate className="h-3 w-3 text-accent-primary" />
                  <span>Starting Template</span>
                </label>
                {selectedTemplate && (
                  <button
                    type="button"
                    onClick={() => setSelectedTemplateSlug('')}
                    className="text-[11px] text-accent-primary hover:underline cursor-pointer"
                  >
                    Use blank canvas
                  </button>
                )}
              </div>

              <GhostScrollArea orientation="vertical" className="h-44" viewportClassName="pr-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedTemplateSlug('')}
                    className={cn(
                      'flex flex-col items-start text-left p-2.5 rounded-xl border transition-all cursor-pointer',
                      !selectedTemplateSlug
                        ? 'bg-accent-primary-dim border-accent-primary/45 text-text-primary'
                        : 'bg-white/[0.03] border-transparent text-text-secondary hover:bg-white/[0.06]'
                    )}
                  >
                    <span className="text-xs font-medium">Blank Canvas</span>
                    <span className="text-[11px] text-text-muted mt-0.5">Start from scratch</span>
                  </button>

                  {templates.map((tpl) => {
                    const isActive = selectedTemplateSlug === tpl.slug
                    return (
                      <button
                        key={tpl.slug}
                        type="button"
                        onClick={() => setSelectedTemplateSlug(tpl.slug)}
                        className={cn(
                          'flex flex-col items-start text-left p-2.5 rounded-xl border transition-all cursor-pointer',
                          isActive
                            ? 'bg-accent-primary-dim border-accent-primary/45 text-text-primary'
                            : 'bg-white/[0.03] border-transparent text-text-secondary hover:bg-white/[0.06]'
                        )}
                      >
                        <span className="text-xs font-medium truncate w-full">{tpl.name}</span>
                        <span className="text-[11px] text-text-muted mt-0.5 truncate w-full">
                          {tpl.category}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </GhostScrollArea>
            </div>
          </div>
          <DialogFooter>
            <EditorButton tone="socket" size="md" onClick={closeDialog}>
              Cancel
            </EditorButton>
            <EditorButton
              tone="primary"
              size="md"
              onClick={() =>
                handleCreateProject(resolvedName, {
                  templateSlug: selectedTemplate?.slug,
                })
              }
              disabled={!resolvedName || isLoading}
            >
              {isLoading ? 'Creating...' : 'Create Project'}
            </EditorButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  if (activeDialog === 'rename') {
    return (
      <Dialog open={true} onOpenChange={closeDialog}>
        <DialogContent showCloseButton className="sm:max-w-[460px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(180deg,var(--bg-shell-surface)_0%,var(--bg-shell)_100%)] text-accent-primary ring-1 ring-white/10">
              <Pencil className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">Rename project</DialogTitle>
              <DialogDescription className="text-xs text-text-muted">
                Renaming <strong>{selectedProject?.name}</strong>.
              </DialogDescription>
            </div>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-text-muted uppercase tracking-wider">
                New Project Name
              </label>
              <Input
                ref={inputRef}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Project name"
                className="h-10 rounded-xl bg-bg-base/85 border-white/[0.09] text-text-primary placeholder:text-text-faint focus-visible:border-accent-primary/65"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && selectedProject?._id && projectName.trim()) {
                    e.preventDefault()
                    handleRenameProject(selectedProject._id, projectName)
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <EditorButton tone="socket" size="md" onClick={closeDialog}>
              Cancel
            </EditorButton>
            <EditorButton
              tone="primary"
              size="md"
              onClick={() => {
                if (selectedProject?._id && projectName.trim()) {
                  handleRenameProject(selectedProject._id, projectName)
                }
              }}
              disabled={!selectedProject?._id || !projectName.trim() || isLoading}
            >
              {isLoading ? 'Saving...' : 'Save Changes'}
            </EditorButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  if (activeDialog === 'delete') {
    const isAlreadyTrashed = Boolean(selectedProject?.trashedAt)
    return (
      <Dialog open={true} onOpenChange={closeDialog}>
        <DialogContent showCloseButton className="sm:max-w-[460px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-state-error/10 text-state-error ring-1 ring-state-error/25">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                {isAlreadyTrashed ? 'Delete forever?' : 'Move to Trash?'}
              </DialogTitle>
              <DialogDescription className="text-xs text-text-muted mt-0.5">
                {isAlreadyTrashed ? (
                  <>
                    This permanently deletes <strong>{selectedProject?.name}</strong>, its canvas,
                    and its specs. This cannot be undone.
                  </>
                ) : (
                  <>
                    <strong>{selectedProject?.name}</strong> stays in Trash for{' '}
                    {DEFAULT_TRASH_RETENTION_DAYS} days before being permanently deleted, you can{' '}
                    <Link
                      href="/#pricing"
                      onClick={closeDialog}
                      className="underline underline-offset-4 hover:text-text-primary transition-colors"
                    >
                      upgrade
                    </Link>{' '}
                    anytime to have it for longer.
                  </>
                )}
              </DialogDescription>
            </div>
          </DialogHeader>
          <DialogFooter>
            <EditorButton tone="socket" size="md" onClick={closeDialog}>
              Cancel
            </EditorButton>
            <EditorButton
              tone="destructive"
              size="md"
              onClick={() => {
                if (!selectedProject?._id || !selectedProject?.roomId) return
                if (isAlreadyTrashed) {
                  state.handleDeleteProject(selectedProject._id, selectedProject.roomId)
                } else {
                  state.handleMoveToTrash(selectedProject._id, selectedProject.roomId)
                }
              }}
              disabled={isLoading || !selectedProject?._id}
            >
              {isLoading
                ? isAlreadyTrashed
                  ? 'Deleting...'
                  : 'Moving...'
                : isAlreadyTrashed
                  ? 'Delete Forever'
                  : 'Move to Trash'}
            </EditorButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  if (activeDialog === 'tags' && selectedProject) {
    const addDraftTag = (raw: string) => {
      const incoming = raw
        .split(',')
        .map((t) => t.trim().replace(/^#/, '').toLowerCase())
        .filter(Boolean)
      if (incoming.length === 0) return
      setDraftTags((prev) => Array.from(new Set([...prev, ...incoming])))
      setTagInput('')
    }

    const toggleTag = (tag: string) => {
      const normalized = tag.trim().toLowerCase()
      setDraftTags((prev) =>
        prev.some((t) => t.toLowerCase() === normalized)
          ? prev.filter((t) => t.toLowerCase() !== normalized)
          : [...prev, normalized]
      )
    }

    const suggestions = workspaceTags.filter(
      (tag) => !draftTags.some((d) => d.toLowerCase() === tag.toLowerCase())
    )

    return (
      <Dialog open={true} onOpenChange={closeDialog}>
        <DialogContent showCloseButton className="sm:max-w-[480px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-bg-elevated text-accent-primary">
              <Tag className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base font-semibold">Manage tags</DialogTitle>
              <DialogDescription className="text-xs text-text-muted truncate">
                Tagging <strong>{selectedProject.name}</strong>
              </DialogDescription>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="flex gap-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Add tags (comma or Enter)..."
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault()
                    addDraftTag(tagInput)
                  }
                }}
                className="h-9 rounded-xl bg-bg-base/85 border-border-default text-text-primary placeholder:text-text-faint text-xs focus-visible:border-accent-primary/65"
              />
              <EditorButton
                tone="surface"
                size="sm"
                onClick={() => addDraftTag(tagInput)}
                disabled={!tagInput.trim()}
                className="px-3 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </EditorButton>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                Assigned ({draftTags.length})
              </div>
              {draftTags.length === 0 ? (
                <p className="text-xs text-text-faint py-2">
                  No tags yet. Type above or pick from existing workspace tags below.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {draftTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent-primary-dim border border-accent-primary/35 px-2.5 py-1 text-xs font-medium text-accent-primary hover:bg-accent-primary/20 transition-colors cursor-pointer"
                    >
                      <span>#{tag}</span>
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {suggestions.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-border-default">
                <div className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Workspace tags
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="inline-flex items-center gap-1 rounded-lg bg-bg-elevated px-2.5 py-1 text-xs text-text-secondary hover:bg-bg-subtle hover:text-text-primary transition-colors cursor-pointer"
                    >
                      <Plus className="h-3 w-3 text-text-muted" />
                      <span>#{tag}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <EditorButton tone="socket" size="md" onClick={closeDialog}>
              Cancel
            </EditorButton>
            <EditorButton
              tone="primary"
              size="md"
              disabled={isLoading}
              onClick={() => state.handleUpdateTags(selectedProject._id, draftTags)}
            >
              {isLoading ? 'Saving...' : 'Save Tags'}
            </EditorButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  if (activeDialog === 'details' && selectedProject) {
    const isTrashed = Boolean(selectedProject.trashedAt)
    const statusLabel = isTrashed
      ? 'Trashed'
      : selectedProject.status === 'REVIEW'
        ? 'In Review'
        : selectedProject.status === 'ARCHIVED'
          ? 'Archived'
          : 'Draft'

    const handleCopyRoomId = () => {
      void navigator.clipboard.writeText(selectedProject.roomId)
      setCopiedRoomId(true)
      toast.success('Canvas ID copied')
      setTimeout(() => setCopiedRoomId(false), 1800)
    }

    const updatedLabel = selectedProject.updatedAt
      ? `${formatRelativeTime(selectedProject.updatedAt)} (${new Date(
          selectedProject.updatedAt
        ).toLocaleString()})`
      : '—'
    const createdLabel = selectedProject.createdAt
      ? new Date(selectedProject.createdAt).toLocaleString()
      : '—'

    return (
      <Dialog open={true} onOpenChange={closeDialog}>
        <DialogContent showCloseButton className="sm:max-w-[480px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-bg-elevated text-accent-primary">
              <Info className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base font-semibold truncate">
                {selectedProject.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-text-muted">
                Canvas details and telemetry
              </DialogDescription>
            </div>
          </DialogHeader>

          <div className="space-y-3 py-1 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-white/[0.03] p-3">
                <div className="text-[10px] uppercase tracking-wider text-text-muted">Nodes</div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {selectedProject.nodeCount ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] p-3">
                <div className="text-[10px] uppercase tracking-wider text-text-muted">
                  Connections
                </div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {selectedProject.edgeCount ?? 0}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.03] divide-y divide-white/[0.06]">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-text-muted">Status</span>
                <span className="font-medium text-text-primary">{statusLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-text-muted">Visibility</span>
                <span className="font-medium text-text-primary">
                  {selectedProject.publicAccess === 'VIEW_ONLY'
                    ? 'Public link (View Only)'
                    : 'Restricted'}
                </span>
              </div>
              {selectedProject.templateSlug && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="text-text-muted">Template</span>
                  <span className="font-mono text-[11px] text-text-secondary">
                    {selectedProject.templateSlug}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-text-muted">Room ID</span>
                <button
                  type="button"
                  onClick={handleCopyRoomId}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] text-text-secondary hover:text-text-primary cursor-pointer"
                  title="Copy room ID"
                >
                  <span className="truncate max-w-[210px]">{selectedProject.roomId}</span>
                  {copiedRoomId ? (
                    <Check className="h-3 w-3 text-state-success shrink-0" />
                  ) : (
                    <Copy className="h-3 w-3 text-text-muted shrink-0" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-text-muted">Last edited</span>
                <span className="text-text-secondary text-right">{updatedLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-text-muted">Created</span>
                <span className="text-text-secondary text-right">{createdLabel}</span>
              </div>
              {selectedProject.trashExpiresAt && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="text-text-muted">Scheduled deletion</span>
                  <span className="text-state-error text-right">
                    {new Date(selectedProject.trashExpiresAt).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            {selectedProject.tags && selectedProject.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {selectedProject.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-bg-elevated px-2 py-0.5 text-[11px] text-text-secondary"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <EditorButton tone="socket" size="md" onClick={closeDialog}>
              Close
            </EditorButton>
            {!isTrashed && (
              <EditorButton
                tone="primary"
                size="md"
                onClick={() => {
                  const roomId = selectedProject.roomId
                  closeDialog()
                  router.push(`/editor/${roomId}`)
                }}
              >
                Open Canvas
              </EditorButton>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  // Share is available on the dashboard and in the workspace alike. All props
  // derive from the TARGET project (selectedProject), never from the current
  // room, so the dialog never mixes two projects' state.
  if (activeDialog === 'share') {
    const target = selectedProject
    if (!target) return null
    return (
      <ShareDialog
        projectId={target._id}
        ownerId={target.ownerId ?? ''}
        canManage={target.canManage}
        publicAccess={target.publicAccess}
        roomId={target.roomId}
        open={true}
        onOpenChange={(open) => {
          if (!open) closeDialog()
        }}
      />
    )
  }

  return null
}
