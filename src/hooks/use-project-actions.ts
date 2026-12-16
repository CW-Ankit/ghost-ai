'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Id } from '@/convex/_generated/dataModel'
import { toast } from 'sonner'
import { createRoomId } from '@/lib/utils'

export type ProjectDialogType = 'create' | 'rename' | 'delete' | 'share' | 'tags' | 'details' | null

export type ProjectStatus = 'DRAFT' | 'REVIEW' | 'ARCHIVED'

export type ProjectAccess = 'PRIVATE' | 'VIEW_ONLY'

export interface ProjectActionTarget {
  _id: string
  name: string
  roomId: string
  ownerId?: string
  publicAccess?: ProjectAccess
  canManage?: boolean
  tags?: string[]
  status?: ProjectStatus
  nodeCount?: number
  edgeCount?: number
  templateSlug?: string
  createdAt?: number
  updatedAt?: number
  trashedAt?: number
  trashExpiresAt?: number
  activeUsers?: number
  isPinned?: boolean
}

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
  const moveToTrashMutation = useMutation(api.projects.moveToTrash)
  const bulkMoveToTrashMutation = useMutation(api.projects.bulkMoveToTrash)
  const restoreFromTrashMutation = useMutation(api.projects.restoreFromTrash)
  const bulkRestoreFromTrashMutation = useMutation(api.projects.bulkRestoreFromTrash)
  const duplicateProjectMutation = useMutation(api.projects.duplicate)
  const updateTagsMutation = useMutation(api.projects.updateTags)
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

  const openTagsDialog = (project: ProjectActionTarget) => {
    setSelectedProject(project)
    setActiveDialog('tags')
  }

  const openDetailsDialog = (project: ProjectActionTarget) => {
    setSelectedProject(project)
    setActiveDialog('details')
  }

  const closeDialog = () => {
    setActiveDialog(null)
    setSelectedProject(null)
    setProjectName('')
    setSelectedTemplateSlug('')
  }

  const handleCreateProject = async (
    name: string,
    options?: { templateSlug?: string; description?: string }
  ) => {
    try {
      setIsLoading(true)
      const effectiveSlug = options?.templateSlug ?? (selectedTemplateSlug || undefined)
      const effectiveName = name.trim() || 'Untitled Project'
      const roomId = createRoomId(effectiveName)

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
      toast.success('Project renamed')
    } catch (error: unknown) {
      console.error('Error renaming project:', error)
      toast.error(getErrorMessage(error, 'Could not rename project'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleMoveToTrash = async (id: string, roomId?: string) => {
    try {
      setIsLoading(true)
      await moveToTrashMutation({
        projectId: id as Id<'projects'>,
      })
      toast.success('Moved to Trash (kept for 7 days)')
      if (roomId) {
        const segments = pathname.split('/').filter(Boolean)
        if (segments.includes(roomId)) {
          router.push('/editor')
          return
        }
      }
      closeDialog()
    } catch (error: unknown) {
      console.error('Error moving project to trash:', error)
      toast.error(getErrorMessage(error, 'Could not move project to Trash'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleRestoreFromTrash = async (id: string) => {
    try {
      setIsLoading(true)
      await restoreFromTrashMutation({
        projectId: id as Id<'projects'>,
      })
      toast.success('Project restored')
    } catch (error: unknown) {
      console.error('Error restoring project:', error)
      toast.error(getErrorMessage(error, 'Could not restore project'))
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
      toast.success('Project permanently deleted')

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

  const handleDuplicateProject = async (project: ProjectActionTarget) => {
    try {
      setIsLoading(true)
      const copyName = `${project.name} (Copy)`
      const roomId = createRoomId(copyName)
      await duplicateProjectMutation({
        projectId: project._id as Id<'projects'>,
        roomId,
        name: copyName,
      })
      toast.success(`Duplicated "${project.name}"`)
    } catch (error: unknown) {
      console.error('Error duplicating project:', error)
      toast.error(getErrorMessage(error, 'Could not duplicate project'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpdateTags = async (id: string, tags: string[]) => {
    try {
      setIsLoading(true)
      await updateTagsMutation({
        projectId: id as Id<'projects'>,
        tags,
      })
      closeDialog()
      toast.success('Tags updated')
    } catch (error: unknown) {
      console.error('Error updating tags:', error)
      toast.error(getErrorMessage(error, 'Could not update tags'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleTogglePin = async (id: string) => {
    try {
      const result = await togglePinProject({
        projectId: id as Id<'projects'>,
      })
      toast.success(result?.pinned ? 'Pinned to top' : 'Unpinned')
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
      const label = status === 'ARCHIVED' ? 'Archived' : 'Updated'
      toast.success(`${label} ${processed ?? projectIds.length} project(s)`)
    } catch (error: unknown) {
      console.error('Error bulk updating status:', error)
      toast.error(getErrorMessage(error, 'Could not update projects'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleBulkMoveToTrash = async (projectIds: string[]) => {
    if (projectIds.length === 0) return
    setIsLoading(true)
    try {
      const result = await bulkMoveToTrashMutation({
        projectIds: projectIds as Id<'projects'>[],
      })
      const processed = (result as BulkResult | null)?.processed
      toast.success(`Moved ${processed ?? projectIds.length} project(s) to Trash`)
    } catch (error: unknown) {
      console.error('Error moving projects to trash:', error)
      toast.error(getErrorMessage(error, 'Could not move projects to Trash'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleBulkRestoreFromTrash = async (projectIds: string[]) => {
    if (projectIds.length === 0) return
    setIsLoading(true)
    try {
      const result = await bulkRestoreFromTrashMutation({
        projectIds: projectIds as Id<'projects'>[],
      })
      const processed = (result as BulkResult | null)?.processed
      toast.success(`Restored ${processed ?? projectIds.length} project(s)`)
    } catch (error: unknown) {
      console.error('Error restoring projects:', error)
      toast.error(getErrorMessage(error, 'Could not restore projects'))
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
      toast.success(`Permanently deleted ${processed ?? projectIds.length} project(s)`)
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
      toast.success(
        status === 'ARCHIVED'
          ? 'Moved to Archive'
          : status === 'DRAFT'
            ? 'Moved to Draft'
            : 'Marked for Review'
      )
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
    openTagsDialog,
    openDetailsDialog,
    closeDialog,
    handleCreateProject,
    handleRenameProject,
    handleMoveToTrash,
    handleRestoreFromTrash,
    handleDeleteProject,
    handleDuplicateProject,
    handleUpdateTags,
    handleTogglePin,
    handleBulkUpdateStatus,
    handleBulkMoveToTrash,
    handleBulkRestoreFromTrash,
    handleBulkDelete,
    handleUpdateStatus,
  }
}
