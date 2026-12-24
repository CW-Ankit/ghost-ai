'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useOrganizationList } from '@clerk/nextjs'
import { Bell, Building2, Check, CheckCheck, Inbox, Loader2, X } from 'lucide-react'
import { useMutation, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { toast } from 'sonner'
import { api } from '@/convex/_generated/api'
import type { Id } from '@/convex/_generated/dataModel'
import { Skeleton } from '@/components/layouts/loading-skeleton'
import { EditorButton } from '@/components/ui/editor-button'
import { cn } from '@/lib/utils'

type NotificationsData = FunctionReturnType<typeof api.notifications.listMine>

interface NotificationsPanelProps {
  isOpen: boolean
  onClose: () => void
  data?: NotificationsData
}

function formatNotificationTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp)
}

export function NotificationsPanel({ isOpen, onClose, data: propData }: NotificationsPanelProps) {
  const router = useRouter()
  const queriedData = useQuery(
    api.notifications.listMine,
    propData === undefined ? {} : 'skip'
  )
  const data = propData ?? queriedData
  const convexOrgInvites = useQuery(api.orgInvites.listMinePending)
  const markRead = useMutation(api.notifications.markRead)
  const markAllRead = useMutation(api.notifications.markAllRead)
  const { setActive, userMemberships, userInvitations } = useOrganizationList({
    userMemberships: { infinite: true },
    userInvitations: { infinite: true },
  })
  const [joiningNotifId, setJoiningNotifId] = useState<string | null>(null)

  const notifications = data?.notifications ?? []
  const pendingOrgInvites = (userInvitations.data || []).filter((inv) => inv.status === 'pending')
  const pendingConvexInvites = convexOrgInvites ?? []

  const handleAcceptOrgInvite = async (
    notificationId: Id<'notifications'>,
    orgId?: string
  ) => {
    const clerkInvite = orgId
      ? pendingOrgInvites.find((inv) => inv.publicOrganizationData?.id === orgId)
      : pendingOrgInvites[0]

    if (clerkInvite) {
      setJoiningNotifId(notificationId)
      try {
        await clerkInvite.accept()
        await userMemberships.revalidate?.()
        await userInvitations.revalidate?.()
        if (setActive && clerkInvite.publicOrganizationData?.id) {
          await setActive({ organization: clerkInvite.publicOrganizationData.id })
        }
        await markRead({ notificationId }).catch(() => {})
        toast.success(`Joined ${clerkInvite.publicOrganizationData?.name || 'workspace'}`)
        onClose()
        router.push('/editor')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not accept invitation')
      } finally {
        setJoiningNotifId(null)
      }
      return
    }

    const convexInvite = orgId
      ? pendingConvexInvites.find((inv) => inv.orgId === orgId)
      : pendingConvexInvites[0]

    if (convexInvite) {
      setJoiningNotifId(notificationId)
      try {
        const res = await fetch('/api/organizations/invites/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inviteId: convexInvite._id }),
        })
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string
          orgId?: string
          orgName?: string
        }
        if (!res.ok) {
          toast.error(payload.error || 'Could not accept invitation')
          return
        }
        await userMemberships.revalidate?.()
        if (setActive && payload.orgId) {
          await setActive({ organization: payload.orgId })
        }
        await markRead({ notificationId }).catch(() => {})
        toast.success(`Joined ${payload.orgName || convexInvite.orgName}`)
        onClose()
        router.push('/editor')
      } catch {
        toast.error('Could not accept invitation')
      } finally {
        setJoiningNotifId(null)
      }
      return
    }

    await markRead({ notificationId }).catch(() => {})
    if (orgId && setActive) {
      const alreadyMember = (userMemberships.data || []).some(
        (m) => m.organization.id === orgId
      )
      if (alreadyMember) {
        await setActive({ organization: orgId })
        onClose()
        router.push('/editor')
        return
      }
    }
    toast.info('This workspace invitation is no longer pending.')
  }

  return (
    <>
      <button
        type="button"
        aria-label="Close notifications"
        aria-hidden={!isOpen}
        onClick={onClose}
        inert={!isOpen ? true : undefined}
        className={cn(
          'absolute inset-0 z-40 cursor-default bg-black/55 backdrop-blur-sm transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:hidden',
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
      />
      <aside
        id="editor-notifications"
        aria-label="Notifications"
        aria-hidden={!isOpen}
        inert={!isOpen ? true : undefined}
        className={cn(
          'absolute bottom-0 right-0 top-0 z-50 flex w-[min(390px,calc(100%-20px))] flex-col overflow-hidden rounded-2xl bg-shell/[0.98] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.88)] backdrop-blur-2xl transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:relative lg:bottom-auto lg:right-auto lg:top-auto lg:z-auto lg:h-full lg:w-[350px] lg:shrink-0 lg:rounded-none lg:bg-transparent lg:shadow-none lg:backdrop-blur-none lg:transition-[width,opacity,transform,margin] lg:duration-300',
          isOpen
            ? 'translate-x-0 opacity-100 pointer-events-auto lg:ml-3 lg:w-[350px]'
            : 'translate-x-[calc(100%+1rem)] opacity-0 pointer-events-none lg:ml-0 lg:w-0 lg:translate-x-4'
        )}
      >
        <div className="flex h-full w-full flex-col lg:w-[350px] lg:pl-3">
          <div className="flex h-14 shrink-0 items-center justify-between px-4 lg:px-2">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-text-secondary" />
              <h2 className="text-sm font-semibold text-text-primary">Notifications</h2>
              {(data?.unreadCount ?? 0) > 0 && (
                <span className="text-xs text-text-muted tabular-nums">{data?.unreadCount} unread</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {(data?.unreadCount ?? 0) > 0 && (
                <EditorButton
                  tone="ghost3d"
                  size="icon-sm"
                  aria-label="Mark all notifications as read"
                  title="Mark all as read"
                  onClick={() => void markAllRead({})}
                >
                  <CheckCheck className="h-4 w-4" />
                </EditorButton>
              )}
              <EditorButton tone="ghost3d" size="icon-sm" aria-label="Close notifications" onClick={onClose}>
                <X className="h-4 w-4" />
              </EditorButton>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2 lg:px-0">
            {data === undefined ? (
              <div className="space-y-1.5 px-1">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 rounded-xl px-3 py-3">
                    <Skeleton className="mt-1.5 h-2 w-2 shrink-0 rounded-sm" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-2/3 rounded-md" />
                      <Skeleton className="h-3 w-full rounded-md" />
                      <Skeleton className="h-2.5 w-1/3 rounded-md" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <Inbox className="mb-3 h-7 w-7 text-text-muted" />
                <p className="text-sm font-medium text-text-primary">No notifications</p>
                <p className="mt-1 text-xs text-text-muted">Invites and AI updates appear here.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {notifications.map((notification) => {
                  const isOrgInvite = notification.type === 'organization_invited'
                  const matchingPendingInvite =
                    isOrgInvite && notification.orgId
                      ? pendingOrgInvites.find(
                          (inv) => inv.publicOrganizationData?.id === notification.orgId
                        ) ??
                        pendingConvexInvites.find((inv) => inv.orgId === notification.orgId)
                      : undefined

                  const content = (
                    <>
                      <span
                        className={cn(
                          'mt-1.5 h-2 w-2 shrink-0 rounded-sm',
                          notification.readAt ? 'bg-transparent' : 'bg-accent-primary'
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
                          {isOrgInvite && <Building2 className="h-3.5 w-3.5 text-accent-primary-text shrink-0" />}
                          <span className="truncate">{notification.title}</span>
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-text-secondary">
                          {notification.message}
                        </span>
                        <span className="mt-2 block text-[11px] text-text-muted">
                          {formatNotificationTime(notification.createdAt)}
                        </span>
                      </span>
                    </>
                  )
                  const onOpen = () => {
                    if (!notification.readAt) {
                      void markRead({ notificationId: notification._id as Id<'notifications'> })
                    }
                    onClose()
                  }

                  return (
                    <li key={notification._id}>
                      {notification.roomId ? (
                        <Link
                          href={`/editor/${notification.roomId}`}
                          onClick={onOpen}
                          className={cn(
                            'flex gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-white/[0.06]',
                            !notification.readAt && 'bg-white/[0.025]'
                          )}
                        >
                          {content}
                        </Link>
                      ) : (
                        <div
                          role={!notification.readAt ? 'button' : undefined}
                          tabIndex={!notification.readAt ? 0 : undefined}
                          onClick={
                            !notification.readAt
                              ? () => void markRead({ notificationId: notification._id })
                              : undefined
                          }
                          onKeyDown={
                            !notification.readAt
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault()
                                    void markRead({ notificationId: notification._id })
                                  }
                                }
                              : undefined
                          }
                          className={cn(
                            'flex flex-col gap-2 rounded-xl px-3 py-3 transition-colors',
                            !notification.readAt &&
                              'bg-white/[0.025] hover:bg-white/[0.06] cursor-pointer'
                          )}
                        >
                          <div className="flex gap-3">
                            {content}
                            {!notification.readAt && (
                              <button
                                type="button"
                                aria-label="Mark notification as read"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  void markRead({ notificationId: notification._id })
                                }}
                                className="h-fit rounded-lg p-1.5 text-text-muted transition-colors hover:bg-white/[0.08] hover:text-text-primary cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          {isOrgInvite && matchingPendingInvite && (
                            <div className="pl-5" onClick={(e) => e.stopPropagation()}>
                              <EditorButton
                                type="button"
                                tone="primarySoft"
                                size="xs"
                                disabled={joiningNotifId === notification._id}
                                onClick={() =>
                                  void handleAcceptOrgInvite(notification._id, notification.orgId)
                                }
                                className="h-7 px-3 text-xs"
                              >
                                {joiningNotifId === notification._id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  'Accept & Join'
                                )}
                              </EditorButton>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </>
  )
}
