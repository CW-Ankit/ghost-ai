'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Id } from '@/convex/_generated/dataModel'
import { toast } from 'sonner'

export type ProjectDialogType = 'create' | 'rename' | 'delete' | 'share' | null

export type ProjectStatus = 'DRAFT' | 'REVIEW' | 'ARCHIVED'

export type ProjectAccess = 'PRIVATE' | 'VIEW_ONLY'

// Minimal shape every caller passes when opening a dialog. Callers usually
// pass richer Convex project docs (which always carry these extra fields),
// and the ShareDialog needs them to act on the TARGET project.
export interface ProjectActionTarget {
  _id: string
  name: string
  roomId: string
  ownerId?: string
  publicAccess?: ProjectAccess
  canManage?: boolean
}

// Bulk mutations return { processed, skipped } from the backend; tolerate
// older payloads that return a plain boolean.
interface BulkResult {
  processed?: number
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

export function useProjectActions() {
  const router = useRouter()
  const pathname = usePathname()

  const createProject = useMutation(api.projects.create)
  const renameProject = useMutation(api.projects.rename)
  const removeProject = useMutation(api.projects.remove)
  const togglePinProject = useMutation(api.projects.togglePin)
  const bulkUpdateStatus = useMutation(api.projects.bulkUpdateStatus)
  const bulkDelete = useMutation(api.projects.bulkDelete)
  const updateStatus = useMutation(api.projects.updateStatus)

  const [activeDialog, setActiveDialog] = useState<ProjectDialogType>(null)
  const [isLoading, setIsLoading] = useState(false)

  // Form state
  const [projectName, setProjectName] = useState('')
  const [selectedTemplateSlug, setSelectedTemplateSlug] = useState<string>('')
  const [selectedProject, setSelectedProject] = useState<ProjectActionTarget | null>(null)

  const openCreateDialog = (templateSlug?: string) => {
    setProjectName('')
    setSelectedTemplateSlug(typeof templateSlug === 'string' ? templateSlug : '')
    setSelectedProject(null)
    setActiveDialog('create')
  }

  const openRenameDialog = (project: ProjectActionTarget) => {
    setSelectedProject(project)
    setProjectName(project.name)
    setActiveDialog('rename')
  }

  const openDeleteDialog = (project: ProjectActionTarget) => {
    setSelectedProject(project)
    setActiveDialog('delete')
  }

  const openShareDialog = (project: ProjectActionTarget) => {
    setSelectedProject(project)
    setActiveDialog('share')
  }

  const closeDialog = () => {
    setActiveDialog(null)
    setSelectedProject(null)
    setProjectName('')
    setSelectedTemplateSlug('')
  }

  const slugify = (text: string) => {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  const generateShortId = () => {
    return Math.random().toString(36).substring(2, 7)
  }

  const handleCreateProject = async (
    name: string,
    options?: { templateSlug?: string; description?: string }
  ) => {
    try {
      setIsLoading(true)
      const effectiveSlug = options?.templateSlug ?? (selectedTemplateSlug || undefined)
      const effectiveName = name.trim() || 'Untitled Project'
      const slug = slugify(effectiveName) || 'blueprint'
      const suffix = generateShortId()
      const roomId = `${slug}-${suffix}`

      await createProject({
        name: effectiveName,
        roomId,
        description: options?.description ?? '',
        ...(effectiveSlug ? { templateSlug: effectiveSlug } : {}),
      })

      closeDialog()
      router.push(`/editor/${roomId}`)
    } catch (error: unknown) {
      console.error('Error creating project:', error)
      toast.error(getErrorMessage(error, 'Could not create project'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleRenameProject = async (id: string, newName: string) => {
    try {
      setIsLoading(true)
      await renameProject({
        projectId: id as Id<'projects'>,
        name: newName,
      })
      closeDialog()
    } catch (error: unknown) {
      console.error('Error renaming project:', error)
      toast.error(getErrorMessage(error, 'Could not rename project'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteProject = async (id: string, roomId: string) => {
    try {
      setIsLoading(true)
      await removeProject({
        projectId: id as Id<'projects'>,
      })

      const segments = pathname.split('/').filter(Boolean)
      if (segments.includes(roomId)) {
        router.push('/editor')
      } else {
        closeDialog()
      }
    } catch (error: unknown) {
      console.error('Error deleting project:', error)
      toast.error(getErrorMessage(error, 'Could not delete project'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleTogglePin = async (id: string) => {
    try {
      await togglePinProject({
        projectId: id as Id<'projects'>,
      })
    } catch (error: unknown) {
      console.error('Error toggling pin:', error)
      toast.error(getErrorMessage(error, 'Could not update pin'))
    }
  }

  const handleBulkUpdateStatus = async (projectIds: string[], status: ProjectStatus) => {
    if (projectIds.length === 0) return
    setIsLoading(true)
    try {
      const result = await bulkUpdateStatus({
        projectIds: projectIds as Id<'projects'>[],
        status,
      })
      const processed = (result as BulkResult | null)?.processed
      toast.success(`Updated ${processed ?? projectIds.length} projects`)
    } catch (error: unknown) {
      console.error('Error bulk updating status:', error)
      toast.error(getErrorMessage(error, 'Could not update projects'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleBulkDelete = async (projectIds: string[]) => {
    if (projectIds.length === 0) return
    setIsLoading(true)
    try {
      const result = await bulkDelete({
        projectIds: projectIds as Id<'projects'>[],
      })
      const processed = (result as BulkResult | null)?.processed
      toast.success(`Deleted ${processed ?? projectIds.length} projects`)
    } catch (error: unknown) {
      console.error('Error bulk deleting:', error)
      toast.error(getErrorMessage(error, 'Could not delete projects'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpdateStatus = async (id: string, status: ProjectStatus) => {
    try {
      setIsLoading(true)
      await updateStatus({
        projectId: id as Id<'projects'>,
        status,
      })
      toast.success(`Project status updated to ${status}`)
    } catch (error: unknown) {
      console.error('Error updating status:', error)
      toast.error(getErrorMessage(error, 'Could not update project'))
    } finally {
      setIsLoading(false)
    }
  }

  return {
    activeDialog,
    isLoading,
    projectName,
    setProjectName,
    selectedTemplateSlug,
    setSelectedTemplateSlug,
    selectedProject,
    openCreateDialog,
    openRenameDialog,
    openDeleteDialog,
    openShareDialog,
    closeDialog,
    handleCreateProject,
    handleRenameProject,
    handleDeleteProject,
    handleTogglePin,
    handleBulkUpdateStatus,
    handleBulkDelete,
    handleUpdateStatus,
    slugify,
    generateShortId,
  }
}
