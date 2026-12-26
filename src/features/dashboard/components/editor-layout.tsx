'use client'

import React, { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { LayoutTemplate, Plus } from 'lucide-react'
import { EditorButton } from '@/components/ui/editor-button'
import { EditorShell, type WorkspaceCollectionView } from './editor-shell'
import { ProjectDashboard } from './project-dashboard'
import { SearchCommandBar } from './search-command-bar'
import { Logo } from '@/components/ui/logo'
import type { QuickActionItem } from '@/lib/search/search-engine'
import type { CanvasTemplate } from '@/lib/templates'
import { useProjectActions } from '@/hooks/use-project-actions'

const ProjectDialogsComponent = dynamic(
  () => import('./project-dialogs').then((m) => m.ProjectDialogsComponent),
  { ssr: false }
)

const StarterTemplatesModal = dynamic(
  () => import('./templates-modal').then((m) => m.StarterTemplatesModal),
  { ssr: false }
)

type SortOption = 'recent' | 'oldest' | 'name-asc' | 'name-desc'

function parseViewParam(search: string): WorkspaceCollectionView {
  const param = new URLSearchParams(search).get('view')
  if (param === 'archive' || param === 'trash') return param
  return 'active'
}

export function EditorLayout() {
  const projectActions = useProjectActions()

  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('recent')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [collectionView, setCollectionView] = useState<WorkspaceCollectionView>('active')
  const [templatesOpen, setTemplatesOpen] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const next = parseViewParam(window.location.search)
    if (next !== 'active') {
      queueMicrotask(() => setCollectionView(next))
    }
  }, [])

  const handleSelectCollectionView = (next: WorkspaceCollectionView) => {
    setCollectionView(next)
    if (typeof window !== 'undefined') {
      const url = next === 'active' ? '/editor' : `/editor?view=${next}`
      window.history.replaceState(null, '', url)
    }
  }

  const quickActions: QuickActionItem[] = useMemo(
    () => [
      {
        id: 'new-project',
        label: 'New project',
        description: 'Start from a blank canvas',
        keywords: ['create', 'new', 'project', 'blueprint'],
      },
      {
        id: 'browse-templates',
        label: 'Browse templates',
        description: 'Start from a prebuilt architecture',
        keywords: ['templates', 'blueprints', 'starter'],
      },
      {
        id: 'view-archive',
        label: 'Open archive',
        description: 'View archived projects',
        keywords: ['archive', 'archived', 'restore'],
      },
      {
        id: 'view-trash',
        label: 'Open trash',
        description: 'Restore or delete trashed projects',
        keywords: ['trash', 'deleted', 'recover'],
      },
      {
        id: 'view-grid',
        label: 'Switch to grid view',
        description: 'Show projects as cards',
        keywords: ['grid', 'cards', 'layout'],
      },
      {
        id: 'view-list',
        label: 'Switch to list view',
        description: 'Show projects as a list',
        keywords: ['list', 'table', 'rows'],
      },
    ],
    []
  )

  const handleQuickAction = (actionId: string) => {
    if (actionId === 'new-project') projectActions.openCreateDialog()
    if (actionId === 'browse-templates') setTemplatesOpen(true)
    if (actionId === 'view-archive') handleSelectCollectionView('archive')
    if (actionId === 'view-trash') handleSelectCollectionView('trash')
    if (actionId === 'view-grid') setViewMode('grid')
    if (actionId === 'view-list') setViewMode('list')
  }

  const handleCreateFromTemplate = async (template: CanvasTemplate) => {
    await projectActions.handleCreateProject(template.name, {
      templateSlug: template.slug,
      description: template.description,
    })
  }

  const locationTitle =
    collectionView === 'archive'
      ? 'Archive'
      : collectionView === 'trash'
        ? 'Trash'
        : 'Projects'

  return (
    <EditorShell
      defaultDesktopSidebarOpen={true}
      actions={projectActions}
      searchQuery={searchQuery}
      sortBy={sortBy}
      collectionView={collectionView}
      onSelectCollectionView={handleSelectCollectionView}
      locationSlot={
        <div className="flex items-center gap-2 min-w-0">
          <Logo className="text-accent-primary-text shrink-0" size={20} />
          <span className="text-sm font-semibold font-heading text-text-primary truncate hidden sm:inline">
            {locationTitle}
          </span>
        </div>
      }
      searchSlot={
        <SearchCommandBar
          value={searchQuery}
          onValueChange={setSearchQuery}
          quickActions={quickActions}
          onRunQuickAction={handleQuickAction}
          onSelectTemplate={(template) => projectActions.openCreateDialog(template.slug)}
          placeholder="Search projects, nodes, and templates..."
        />
      }
      actionsSlot={
        <div className="flex items-center gap-2">
          <EditorButton
            tone="surface"
            size="icon-md"
            onClick={() => setTemplatesOpen(true)}
            aria-label="Browse templates"
            title="Browse templates"
            className="hidden lg:inline-flex hover:text-accent-primary-text"
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
          </EditorButton>

          <EditorButton
            tone="primary"
            size="icon-md"
            onClick={() => projectActions.openCreateDialog()}
            aria-label="New project"
            title="New project"
          >
            <Plus className="h-3.5 w-3.5" />
          </EditorButton>
        </div>
      }
    >
      <ProjectDashboard
        onNewProject={() => projectActions.openCreateDialog()}
        onBrowseTemplates={() => setTemplatesOpen(true)}
        onSelectTemplate={(template) => projectActions.openCreateDialog(template.slug)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        sortBy={sortBy}
        setSortBy={setSortBy}
        viewMode={viewMode}
        setViewMode={setViewMode}
        collectionView={collectionView}
        onChangeCollectionView={handleSelectCollectionView}
        actions={projectActions}
      />
      {projectActions.activeDialog !== null && (
        <ProjectDialogsComponent state={projectActions} />
      )}
      {templatesOpen && (
        <StarterTemplatesModal
          open={templatesOpen}
          onOpenChange={setTemplatesOpen}
          onSelectTemplate={handleCreateFromTemplate}
          mode="create"
        />
      )}
    </EditorShell>
  )
}
