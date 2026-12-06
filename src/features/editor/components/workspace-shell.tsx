'use client'

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Share2,
  ChevronLeft,
  LayoutTemplate,
  Bot,
  Check,
  Loader2,
  Save,
  AlertCircle,
  Eye,
  Download,
} from 'lucide-react'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { EditorShell } from '@/features/dashboard'
import { SearchCommandBar } from '@/features/dashboard'
import { useProjectActions } from '@/hooks/use-project-actions'
import { ProjectDialogsComponent } from '@/features/dashboard'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { useMutation as useLiveblocksMutation, useStorage } from '@liveblocks/react'
import { LiveObject, LiveMap } from '@liveblocks/client'
import { useEdges, useNodes, useReactFlow } from '@xyflow/react'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'
import type { QuickActionItem } from '@/lib/search/search-engine'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { StarterTemplatesModal } from '@/features/dashboard'
import type { CanvasTemplate } from '@/lib/templates'
import { AISidebar } from '../ai/components/ai-sidebar'
import { SaveProvider, useSaveContext } from '../canvas/context/save-context'
import { AccessDenied } from './access-denied'
import { exportCanvasToPng, exportCanvasToSvg } from '@/features/editor/canvas/lib/canvas-export'

interface WorkspaceShellProps {
  children: React.ReactNode
}

function SaveStatusIndicator({ isReadOnly }: { isReadOnly?: boolean }) {
  const { saveStatus, triggerSave } = useSaveContext()

  if (isReadOnly) {
    return (
      <div
        className="gap-1.5 h-8 px-2.5 rounded-lg border border-border-subtle bg-bg-subtle/50 text-text-muted text-xs font-medium inline-flex items-center select-none"
        title="Project is view-only. Changes cannot be saved."
      >
        <Eye className="h-3.5 w-3.5 text-accent-primary" />
        <span className="hidden sm:inline">View Only</span>
      </div>
    )
  }

  const tone =
    saveStatus === 'saving'
      ? 'primarySoft'
      : saveStatus === 'error'
        ? 'destructive'
        : saveStatus === 'unsaved'
          ? 'surface'
          : 'socket'

  return (
    <EditorButton
      tone={tone}
      size="sm"
      onClick={() => triggerSave()}
      disabled={saveStatus === 'saving'}
      className={cn('px-2.5 text-xs', saveStatus === 'unsaved' && 'ring-1 ring-state-warning/50')}
        title="Save canvas changes"
    >
      {saveStatus === 'saving' ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span className="hidden sm:inline">Saving...</span>
        </>
      ) : saveStatus === 'saved' ? (
        <>
          <Check className="h-3.5 w-3.5 text-state-success" />
          <span className="hidden sm:inline text-text-muted">Saved</span>
        </>
      ) : saveStatus === 'unsaved' ? (
        <>
          <span className="h-2 w-2 rounded-full bg-state-warning animate-pulse" />
          <span className="hidden sm:inline">Save</span>
        </>
      ) : saveStatus === 'error' ? (
        <>
          <AlertCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Retry Save</span>
        </>
      ) : (
        <>
          <Save className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Save</span>
        </>
      )}
    </EditorButton>
  )
}

