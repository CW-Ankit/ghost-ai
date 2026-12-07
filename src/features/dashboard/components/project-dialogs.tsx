'use client'

import { useEffect, useMemo, useRef } from 'react'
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
import { cn, slugifyRoomName } from '@/lib/utils'
import { FolderPlus, LayoutTemplate, Pencil, Trash2 } from 'lucide-react'

// Let's redefine it to take the hook state as props
interface ProjectDialogsProps {
  state: ReturnType<typeof useProjectActions>
}

export function ProjectDialogsComponent({ state }: ProjectDialogsProps) {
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
    handleDeleteProject,
  } = state

  const dbTemplates = useQuery(api.templates.list, activeDialog === 'create' ? {} : 'skip')
  const templates = useMemo(() => (dbTemplates ?? []) as CanvasTemplate[], [dbTemplates])
  const selectedTemplate = useMemo(
    () => templates.find((t) => t.slug === selectedTemplateSlug) ?? null,
    [templates, selectedTemplateSlug]
  )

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
                        : 'bg-white/[0.03] border-white/[0.07] text-text-secondary hover:bg-white/[0.05]'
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
                            : 'bg-white/[0.03] border-white/[0.07] text-text-secondary hover:bg-white/[0.05]'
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

            <div className="space-y-1.5">
              <label title="Project URL identifier" className="text-[11px] font-medium text-text-muted uppercase tracking-wider">
                Room ID Preview
              </label>
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.07] text-text-secondary font-mono text-xs truncate">
                <span className="text-text-muted shrink-0">ghost.ai/</span>
                <span className="truncate">room-{slugifyRoomName(resolvedName) || 'your-project'}-XXXXX</span>
              </div>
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
    return (
      <Dialog open={true} onOpenChange={closeDialog}>
        <DialogContent showCloseButton className="sm:max-w-[460px]">
          <DialogHeader className="flex-row items-center gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-state-error/10 text-state-error ring-1 ring-state-error/25">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">Delete project?</DialogTitle>
              <DialogDescription className="text-xs text-text-muted mt-0.5">
                This deletes <strong>{selectedProject?.name}</strong>, its canvas, and its specs.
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
                if (selectedProject?._id && selectedProject?.roomId) {
                  handleDeleteProject(selectedProject._id, selectedProject.roomId)
                }
              }}
              disabled={isLoading || !selectedProject?._id}
            >
              {isLoading ? 'Deleting...' : 'Delete Project'}
            </EditorButton>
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
