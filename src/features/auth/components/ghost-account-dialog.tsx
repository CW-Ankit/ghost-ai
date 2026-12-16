'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useClerk, useSession, useUser } from '@clerk/nextjs'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Loader2,
  Mail,
  Plus,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { EditorButton } from '@/components/ui/editor-button'
import { cn, formatRelativeTime } from '@/lib/utils'
import {
  extractClerkError,
  GhostAvatar,
  ghostAuthInputClass,
  OAuthProviderIcon,
} from './ghost-clerk-shared'
import {
  SettingsGroup,
  SettingsModalShell,
  type SettingsNavItem,
  SettingsSectionHeader,
} from './settings-shell'

interface SessionActivityItem {
  id: string
  status: string
  lastActiveAt: Date
  latestActivity?: {
    browserName?: string
    browserVersion?: string
    deviceType?: string
    ipAddress?: string
    city?: string
    country?: string
    isMobile?: boolean
  }
  revoke: () => Promise<unknown>
}

export type AccountTabId = 'profile' | 'security'

export interface GhostAccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: AccountTabId | 'sessions'
}

const ACCOUNT_NAV_ITEMS: ReadonlyArray<SettingsNavItem<AccountTabId>> = [
  { id: 'profile', label: 'Profile & sign-in', icon: UserIcon },
  { id: 'security', label: 'Security & devices', icon: Shield },
]

function normalizeAccountTab(tab: AccountTabId | 'sessions'): AccountTabId {
  return tab === 'sessions' ? 'security' : tab
}

