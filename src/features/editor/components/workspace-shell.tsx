'use client'

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import dynamic from 'next/dynamic'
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
  Image as ImageIcon,
  FileCode2,
  Copy,
  Braces,
  Workflow,
} from 'lucide-react'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { EditorButton } from '@/components/ui/editor-button'
import { editorButtonClass } from '@/components/ui/editor-button-styles'
import { EditorShell } from '@/features/dashboard'
import { SearchCommandBar } from '@/features/dashboard'
import { useProjectActions } from '@/hooks/use-project-actions'
import { useAppSettings } from '@/hooks/use-app-settings'
import { useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { useReactFlow } from '@xyflow/react'
import type { CanvasEdge, CanvasNode } from '@/lib/canvas/types'
import type { QuickActionItem } from '@/lib/search/search-engine'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import type { CanvasTemplate } from '@/lib/templates'
import { useEditorRoom } from '../context/editor-room-context'
import { AccessDenied } from './access-denied'
import { DEFAULT_TRASH_RETENTION_DAYS } from '@/convex/lib/specTemplates'
import {
  copyCanvasMermaidToClipboard,
  copyCanvasPngToClipboard,
  exportCanvasToJson,
  exportCanvasToMermaid,
  exportCanvasToPng,
  exportCanvasToSvg,
} from '@/features/editor/canvas/lib/canvas-export'

const AISidebar = dynamic(
  () => import('../ai/components/ai-sidebar').then((m) => m.AISidebar),
  { ssr: false }
)

const ProjectDialogsComponent = dynamic(
  () => import('@/features/dashboard').then((m) => m.ProjectDialogsComponent),
  { ssr: false }
)

const StarterTemplatesModal = dynamic(
  () => import('@/features/dashboard').then((m) => m.StarterTemplatesModal),
  { ssr: false }
)

interface WorkspaceShellProps {
  children: React.ReactNode
}

function SaveStatusIndicator({ isReadOnly }: { isReadOnly?: boolean }) {
  const { saveStatus, triggerSave } = useEditorRoom()

  if (isReadOnly) {
    return (
      <div
        className="gap-1.5 h-8 px-2.5 rounded-lg bg-bg-subtle/60 text-text-muted text-xs font-medium inline-flex items-center select-none"
        title="Project is view-only. Changes cannot be saved."
      >
        <Eye className="h-3.5 w-3.5 text-text-muted" />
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
  const { project, isStorageLoaded, nodeCount, hydrateRoom } = useEditorRoom()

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
  const [aiSidebarMounted, setAiSidebarMounted] = useState(false)
  if (aiSidebarOpen && !aiSidebarMounted) {
    setAiSidebarMounted(true)
  }
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false)
  const [initialModalTemplate, setInitialModalTemplate] = useState<CanvasTemplate | null>(null)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)
  const exportButtonRef = useRef<HTMLButtonElement>(null)
  const { settings } = useAppSettings()
  const actions = useProjectActions()

  const { fitView, getNodes, getEdges, setNodes } = useReactFlow<CanvasNode, CanvasEdge>()
  const getCanvasGraph = useCallback(
    () => ({ nodes: getNodes(), edges: getEdges() }),
    [getNodes, getEdges]
  )

  const handleSelectTemplate = useCallback(
    (template: CanvasTemplate) => {
      try {
        const applied = hydrateRoom({ nodes: template.nodes, edges: template.edges })
        if (!applied) {
          throw new Error('Room storage is not ready')
        }
        toast.success(`Loaded ${template.name}`)
        setTimeout(() => {
          fitView({ duration: 400, padding: 0.2 })
        }, 100)
      } catch (err) {
        console.error('Failed to load template', err)
        toast.error('Failed to load template')
      }
    },
    [hydrateRoom, fitView]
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
              label: 'Browse starter blueprints',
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
  const safeFileBase = (projectName || 'canvas').trim().replace(/[^\w\- ]+/g, '') || 'canvas'
  const runExport = useCallback(
    async (action: 'png' | 'svg' | 'copy' | 'json' | 'mermaid' | 'mermaid-copy') => {
      setExportMenuOpen(false)
      const nodes = getNodes()
      const edges = getEdges()

      if (action === 'json') {
        exportCanvasToJson(nodes, edges, `${safeFileBase}.json`)
        toast.success('Canvas JSON exported')
        return
      }
      if (action === 'mermaid') {
        exportCanvasToMermaid(nodes, edges, `${safeFileBase}.mmd`)
        toast.success('Mermaid diagram exported')
        return
      }
      if (action === 'mermaid-copy') {
        try {
          await copyCanvasMermaidToClipboard(nodes, edges)
          toast.success('Mermaid syntax copied to clipboard')
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Could not copy Mermaid syntax')
        }
        return
      }

      setExportLoading(true)
      try {
        if (action === 'png') {
          await exportCanvasToPng(`${safeFileBase}.png`, { nodes })
          toast.success('PNG exported')
        } else if (action === 'svg') {
          await exportCanvasToSvg(`${safeFileBase}.svg`, { nodes })
          toast.success('SVG exported')
        } else {
          await copyCanvasPngToClipboard({ nodes })
          toast.success('PNG copied to clipboard')
        }
      } catch (err) {
        console.error(err)
        toast.error(err instanceof Error ? err.message : 'Export failed')
      } finally {
        setExportLoading(false)
      }
    },
    [getNodes, getEdges, safeFileBase]
  )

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

  if (project?.trashedAt) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-bg-base text-text-primary p-6">
        <div className="max-w-md w-full rounded-3xl bg-bg-surface p-6 text-center space-y-4">
          <div className="space-y-1.5">
            <h1 className="font-heading text-lg font-semibold">This canvas is in Trash</h1>
            <p className="text-xs text-text-muted leading-relaxed">
              <strong>{project.name}</strong> stays in Trash for {DEFAULT_TRASH_RETENTION_DAYS}{' '}
              days before permanent deletion, you can{' '}
              <Link
                href="/#pricing"
                className="underline underline-offset-4 hover:text-text-secondary transition-colors"
              >
                upgrade
              </Link>{' '}
              anytime to have it for longer. Restore it to continue editing.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <Link
              href="/editor?view=trash"
              className={editorButtonClass({ tone: 'socket', size: 'sm' })}
            >
              Open Trash
            </Link>
            {project.canManage && (
              <EditorButton
                tone="primary"
                size="sm"
                onClick={() => void actions.handleRestoreFromTrash(project._id)}
              >
                Restore canvas
              </EditorButton>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (project === undefined) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-base text-text-muted">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 text-text-muted animate-spin" />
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
            <ChevronLeft className="h-3.5 w-3.5 text-text-muted group-hover:text-text-primary transition-colors" />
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
              className="text-sm font-semibold font-heading text-text-primary bg-white/[0.06] border border-white/25 rounded-lg px-2 py-0.5 outline-none min-w-[120px] max-w-[220px] md:max-w-xs"
            />
          ) : (
            <h1
              onDoubleClick={canRenameTitle ? startTitleRename : undefined}
              title={canRenameTitle ? 'Double-click to rename' : project?.name}
              className={cn(
                'text-sm font-semibold font-heading text-text-primary truncate min-w-0 max-w-[140px] sm:max-w-[220px] md:max-w-xs',
                canRenameTitle && 'cursor-text hover:text-text-secondary transition-colors'
              )}
            >
              {project?.name || 'Loading...'}
            </h1>
          )}

          {isReadOnly && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-white/[0.06] text-text-secondary shrink-0">
              <Eye className="h-3 w-3" />
              <span className="hidden md:inline">View Only</span>
            </span>
          )}
        </div>
      }
      searchSlot={
        <SearchCommandBar
          activeProjectId={project?._id}
          getCanvasGraph={getCanvasGraph}
          onJumpToNode={handleJumpToNode}
          onSelectTemplate={(template) => {
            if (isReadOnly) return
            // Only apply directly when storage is hydrated AND the canvas is
            // empty; otherwise route through the confirm dialog so an
            // unhydrated storage read cannot bypass the overwrite guard.
            if (isStorageLoaded && nodeCount === 0) {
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
              className="hidden lg:inline-flex"
              aria-label="Browse templates"
              title="Browse templates"
            >
              <LayoutTemplate className="h-4 w-4" />
            </EditorButton>
          )}
          <EditorButton
            ref={exportButtonRef}
            tone={exportMenuOpen ? 'primarySoft' : 'surface'}
            size="icon-md"
            onClick={() => setExportMenuOpen((prev) => !prev)}
            disabled={exportLoading}
            aria-expanded={exportMenuOpen}
            aria-haspopup="menu"
            aria-label="Export canvas options"
            title="Export PNG, SVG, Mermaid, or JSON"
          >
            {exportLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </EditorButton>
          <AnchoredPopup
            open={exportMenuOpen}
            onOpenChange={setExportMenuOpen}
            anchorRef={exportButtonRef}
            align="end"
            minWidth={208}
            maxWidth={224}
            role="menu"
            ariaLabel="Export canvas options"
            className="p-1.5"
          >
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => void runExport('png')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06] cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 text-text-muted" />
                <span>Export PNG ({settings.exportScale}x)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => void runExport('svg')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06] cursor-pointer"
              >
                <FileCode2 className="h-3.5 w-3.5 text-text-muted" />
                <span>Export SVG</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => void runExport('copy')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-text-muted" />
                <span>Copy PNG to Clipboard</span>
              </button>
              <div className="h-px bg-white/[0.08] my-1 mx-1.5" />
              <button
                type="button"
                role="menuitem"
                onClick={() => void runExport('mermaid')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06] cursor-pointer"
              >
                <Workflow className="h-3.5 w-3.5 text-text-muted" />
                <span>Export Mermaid (.mmd)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => void runExport('mermaid-copy')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-text-muted" />
                <span>Copy Mermaid Syntax</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => void runExport('json')}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-lg text-text-primary hover:bg-white/[0.06] cursor-pointer"
              >
                <Braces className="h-3.5 w-3.5 text-text-muted" />
                <span>Export JSON Snapshot</span>
              </button>
            </div>
          </AnchoredPopup>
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
            <Bot className={cn('h-4 w-4', aiSidebarOpen ? 'text-accent-primary-text' : 'text-text-primary')} />
          </EditorButton>
        </div>
      }
    >
      {/* Canvas + Right AI Sidebar inside the Rounded Work Box */}
      <div className="flex-1 flex overflow-hidden relative h-full">
        <div className="flex-1 relative bg-bg-base overflow-hidden">{children}</div>

        {aiSidebarMounted && (
          <AISidebar
            isOpen={aiSidebarOpen}
            onClose={() => setAiSidebarOpen(false)}
            projectId={project?._id}
            isReadOnly={isReadOnly}
          />
        )}
      </div>

      {/* Share dialog renders via ProjectDialogsComponent below, derived from
          the target project (actions.selectedProject) rather than the room. */}
      {actions.activeDialog !== null && <ProjectDialogsComponent state={actions} />}
      {templatesModalOpen && (
        <StarterTemplatesModal
          open={templatesModalOpen}
          onOpenChange={(isOpen) => {
            setTemplatesModalOpen(isOpen)
            if (!isOpen) setInitialModalTemplate(null)
          }}
          onSelectTemplate={handleSelectTemplate}
          hasExistingNodes={!isStorageLoaded || nodeCount > 0}
          initialTemplate={initialModalTemplate}
          onDismissInitialTemplate={() => setInitialModalTemplate(null)}
        />
      )}
    </EditorShell>
  )
}

export function WorkspaceShell({ children }: WorkspaceShellProps) {
  return <WorkspaceShellInner>{children}</WorkspaceShellInner>
}