function WorkspaceShellInner({ children }: WorkspaceShellProps) {
  const params = useParams()
  const router = useRouter()
  const roomIdParam = params?.roomId
  const roomId = (Array.isArray(roomIdParam) ? roomIdParam[0] : roomIdParam) as string | undefined
  const project = useQuery(api.projects.getByRoomId, { roomId: roomId ?? '' })

  const setPresence = useMutation(api.presence.setPresence)
  const clearPresence = useMutation(api.presence.clearPresence)
  const renameProject = useMutation(api.projects.rename)

  const [isRenamingTitle, setIsRenamingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const titleInputRef = useRef<HTMLInputElement>(null)

  // Presence rows expire after a 60s activity window, so re-assert presence
  // on an interval to keep collaborators visible while they stay on the page.
  useEffect(() => {
    const projectId = project?._id
    if (!projectId) return

    setPresence({ projectId }).catch(() => {})
    const heartbeat = window.setInterval(() => {
      setPresence({ projectId }).catch(() => {})
    }, 30_000)

    return () => {
      window.clearInterval(heartbeat)
      clearPresence({ projectId }).catch(() => {})
    }
  }, [project?._id, setPresence, clearPresence])

  const [aiSidebarOpen, setAiSidebarOpen] = useState(false)
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false)
  const [initialModalTemplate, setInitialModalTemplate] = useState<CanvasTemplate | null>(null)
  const [exportLoading, setExportLoading] = useState(false)
  const actions = useProjectActions()

  const { fitView, setNodes } = useReactFlow()
  const canvasNodes = useNodes<CanvasNode>()
  const canvasEdges = useEdges<CanvasEdge>()

  // `null` while Liveblocks storage is still hydrating — treat that as
  // "unknown canvas contents" so template applies cannot race the hydration
  // and silently wipe nodes that arrive moments later.
  const storedNodeCount =
    useStorage((root: any) => {
      const flow = root?.flow
      if (!flow || !flow.nodes) return 0
      return flow.nodes.size !== undefined ? flow.nodes.size : Object.keys(flow.nodes).length
    }) ?? null
  const isCanvasStorageLoaded = storedNodeCount !== null
  const nodeCount = storedNodeCount ?? 0

  const loadTemplate = useLiveblocksMutation(({ storage }, template: CanvasTemplate) => {
    const flow = storage.get('flow') as any
    if (!flow) {
      const nodesMap = new LiveMap()
      const edgesMap = new LiveMap()
      template.nodes.forEach((n) => {
        nodesMap.set(
          n.id,
          new LiveObject<any>({
            id: n.id,
            type: n.type || 'canvasNode',
            position: n.position,
            data: new LiveObject(n.data as any),
            ...(n.style ? { style: n.style } : {}),
          })
        )
      })
      template.edges.forEach((e) => {
        edgesMap.set(
          e.id,
          new LiveObject<any>({
            id: e.id,
            source: e.source,
            target: e.target,
            sourceHandle: e.sourceHandle,
            targetHandle: e.targetHandle,
            type: e.type || 'canvasEdge',
            markerEnd: e.markerEnd,
            data: new LiveObject((e.data || {}) as any),
          })
        )
      })
      storage.set('flow', new LiveObject({ nodes: nodesMap, edges: edgesMap }))
      return
    }

    const nodesMap = flow.get('nodes')
    const edgesMap = flow.get('edges')

    if (nodesMap) {
      const existingNodeKeys = Array.from(nodesMap.keys())
      for (const key of existingNodeKeys) {
        nodesMap.delete(key)
      }
      for (const node of template.nodes) {
        nodesMap.set(
          node.id,
          new LiveObject<any>({
            id: node.id,
            type: node.type || 'canvasNode',
            position: node.position,
            data: new LiveObject(node.data as any),
            ...(node.style ? { style: node.style } : {}),
          })
        )
      }
    }

    if (edgesMap) {
      const existingEdgeKeys = Array.from(edgesMap.keys())
      for (const key of existingEdgeKeys) {
        edgesMap.delete(key)
      }
      for (const edge of template.edges) {
        edgesMap.set(
          edge.id,
          new LiveObject<any>({
            id: edge.id,
            source: edge.source,
            target: edge.target,
            sourceHandle: edge.sourceHandle,
            targetHandle: edge.targetHandle,
            type: edge.type || 'canvasEdge',
            markerEnd: edge.markerEnd,
            data: new LiveObject((edge.data || {}) as any),
          })
        )
      }
    }
  }, [])

  const handleSelectTemplate = useCallback(
    (template: CanvasTemplate) => {
      try {
        loadTemplate(template)
        toast.success(`Loaded ${template.name}`)
        setTimeout(() => {
          fitView({ duration: 400, padding: 0.2 })
        }, 100)
      } catch (err) {
        console.error('Failed to load template', err)
        toast.error('Failed to load template')
      }
    },
    [loadTemplate, fitView]
  )

  const isReadOnly = Boolean(project?.isReadOnly)
  const canRenameTitle = Boolean(
    project?._id && !isReadOnly && (project.canManage || project.role === 'owner')
  )

  useEffect(() => {
    if (isRenamingTitle && titleInputRef.current) {
      titleInputRef.current.focus()
      titleInputRef.current.select()
    }
  }, [isRenamingTitle])

  const startTitleRename = () => {
    if (!canRenameTitle || !project?.name) return
    setTitleDraft(project.name)
    setIsRenamingTitle(true)
  }

  const commitTitleRename = async () => {
    setIsRenamingTitle(false)
    if (!project?._id) return
    const trimmed = titleDraft.trim()
    if (!trimmed || trimmed === project.name) return
    try {
      await renameProject({ projectId: project._id, name: trimmed })
    } catch (err) {
      console.error('Failed to rename project:', err)
      toast.error('Could not rename canvas')
    }
  }

  const workspaceQuickActions: QuickActionItem[] = useMemo(
    () => [
      {
        id: 'toggle-ai',
        label: aiSidebarOpen ? 'Close AI tools' : 'Open AI tools',
        description: 'Open or close the AI panel',
        keywords: ['ai', 'architect', 'spec', 'assistant'],
      },
      ...(!isReadOnly
        ? [
            {
              id: 'open-templates',
              label: 'Browse Starter Blueprints',
              description: 'Create a project from a template',
              keywords: ['templates', 'blueprints', 'starter'],
            },
          ]
        : []),
      {
        id: 'open-share',
        label: 'Share project',
        description: 'Invite collaborators or copy a view-only link',
        keywords: ['share', 'invite', 'collaborators', 'link'],
      },
      {
        id: 'new-project',
        label: 'New project',
        description: 'Create a project',
        keywords: ['new', 'create', 'project'],
      },
      {
        id: 'go-projects',
        label: 'Projects',
        description: 'Open all projects',
        keywords: ['dashboard', 'home', 'projects'],
      },
    ],
    [aiSidebarOpen, isReadOnly]
  )

  const handleJumpToNode = useCallback(
    (nodeId: string) => {
      setNodes((prev) => prev.map((n) => ({ ...n, selected: n.id === nodeId })))
      fitView({ nodes: [{ id: nodeId }], duration: 420, padding: 0.45 })
    },
    [setNodes, fitView]
  )

  const handleQuickAction = useCallback(
    (actionId: string) => {
      if (actionId === 'toggle-ai') setAiSidebarOpen((prev) => !prev)
      if (actionId === 'open-templates' && !isReadOnly) setTemplatesModalOpen(true)
      if (actionId === 'open-share' && project) actions.openShareDialog(project)
      if (actionId === 'new-project') actions.openCreateDialog()
      if (actionId === 'go-projects') router.push('/editor')
    },
    [isReadOnly, project, actions, router]
  )

  const projectName = project?.name
  const handleExportPng = useCallback(async () => {
    setExportLoading(true)
    try {
      await exportCanvasToPng(`${projectName || 'canvas'}.png`)
      toast.success('PNG exported')
    } catch (err) {
      console.error(err)
      toast.error('Export failed')
    } finally {
      setExportLoading(false)
    }
  }, [projectName])

  if (!roomId) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-base text-text-muted">
        <p className="text-sm">Invalid workspace ID</p>
      </div>
    )
  }

  if (project === null) {
    return <AccessDenied />
  }

  if (project === undefined) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-base text-text-muted">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 text-accent-primary animate-spin" />
          <p className="text-sm font-medium text-text-secondary">
            Loading project...
          </p>
        </div>
      </div>
    )
  }

  return (
    <EditorShell
      defaultDesktopSidebarOpen={false}
      actions={actions}
      activeProjectId={project?._id}
      locationSlot={
        <div className="flex items-center gap-1.5 min-w-0">
          <Link
            href="/editor"
            className={editorButtonClass({
              tone: 'ghost3d',
              size: 'sm',
              className: 'px-2 text-xs group shrink-0 hidden sm:inline-flex',
            })}
            title="Back to Projects"
          >
            <ChevronLeft className="h-3.5 w-3.5 text-text-muted group-hover:text-accent-primary transition-colors" />
            <span>Projects</span>
          </Link>

          <span className="text-text-muted/40 text-xs select-none hidden sm:inline">/</span>

          {isRenamingTitle ? (
            <input
              ref={titleInputRef}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => void commitTitleRename()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void commitTitleRename()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setIsRenamingTitle(false)
                }
              }}
              aria-label="Canvas title"
              className="text-sm font-semibold font-heading text-text-primary bg-white/[0.06] border border-accent-primary/50 rounded-lg px-2 py-0.5 outline-none min-w-[120px] max-w-[220px] md:max-w-xs"
            />
          ) : (
            <h1
              onDoubleClick={canRenameTitle ? startTitleRename : undefined}
              title={canRenameTitle ? 'Double-click to rename' : project?.name}
              className={cn(
                'text-sm font-semibold font-heading text-text-primary truncate min-w-0 max-w-[140px] sm:max-w-[220px] md:max-w-xs',
                canRenameTitle && 'cursor-text hover:text-accent-primary transition-colors'
              )}
            >
              {project?.name || 'Loading...'}
            </h1>
          )}

          {isReadOnly && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-white/[0.06] text-accent-primary shrink-0">
              <Eye className="h-3 w-3" />
              <span className="hidden md:inline">View Only</span>
            </span>
          )}
        </div>
      }
      searchSlot={
        <SearchCommandBar
          activeProjectId={project?._id}
          canvasNodes={canvasNodes}
          canvasEdges={canvasEdges}
          onJumpToNode={handleJumpToNode}
          onSelectTemplate={(template) => {
            if (isReadOnly) return
            // Only apply directly when storage is hydrated AND the canvas is
            // empty; otherwise route through the confirm dialog so an
            // unhydrated storage read cannot bypass the overwrite guard.
            if (isCanvasStorageLoaded && nodeCount === 0) {
              handleSelectTemplate(template)
            } else {
              setInitialModalTemplate(template)
              setTemplatesModalOpen(true)
            }
          }}
          quickActions={workspaceQuickActions}
          onRunQuickAction={handleQuickAction}
          placeholder="Search canvas, projects, or commands..."
        />
      }
      actionsSlot={
        <div className="flex items-center gap-2">
          <SaveStatusIndicator isReadOnly={isReadOnly} />

          {!isReadOnly && (
            <EditorButton
              tone="surface"
              size="icon-md"
              onClick={() => setTemplatesModalOpen(true)}
              className="hidden lg:inline-flex hover:text-accent-primary"
              aria-label="Browse templates"
              title="Browse templates"
            >
              <LayoutTemplate className="h-4 w-4" />
            </EditorButton>
          )}
          <EditorButton
            tone="surface"
            size="icon-md"
            onClick={handleExportPng}
            disabled={exportLoading}
            className="hidden lg:inline-flex"
            aria-label="Export canvas as PNG"
            title="Download canvas as PNG"
          >
            {exportLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </EditorButton>
          <EditorButton
            tone="surface"
            size="icon-md"
            disabled={!project}
            onClick={() => project && actions.openShareDialog(project)}
            aria-label="Share project"
            title="Invite collaborators or manage link access"
          >
            <Share2 className="h-4 w-4" />
          </EditorButton>
          <EditorButton
            tone={aiSidebarOpen ? 'aiSoft' : 'surface'}
            size="icon-md"
            onClick={() => setAiSidebarOpen(!aiSidebarOpen)}
            aria-pressed={aiSidebarOpen}
            aria-label={aiSidebarOpen ? 'Close AI tools' : 'Open AI tools'}
            title={aiSidebarOpen ? 'Close AI tools' : 'Open AI design and spec tools'}
            className="hidden lg:inline-flex"
          >
            <Bot className="h-4 w-4 text-accent-ai-text" />
          </EditorButton>
        </div>
      }
    >
      {/* Canvas + Right AI Sidebar inside the Rounded Work Box */}
      <div className="flex-1 flex overflow-hidden relative h-full">
        <div className="flex-1 relative bg-bg-base overflow-hidden">{children}</div>

        <AISidebar
          isOpen={aiSidebarOpen}
          onClose={() => setAiSidebarOpen(false)}
          projectId={project?._id}
          isReadOnly={isReadOnly}
        />
      </div>

      {/* Share dialog renders via ProjectDialogsComponent below, derived from
          the target project (actions.selectedProject) rather than the room. */}
      <ProjectDialogsComponent state={actions} />
      <StarterTemplatesModal
        open={templatesModalOpen}
        onOpenChange={(isOpen) => {
          setTemplatesModalOpen(isOpen)
          if (!isOpen) setInitialModalTemplate(null)
        }}
        onSelectTemplate={handleSelectTemplate}
        hasExistingNodes={!isCanvasStorageLoaded || nodeCount > 0}
        initialTemplate={initialModalTemplate}
        onDismissInitialTemplate={() => setInitialModalTemplate(null)}
      />
    </EditorShell>
  )
}

export function WorkspaceShell({ children }: WorkspaceShellProps) {
  return (
    <SaveProvider>
      <WorkspaceShellInner>{children}</WorkspaceShellInner>
    </SaveProvider>
  )
}