export function GhostAccountDialog({
  open,
  onOpenChange,
  initialTab = 'profile',
}: GhostAccountDialogProps) {
  const router = useRouter()
  const { user, isLoaded } = useUser()
  const { session: activeSession } = useSession()
  const clerk = useClerk()

  const [activeTab, setActiveTab] = useState<AccountTabId>(() => normalizeAccountTab(initialTab))

  // Profile form state
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [updatingAvatar, setUpdatingAvatar] = useState(false)

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [signOutOthers, setSignOutOthers] = useState(true)
  const [savingPassword, setSavingPassword] = useState(false)

  // Sessions state
  const [sessions, setSessions] = useState<SessionActivityItem[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  // Delete confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const firstNameId = useId()
  const lastNameId = useId()
  const currentPwId = useId()
  const newPwId = useId()
  const signOutOthersId = useId()

  useEffect(() => {
    if (!open || !user) return
    const frame = requestAnimationFrame(() => {
      setActiveTab(normalizeAccountTab(initialTab))
      setFirstName(user.firstName || '')
      setLastName(user.lastName || '')
      setShowDeleteConfirm(false)
    })
    return () => cancelAnimationFrame(frame)
  }, [open, initialTab, user])

  useEffect(() => {
    if (!open || activeTab !== 'security' || !user) return
    let active = true
    const loadSessions = async () => {
      setLoadingSessions(true)
      try {
        const list = await user.getSessions()
        if (active) setSessions(list as SessionActivityItem[])
      } catch {
        if (active) toast.error('Could not load active devices')
      } finally {
        if (active) setLoadingSessions(false)
      }
    }
    const timer = setTimeout(() => {
      void loadSessions()
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [open, activeTab, user])

  if (!isLoaded || !user) return null

  const displayName = user.fullName || user.username || 'Account'
  const primaryEmail = user.primaryEmailAddress?.emailAddress || 'No primary email'
  const isProfileDirty =
    firstName.trim() !== (user.firstName || '') || lastName.trim() !== (user.lastName || '')

  const handleOpenClerkProfile = () => {
    onOpenChange(false)
    clerk.openUserProfile()
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isProfileDirty) return
    setSavingProfile(true)
    try {
      await user.update({
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
      })
      toast.success('Profile updated')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not update profile'))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUpdatingAvatar(true)
    try {
      await user.setProfileImage({ file })
      toast.success('Profile photo updated')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not upload photo'))
    } finally {
      setUpdatingAvatar(false)
    }
  }

  const handleRemoveAvatar = async () => {
    setUpdatingAvatar(true)
    try {
      await user.setProfileImage({ file: null })
      toast.success('Profile photo removed')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not remove photo'))
    } finally {
      setUpdatingAvatar(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPassword.trim()) return
    setSavingPassword(true)
    try {
      await user.updatePassword({
        currentPassword: user.passwordEnabled ? currentPassword : undefined,
        newPassword,
        signOutOfOtherSessions: signOutOthers,
      })
      setCurrentPassword('')
      setNewPassword('')
      toast.success('Password updated')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not update password'))
    } finally {
      setSavingPassword(false)
    }
  }

  const handleRevokeSession = async (sessionId: string) => {
    const target = sessions.find((s) => s.id === sessionId)
    if (!target) return
    setRevokingId(sessionId)
    try {
      await target.revoke()
      setSessions((prev) => prev.filter((s) => s.id !== sessionId))
      toast.success('Device signed out')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not sign out device'))
    } finally {
      setRevokingId(null)
    }
  }

  const handleDeleteAccount = async () => {
    setDeletingAccount(true)
    try {
      await user.delete()
      toast.success('Account deleted')
      onOpenChange(false)
      router.replace('/')
    } catch (err) {
      toast.error(extractClerkError(err, 'Could not delete account'))
    } finally {
      setDeletingAccount(false)
    }
  }

  return (
    <SettingsModalShell
      open={open}
      onOpenChange={onOpenChange}
      title="Account"
      subtitle="Identity, sign-in & security"
      navLabel="Account settings"
      navItems={ACCOUNT_NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      maxWidthClassName="sm:max-w-[780px]"
      sidebarFooter={
        <div className="flex items-center gap-2.5">
          <GhostAvatar
            imageUrl={user.imageUrl}
            hasImage={user.hasImage}
            name={displayName}
            size="xs"
            shape="circle"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-text-primary">{displayName}</div>
            <div className="truncate text-[10px] text-text-muted">{primaryEmail}</div>
          </div>
        </div>
      }
    >
      {activeTab === 'profile' && (
        <>
          <SettingsSectionHeader
            title="Profile & sign-in"
            description="Manage your name, photo, email addresses, and linked providers."
          />

          <SettingsGroup title="Identity">
            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <GhostAvatar
                  imageUrl={user.imageUrl}
                  hasImage={user.hasImage}
                  name={displayName}
                  size="lg"
                  shape="circle"
                  className="ring-2 ring-accent-primary/30"
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-text-primary">Avatar</div>
                  <div className="text-[11px] text-text-muted">
                    Visible on collaborative cursors and comments.
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <EditorButton
                  type="button"
                  tone="socket"
                  size="xs"
                  disabled={updatingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {updatingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>Upload</span>
                </EditorButton>
                {user.hasImage && (
                  <EditorButton
                    type="button"
                    tone="ghost3d"
                    size="icon-sm"
                    disabled={updatingAvatar}
                    aria-label="Remove profile photo"
                    title="Remove photo"
                    onClick={handleRemoveAvatar}
                    className="text-text-muted hover:text-state-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </EditorButton>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 p-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor={firstNameId} className="text-xs font-medium text-text-secondary">
                    First name
                  </label>
                  <input
                    id={firstNameId}
                    type="text"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First name"
                    className={ghostAuthInputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor={lastNameId} className="text-xs font-medium text-text-secondary">
                    Last name
                  </label>
                  <input
                    id={lastNameId}
                    type="text"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className={ghostAuthInputClass}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <EditorButton
                  type="submit"
                  tone="primary"
                  size="sm"
                  disabled={savingProfile || !isProfileDirty}
                >
                  {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save name</span>
                </EditorButton>
              </div>
            </form>

            <div className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <div className="text-xs font-medium text-text-primary">Username</div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-text-muted">
                  {user.username ? `@${user.username}` : 'Not set'}
                </div>
              </div>
              <EditorButton
                type="button"
                tone="socket"
                size="xs"
                onClick={handleOpenClerkProfile}
              >
                <span>Edit</span>
              </EditorButton>
            </div>
          </SettingsGroup>

          <SettingsGroup
            title="Email addresses"
            action={
              <button
                type="button"
                onClick={handleOpenClerkProfile}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-primary hover:underline cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Add email</span>
              </button>
            }
          >
            {user.emailAddresses.map((email) => {
              const isPrimary = email.id === user.primaryEmailAddressId
              const isVerified = email.verification?.status === 'verified'
              return (
                <div
                  key={email.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    <span className="truncate text-text-primary">{email.emailAddress}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-state-success/15 px-1.5 py-0.5 text-[10px] font-medium text-state-success">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </span>
                    )}
                    {isPrimary && (
                      <span className="rounded-md bg-accent-primary-dim px-1.5 py-0.5 text-[10px] font-medium text-accent-primary">
                        Primary
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </SettingsGroup>

          <SettingsGroup
            title="Connected accounts"
            action={
              <button
                type="button"
                onClick={handleOpenClerkProfile}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent-primary hover:underline cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Connect</span>
              </button>
            }
          >
            {user.externalAccounts.length === 0 ? (
              <div className="px-4 py-3 text-xs text-text-muted">No social logins connected.</div>
            ) : (
              user.externalAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <OAuthProviderIcon strategy={`oauth_${acc.provider}`} />
                    <span className="font-medium capitalize text-text-primary">{acc.provider}</span>
                    <span className="truncate text-text-muted">
                      {acc.emailAddress || acc.username || 'Linked'}
                    </span>
                  </div>
                  <span className="rounded-md bg-bg-elevated px-1.5 py-0.5 text-[10px] font-medium text-text-secondary">
                    Connected
                  </span>
                </div>
              ))
            )}
          </SettingsGroup>
        </>
      )}

      {activeTab === 'security' && (
        <>
          <SettingsSectionHeader
            title="Security & devices"
            description="Update your password, multi-factor methods, and active sessions."
          />

          <SettingsGroup title="Password & 2FA">
            <form onSubmit={handleUpdatePassword} className="space-y-4 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-text-primary">
                <KeyRound className="h-4 w-4 text-accent-primary" />
                <span>{user.passwordEnabled ? 'Change password' : 'Set password'}</span>
              </div>

              {user.passwordEnabled && (
                <div className="space-y-1.5">
                  <label htmlFor={currentPwId} className="text-xs font-medium text-text-secondary">
                    Current password
                  </label>
                  <div className="relative">
                    <input
                      id={currentPwId}
                      type={showCurrentPw ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={cn(ghostAuthInputClass, 'pr-10')}
                      placeholder="Current password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={showCurrentPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary cursor-pointer"
                    >
                      {showCurrentPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor={newPwId} className="text-xs font-medium text-text-secondary">
                  New password
                </label>
                <div className="relative">
                  <input
                    id={newPwId}
                    type={showNewPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={cn(ghostAuthInputClass, 'pr-10')}
                    placeholder="New password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label={showNewPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor={signOutOthersId}
                  className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary"
                >
                  <input
                    id={signOutOthersId}
                    type="checkbox"
                    checked={signOutOthers}
                    onChange={(e) => setSignOutOthers(e.target.checked)}
                    className="rounded border-border-subtle bg-bg-base accent-accent-primary"
                  />
                  <span>Sign out other devices</span>
                </label>

                <EditorButton
                  type="submit"
                  tone="primary"
                  size="sm"
                  disabled={savingPassword || !newPassword.trim()}
                >
                  {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Update password</span>
                </EditorButton>
              </div>
            </form>

            <div className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-primary-dim text-accent-primary">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-text-primary">
                    Two-factor &amp; passkeys
                  </div>
                  <div className="mt-0.5 text-[11px] text-text-muted">
                    Authenticator apps, backup codes, and biometric passkeys.
                  </div>
                </div>
              </div>
              <EditorButton
                type="button"
                tone="socket"
                size="xs"
                onClick={handleOpenClerkProfile}
              >
                <span>Manage</span>
              </EditorButton>
            </div>
          </SettingsGroup>

          <SettingsGroup title="Active sessions">
            {loadingSessions ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent-primary" />
                <span>Loading devices...</span>
              </div>
            ) : sessions.length === 0 ? (
              <div className="p-4 text-center text-xs text-text-muted">
                No active sessions found.
              </div>
            ) : (
              sessions.map((s) => {
                const isCurrent = s.id === activeSession?.id
                const activity = s.latestActivity
                const DeviceIcon = activity?.isMobile ? Smartphone : Laptop
                const deviceLabel =
                  [activity?.browserName, activity?.deviceType].filter(Boolean).join(' on ') ||
                  'Web session'
                const locationLabel = [activity?.city, activity?.country, activity?.ipAddress]
                  .filter(Boolean)
                  .join(' · ')

                return (
                  <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-bg-elevated text-accent-primary">
                        <DeviceIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-medium text-text-primary">
                            {deviceLabel}
                          </span>
                          {isCurrent && (
                            <span className="rounded-md bg-accent-primary-dim px-1.5 py-0.5 text-[10px] font-medium text-accent-primary">
                              Current
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] text-text-muted">
                          {locationLabel ? `${locationLabel} · ` : ''}
                          {formatRelativeTime(s.lastActiveAt, {
                            justNowLabel: 'Active now',
                            alwaysShortDays: true,
                          })}
                        </div>
                      </div>
                    </div>

                    {!isCurrent && (
                      <EditorButton
                        type="button"
                        tone="ghost3d"
                        size="xs"
                        disabled={revokingId === s.id}
                        onClick={() => handleRevokeSession(s.id)}
                        className="shrink-0 text-state-error hover:text-state-error"
                      >
                        {revokingId === s.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          'Revoke'
                        )}
                      </EditorButton>
                    )}
                  </div>
                )
              })
            )}
          </SettingsGroup>

          <section className="rounded-2xl border border-state-error/25 bg-state-error/5 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-state-error">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Delete account</span>
                </div>
                <div className="mt-0.5 text-[11px] text-text-muted">
                  Permanently remove your account and sign-in credentials.
                </div>
              </div>

              {showDeleteConfirm ? (
                <div className="flex shrink-0 items-center gap-2">
                  <EditorButton
                    type="button"
                    tone="ghost3d"
                    size="xs"
                    onClick={() => setShowDeleteConfirm(false)}
                  >
                    Cancel
                  </EditorButton>
                  <EditorButton
                    type="button"
                    tone="destructive"
                    size="xs"
                    disabled={deletingAccount}
                    onClick={handleDeleteAccount}
                  >
                    {deletingAccount ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      'Delete permanently'
                    )}
                  </EditorButton>
                </div>
              ) : (
                <EditorButton
                  type="button"
                  tone="destructive"
                  size="xs"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="shrink-0"
                >
                  <span>Delete account</span>
                </EditorButton>
              )}
            </div>
          </section>
        </>
      )}
    </SettingsModalShell>
  )
}
