'use client'

import React, { useMemo, useState } from 'react'
import { LayoutTemplate, Plus } from 'lucide-react'
import { EditorButton } from '@/components/editor/editor-button'
import { EditorShell } from '@/components/editor/editor-shell'
import { ProjectDashboard } from '@/components/editor/project-dashboard'
import { ProjectDialogsComponent } from '@/components/editor/project-dialogs'
import { SearchCommandBar } from '@/components/editor/search-command-bar'
import { StarterTemplatesModal } from '@/components/editor/starter-templates-modal'
import { Logo } from '@/components/ui/logo'
import type { QuickActionItem } from '@/lib/search-engine'
import type { CanvasTemplate } from '@/lib/templates'
import { useProjectActions } from '../../hooks/use-project-actions'

type SortOption = 'recent' | 'oldest' | 'name-asc' | 'name-desc'

export function EditorLayout() {
  const projectActions = useProjectActions()

  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('recent')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [templatesOpen, setTemplatesOpen] = useState(false)

  const quickActions: QuickActionItem[] = useMemo(
    () => [
      {
        id: 'new-project',
        label: 'Start a New Blueprint',
        description: 'Create a project',
        keywords: ['create', 'new', 'project', 'blueprint'],
      },
      {
        id: 'browse-templates',
        label: 'Browse Starter Blueprints',
        description: 'Create a project from a template',
        keywords: ['templates', 'blueprints', 'starter'],
      },
      {
        id: 'view-grid',
        label: 'Switch to Grid View',
        description: 'Show projects as cards',
        keywords: ['grid', 'cards', 'layout'],
      },
      {
        id: 'view-list',
        label: 'Switch to List View',
        description: 'Show projects as a list',
        keywords: ['list', 'table', 'rows'],
      },
    ],
    []
  )

  const handleQuickAction = (actionId: string) => {
    if (actionId === 'new-project') projectActions.openCreateDialog()
    if (actionId === 'browse-templates') setTemplatesOpen(true)
    if (actionId === 'view-grid') setViewMode('grid')
    if (actionId === 'view-list') setViewMode('list')
  }

  const handleCreateFromTemplate = async (template: CanvasTemplate) => {
    await projectActions.handleCreateProject(template.name, {
      templateSlug: template.slug,
      description: template.description,
    })
  }

  return (
    <EditorShell
      defaultDesktopSidebarOpen={true}
      actions={projectActions}
      searchQuery={searchQuery}
      sortBy={sortBy}
      locationSlot={
        <div className="flex items-center gap-2 min-w-0">
          <Logo className="text-[#7ecbd4] shrink-0" size={20} />
          <span className="text-sm font-semibold font-heading text-text-primary truncate">
            Projects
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
            className="hover:text-accent-primary"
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
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        sortBy={sortBy}
        setSortBy={setSortBy}
        viewMode={viewMode}
        setViewMode={setViewMode}
        actions={projectActions}
      />
      <ProjectDialogsComponent state={projectActions} />
      <StarterTemplatesModal
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        onSelectTemplate={handleCreateFromTemplate}
        mode="create"
      />
    </EditorShell>
  )
}
