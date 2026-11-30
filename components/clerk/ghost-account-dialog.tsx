'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { useClerk, useSession, useUser } from '@clerk/nextjs'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Loader2,
  Mail,
  Palette,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  User as UserIcon,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EditorButton } from '@/components/editor/editor-button'
import {
  extractClerkError,
  GhostAvatar,
  ghostAuthInputClass,
  OAuthProviderIcon,
} from './ghost-clerk-shared'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  useAppSettings,
  GridStyle,
  CanvasTheme,
  ConnectorStyle,
  ArrowheadStyle,
  AiModelPreference,
  AiDetailLevel,
  ExportScale,
  ExportBackground,
} from '@/hooks/use-app-settings'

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

export type SettingsTabId =
  'profile' | 'security' | 'sessions' | 'canvas' | 'ai' | 'export' | 'preferences'

export interface GhostAccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: SettingsTabId
}

function formatRelativeActivity(date: Date): string {
  const diffMs = Date.now() - date.getTime()
  const mins = Math.max(0, Math.round(diffMs / 60000))
  if (mins < 2) return 'Active right now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return `${days}d ago`
}

const SHAPE_ACCENT_COLORS = [
  { name: 'Cyan', value: '#7ecbd4' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Rose', value: '#f43f5e' },
  { name: 'Sky', value: '#38bdf8' },
]

export function GhostAccountDialog({
  open,
  onOpenChange,
  initialTab = 'profile',
}: GhostAccountDialogProps) {
  const { user, isLoaded } = useUser()
  const { session: activeSession } = useSession()
  const clerk = useClerk()
  const { settings, updateSetting, batchUpdateSettings, resetSettings, clearLocalCache } =
    useAppSettings()

  // Map legacy 'sessions' tab to 'security'
  const effectiveInitialTab: SettingsTabId = initialTab === 'sessions' ? 'security' : initialTab

  const [activeTab, setActiveTab] = useState<SettingsTabId>(effectiveInitialTab)

  // Profile Form state
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [updatingAvatar, setUpdatingAvatar] = useState(false)

  // Password state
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

  // Delete account confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const firstNameId = useId()
  const lastNameId = useId()
  const currentPwId = useId()
  const newPwId = useId()

  useEffect(() => {
    if (!open || !user) return
    const frame = requestAnimationFrame(() => {
      setActiveTab(initialTab === 'sessions' ? 'security' : initialTab)
      setFirstName(user.firstName || '')
      setLastName(user.lastName || '')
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
        if (active) toast.error('Could not load active sessions')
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

  const displayName = user.fullName || user.username || 'Ghost Builder'
  const primaryEmail = user.primaryEmailAddress?.emailAddress || 'No primary email'

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await user.update({
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
      })
      toast.success('Profile updated successfully')
    } catch (err) {
      toast.error(extractClerkError(err, 'Failed to update profile'))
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
      toast.error(extractClerkError(err, 'Failed to upload profile photo'))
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
      toast.error(extractClerkError(err, 'Failed to remove photo'))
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
      toast.success('Password updated successfully')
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
      toast.success('Device session signed out')
    } catch (err) {
      toast.error(extractClerkError(err, 'Failed to revoke session'))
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
      window.location.href = '/'
    } catch (err) {
      toast.error(extractClerkError(err, 'Failed to delete account'))
    } finally {
      setDeletingAccount(false)
    }
  }

  const navItems = [
    { id: 'profile' as const, label: 'Profile', icon: UserIcon },
    { id: 'security' as const, label: 'Security & Devices', icon: Shield },
    { id: 'canvas' as const, label: 'Canvas & Collaboration', icon: Palette },
    { id: 'ai' as const, label: 'AI Architect', icon: Bot },
    { id: 'export' as const, label: 'Export & Assets', icon: Download },
    { id: 'preferences' as const, label: 'Preferences & Audio', icon: Sliders },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="sm:max-w-[820px] max-w-[820px] h-[85vh] max-h-[660px] p-0 gap-0 overflow-hidden bg-[#0c1017] border border-white/[0.08] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.9)]"
      >
        <div className="flex h-full w-full overflow-hidden">
          {/* Left Navigation Sidebar */}
          <aside className="w-56 shrink-0 border-r border-white/[0.06] bg-[#090d14] flex flex-col justify-between p-4">
            <div className="space-y-4">
              {/* Account Branding / Summary */}
              <div>
                <h2 className="text-sm font-semibold text-text-primary tracking-tight">Settings</h2>
                <p className="text-[11px] text-text-muted mt-0.5">
                  Account &amp; workspace preferences
                </p>
              </div>

              {/* Vertical Navigation Tabs */}
              <nav role="tablist" aria-label="Settings categories" className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon
                  const isActive = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(item.id)}
                      className={cn(
                        'w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-all cursor-pointer',
                        isActive
                          ? 'bg-[linear-gradient(180deg,#182d3b_0%,#10202a_100%)] text-[#7ecbd4] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_2px_8px_-2px_rgba(0,0,0,0.6)]'
                          : 'text-text-secondary hover:text-text-primary hover:bg-white/[0.04]'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-[#7ecbd4]' : 'text-text-muted'
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  )
                })}
              </nav>
            </div>

            {/* Current Signed-In Identity footer */}
            <div className="pt-3 border-t border-white/[0.06] flex items-center gap-2.5">
              <GhostAvatar
                imageUrl={user.imageUrl}
                hasImage={user.hasImage}
                name={displayName}
                size="xs"
                shape="circle"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium text-text-primary truncate">
                  {displayName}
                </div>
                <div className="text-[10px] text-text-muted truncate">{primaryEmail}</div>
              </div>
            </div>
          </aside>

          {/* Right Main Content Pane */}
          <main className="flex-1 min-w-0 h-full overflow-y-auto px-6 py-5 space-y-6">
            {/* 1. PROFILE TAB */}
            {activeTab === 'profile' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                <div>
                  <h3 className="text-base font-semibold text-text-primary">Profile Details</h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Manage your personal public identity and linked credentials.
                  </p>
                </div>

                {/* Profile Photo */}
                <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/[0.025] border border-white/[0.06] p-4">
                  <div className="flex items-center gap-3.5">
                    <GhostAvatar
                      imageUrl={user.imageUrl}
                      hasImage={user.hasImage}
                      name={displayName}
                      size="lg"
                      shape="circle"
                      className="ring-2 ring-accent-primary/30"
                    />
                    <div>
                      <div className="text-xs font-medium text-text-primary">Profile Photo</div>
                      <div className="text-[11px] text-text-muted">
                        Visible to live collaborators on canvas cursors
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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
                      <span>Update photo</span>
                    </EditorButton>
                    {user.hasImage && (
                      <EditorButton
                        type="button"
                        tone="ghost3d"
                        size="icon-sm"
                        disabled={updatingAvatar}
                        aria-label="Remove profile photo"
                        onClick={handleRemoveAvatar}
                        className="text-text-muted hover:text-state-error"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </EditorButton>
                    )}
                  </div>
                </div>

                {/* Name Form */}
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label
                        htmlFor={firstNameId}
                        className="text-[11px] font-medium uppercase tracking-wider text-text-muted"
                      >
                        First Name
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
                      <label
                        htmlFor={lastNameId}
                        className="text-[11px] font-medium uppercase tracking-wider text-text-muted"
                      >
                        Last Name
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
                    <EditorButton type="submit" tone="primary" size="sm" disabled={savingProfile}>
                      {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Save Changes</span>
                    </EditorButton>
                  </div>
                </form>

                {/* Username */}
                <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-text-primary">Username</div>
                    <div className="text-[11px] text-text-muted font-mono mt-0.5">
                      {user.username ? `@${user.username}` : 'No username set'}
                    </div>
                  </div>
                  <EditorButton
                    type="button"
                    tone="socket"
                    size="xs"
                    onClick={() => {
                      onOpenChange(false)
                      clerk.openUserProfile()
                    }}
                  >
                    <span>Update username</span>
                  </EditorButton>
                </div>

                {/* Email Addresses */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                      Email Addresses
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenChange(false)
                        clerk.openUserProfile()
                      }}
                      className="text-xs text-[#7ecbd4] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add email</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {user.emailAddresses.map((email) => {
                      const isPrimary = email.id === user.primaryEmailAddressId
                      const isVerified = email.verification?.status === 'verified'
                      return (
                        <div
                          key={email.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.025] border border-white/[0.06] px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Mail className="h-3.5 w-3.5 text-text-muted shrink-0" />
                            <span className="truncate text-text-primary">{email.emailAddress}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {isVerified && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-state-success/15 px-1.5 py-0.5 text-[10px] font-medium text-state-success">
                                <CheckCircle2 className="h-3 w-3" />
                                Verified
                              </span>
                            )}
                            {isPrimary && (
                              <span className="rounded-md bg-[#7ecbd4]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#7ecbd4]">
                                Primary
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Connected Accounts */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                      Connected Accounts
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenChange(false)
                        clerk.openUserProfile()
                      }}
                      className="text-xs text-[#7ecbd4] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Connect account</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {user.externalAccounts.length === 0 ? (
                      <div className="rounded-xl bg-white/[0.02] border border-white/[0.05] p-3 text-xs text-text-muted">
                        No external social accounts linked yet.
                      </div>
                    ) : (
                      user.externalAccounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.025] border border-white/[0.06] px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <OAuthProviderIcon strategy={`oauth_${acc.provider}`} />
                            <span className="capitalize font-medium text-text-primary">
                              {acc.provider}
                            </span>
                            <span className="text-text-muted truncate">
                              {acc.emailAddress || acc.username || 'Linked'}
                            </span>
                          </div>
                          <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-text-secondary">
                            Connected
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2. SECURITY & DEVICES TAB */}
            {activeTab === 'security' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                <div>
                  <h3 className="text-base font-semibold text-text-primary">
                    Security &amp; Devices
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Protect your account credentials and monitor active sessions.
                  </p>
                </div>

                {/* Password Form */}
                <form
                  onSubmit={handleUpdatePassword}
                  className="space-y-4 rounded-2xl bg-white/[0.025] border border-white/[0.06] p-4"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                    <KeyRound className="h-4 w-4 text-[#7ecbd4]" />
                    <span>{user.passwordEnabled ? 'Change Password' : 'Set a Password'}</span>
                  </div>

                  {user.passwordEnabled && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor={currentPwId}
                        className="text-[11px] font-medium uppercase tracking-wider text-text-muted"
                      >
                        Current Password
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
                          placeholder="Enter current password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPw((v) => !v)}
                          aria-label={showCurrentPw ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary"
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
                    <label
                      htmlFor={newPwId}
                      className="text-[11px] font-medium uppercase tracking-wider text-text-muted"
                    >
                      New Password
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
                        placeholder="Enter new password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        aria-label={showNewPw ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary"
                      >
                        {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={signOutOthers}
                      onChange={(e) => setSignOutOthers(e.target.checked)}
                      className="rounded border-white/20 bg-bg-base accent-accent-primary"
                    />
                    <span>Sign out of all other active sessions</span>
                  </label>

                  <div className="flex justify-end pt-1">
                    <EditorButton
                      type="submit"
                      tone="primary"
                      size="sm"
                      disabled={savingPassword || !newPassword}
                    >
                      {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Update Password</span>
                    </EditorButton>
                  </div>
                </form>

                {/* 2FA & Passkeys */}
                <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-xl bg-accent-primary/10 flex items-center justify-center text-[#7ecbd4]">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-text-primary">
                        Two-Factor Authentication &amp; Passkeys
                      </div>
                      <div className="text-[11px] text-text-muted">
                        Secure your account with authenticator apps or biometric passkeys
                      </div>
                    </div>
                  </div>
                  <EditorButton
                    type="button"
                    tone="socket"
                    size="xs"
                    onClick={() => {
                      onOpenChange(false)
                      clerk.openUserProfile()
                    }}
                  >
                    <span>Manage 2FA</span>
                  </EditorButton>
                </div>

                {/* Active Sessions List */}
                <div className="space-y-3">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                    Active Devices
                  </span>

                  {loadingSessions ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-xs text-text-muted">
                      <Loader2 className="h-4 w-4 animate-spin text-[#7ecbd4]" />
                      <span>Loading active devices...</span>
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] p-4 text-center text-xs text-text-muted">
                      No additional device sessions detected.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sessions.map((s) => {
                        const isCurrent = s.id === activeSession?.id
                        const activity = s.latestActivity
                        const DeviceIcon = activity?.isMobile ? Smartphone : Laptop
                        const deviceLabel =
                          [activity?.browserName, activity?.deviceType]
                            .filter(Boolean)
                            .join(' on ') || 'Web session'
                        const locationLabel = [
                          activity?.city,
                          activity?.country,
                          activity?.ipAddress,
                        ]
                          .filter(Boolean)
                          .join(' · ')

                        return (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.025] border border-white/[0.06] px-4 py-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-[#7ecbd4]">
                                <DeviceIcon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-medium text-text-primary truncate">
                                    {deviceLabel}
                                  </span>
                                  {isCurrent && (
                                    <span className="rounded-md bg-accent-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-[#7ecbd4]">
                                      This device
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-text-muted truncate">
                                  {locationLabel ? `${locationLabel} · ` : ''}
                                  {formatRelativeActivity(new Date(s.lastActiveAt))}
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
                                className="text-state-error hover:text-state-error shrink-0"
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
                      })}
                    </div>
                  )}
                </div>

                {/* Danger Zone: Delete Account */}
                <div className="pt-4 border-t border-white/[0.06]">
                  <div className="rounded-2xl border border-state-error/20 bg-state-error/5 p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-state-error flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4" />
                        <span>Delete Account</span>
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        Permanently remove your personal workspace and cloud credentials.
                      </div>
                    </div>
                    {showDeleteConfirm ? (
                      <div className="flex items-center gap-2">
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
                            'Confirm Delete'
                          )}
                        </EditorButton>
                      </div>
                    ) : (
                      <EditorButton
                        type="button"
                        tone="destructive"
                        size="xs"
                        onClick={() => setShowDeleteConfirm(true)}
                      >
                        <span>Delete account</span>
                      </EditorButton>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 3. CANVAS & COLLABORATION TAB */}
            {activeTab === 'canvas' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                <div>
                  <h3 className="text-base font-semibold text-text-primary">
                    Canvas &amp; Collaboration
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Customize peer live cursor presence, grid snapping, and visual theme.
                  </p>
                </div>

                {/* Collaboration & Live Cursors Group */}
                <div className="space-y-3">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                    Live Collaboration &amp; Cursors
                  </span>

                  <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] divide-y divide-white/[0.06]">
                    {/* Toggle: Cursor Profile Icon */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-text-primary">
                          Show Profile Avatars on Cursors
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Displays collaborator profile pictures directly on their live canvas
                          pointers.
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showCursorAvatars}
                          onChange={(e) => updateSetting('showCursorAvatars', e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                      </label>
                    </div>

                    {/* Toggle: Cursor Name Labels */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-text-primary">
                          Show Collaborator Name Tags
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Renders peer names alongside their live pointers.
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showCursorLabels}
                          onChange={(e) => updateSetting('showCursorLabels', e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                      </label>
                    </div>

                    {/* Toggle: Presence Avatars Dock */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-text-primary">
                          Canvas Presence Avatar Dock
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Displays floating avatars of active room participants in the canvas
                          corner.
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showPresenceAvatars}
                          onChange={(e) => updateSetting('showPresenceAvatars', e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Grid & Snapping Group */}
                <div className="space-y-3">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                    Grid &amp; Navigation
                  </span>

                  <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] divide-y divide-white/[0.06]">
                    {/* Snap to Grid */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-text-primary">Snap to Grid</div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Align nodes and connectors cleanly to a 15px snap matrix.
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.snapToGrid}
                          onChange={(e) => updateSetting('snapToGrid', e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                      </label>
                    </div>

                    {/* Show MiniMap */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-text-primary">Canvas MiniMap</div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Show interactive bird-eye navigation overview in bottom-right.
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.showMinimap}
                          onChange={(e) => updateSetting('showMinimap', e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                      </label>
                    </div>

                    {/* Grid Pattern */}
                    <div className="p-4 space-y-2.5">
                      <div className="text-xs font-medium text-text-primary">Grid Pattern</div>
                      <div className="grid grid-cols-4 gap-2">
                        {(['dots', 'lines', 'crosses', 'none'] as GridStyle[]).map((style) => (
                          <button
                            key={style}
                            type="button"
                            onClick={() => updateSetting('gridStyle', style)}
                            className={cn(
                              'px-3 py-2 rounded-xl text-xs font-medium capitalize border transition-all cursor-pointer text-center',
                              settings.gridStyle === style
                                ? 'bg-[#182d3b] text-[#7ecbd4] border-[#7ecbd4]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                                : 'bg-white/[0.03] text-text-secondary border-white/[0.06] hover:bg-white/[0.06]'
                            )}
                          >
                            {style}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Canvas Theme */}
                    <div className="p-4 space-y-2.5">
                      <div className="text-xs font-medium text-text-primary">Canvas Theme</div>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'obsidian' as const, label: 'Obsidian Night', color: '#080809' },
                          { id: 'blueprint' as const, label: 'Blueprint Navy', color: '#091422' },
                          { id: 'midnight' as const, label: 'Midnight Void', color: '#070b14' },
                        ].map((theme) => (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => updateSetting('canvasTheme', theme.id)}
                            className={cn(
                              'p-3 rounded-xl text-xs font-medium border text-left flex flex-col gap-1.5 transition-all cursor-pointer',
                              settings.canvasTheme === theme.id
                                ? 'border-[#7ecbd4]/50 bg-white/[0.06] text-[#7ecbd4]'
                                : 'border-white/[0.06] bg-white/[0.02] text-text-secondary hover:bg-white/[0.05]'
                            )}
                          >
                            <div
                              className="h-4 w-full rounded-md border border-white/10"
                              style={{ backgroundColor: theme.color }}
                            />
                            <span className="truncate">{theme.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Drawing & Connection Defaults */}
                <div className="space-y-3">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                    Drawing &amp; Connector Defaults
                  </span>

                  <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] divide-y divide-white/[0.06]">
                    {/* Default Connector */}
                    <div className="p-4 space-y-2.5">
                      <div className="text-xs font-medium text-text-primary">
                        Default Edge Connector
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'bezier' as const, label: 'Smooth Bezier' },
                          { id: 'straight' as const, label: 'Straight' },
                          { id: 'step' as const, label: 'Orthogonal Step' },
                        ].map((conn) => (
                          <button
                            key={conn.id}
                            type="button"
                            onClick={() => updateSetting('defaultConnectorStyle', conn.id)}
                            className={cn(
                              'px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer text-center',
                              settings.defaultConnectorStyle === conn.id
                                ? 'bg-[#182d3b] text-[#7ecbd4] border-[#7ecbd4]/40'
                                : 'bg-white/[0.03] text-text-secondary border-white/[0.06] hover:bg-white/[0.06]'
                            )}
                          >
                            {conn.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Default Arrowhead */}
                    <div className="p-4 space-y-2.5">
                      <div className="text-xs font-medium text-text-primary">Default Arrowhead</div>
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { id: 'arrow' as const, label: 'Standard' },
                          { id: 'open' as const, label: 'Open' },
                          { id: 'both' as const, label: 'Both' },
                          { id: 'none' as const, label: 'None' },
                        ].map((arrow) => (
                          <button
                            key={arrow.id}
                            type="button"
                            onClick={() => updateSetting('defaultArrowhead', arrow.id)}
                            className={cn(
                              'px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer text-center',
                              settings.defaultArrowhead === arrow.id
                                ? 'bg-[#182d3b] text-[#7ecbd4] border-[#7ecbd4]/40'
                                : 'bg-white/[0.03] text-text-secondary border-white/[0.06] hover:bg-white/[0.06]'
                            )}
                          >
                            {arrow.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Default Shape Accent Color */}
                    <div className="p-4 space-y-2.5">
                      <div className="text-xs font-medium text-text-primary">
                        Default Shape Accent
                      </div>
                      <div className="flex items-center gap-3">
                        {SHAPE_ACCENT_COLORS.map((color) => (
                          <button
                            key={color.value}
                            type="button"
                            title={color.name}
                            onClick={() => updateSetting('defaultShapeColor', color.value)}
                            className={cn(
                              'h-7 w-7 rounded-full border-2 transition-transform cursor-pointer hover:scale-110',
                              settings.defaultShapeColor === color.value
                                ? 'border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.4)]'
                                : 'border-transparent'
                            )}
                            style={{ backgroundColor: color.value }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. AI ARCHITECT TAB */}
            {activeTab === 'ai' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                <div>
                  <h3 className="text-base font-semibold text-text-primary">AI Architect</h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Configure LLM reasoning engine, detail fidelity, and diagram generation
                    behavior.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] divide-y divide-white/[0.06]">
                  {/* AI Model Selection */}
                  <div className="p-4 space-y-3">
                    <div className="text-xs font-medium text-text-primary">Reasoning Engine</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[
                        {
                          id: 'mistral-large' as const,
                          name: 'Mistral Large',
                          desc: 'Deep architecture reasoning & multi-tier systems',
                        },
                        {
                          id: 'mistral-small' as const,
                          name: 'Mistral Small',
                          desc: 'High speed generation & quick diagram edits',
                        },
                        {
                          id: 'gemini-flash' as const,
                          name: 'Gemini 2.5 Flash',
                          desc: 'Ultra-fast multimodal topology layout',
                        },
                      ].map((model) => (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => updateSetting('aiModel', model.id)}
                          className={cn(
                            'p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer',
                            settings.aiModel === model.id
                              ? 'bg-[#182d3b] border-[#7ecbd4]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                              : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.05]'
                          )}
                        >
                          <div>
                            <div
                              className={cn(
                                'text-xs font-semibold',
                                settings.aiModel === model.id
                                  ? 'text-[#7ecbd4]'
                                  : 'text-text-primary'
                              )}
                            >
                              {model.name}
                            </div>
                            <div className="text-[10px] text-text-muted mt-1 leading-normal">
                              {model.desc}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Architecture Detail Level */}
                  <div className="p-4 space-y-3">
                    <div className="text-xs font-medium text-text-primary">
                      Diagram Architecture Fidelity
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'concise' as const, label: 'Concise (Tier High-Level)' },
                        { id: 'balanced' as const, label: 'Balanced (Standard)' },
                        { id: 'comprehensive' as const, label: 'In-Depth (Microservices & DBs)' },
                      ].map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => updateSetting('aiDetailLevel', lvl.id)}
                          className={cn(
                            'px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer text-center',
                            settings.aiDetailLevel === lvl.id
                              ? 'bg-[#182d3b] text-[#7ecbd4] border-[#7ecbd4]/40'
                              : 'bg-white/[0.03] text-text-secondary border-white/[0.06] hover:bg-white/[0.06]'
                          )}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Auto-Layout After Generation */}
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-text-primary">
                        Auto-Format Graph Layout
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        Automatically arranges generated architecture nodes into hierarchical order.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.aiAutoFormat}
                        onChange={(e) => updateSetting('aiAutoFormat', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                    </label>
                  </div>

                  {/* Streaming Responses */}
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-text-primary">
                        Stream Generation in Real-Time
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        Progressively renders AI thoughts and system topology as they are produced.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.aiStreamResponse}
                        onChange={(e) => updateSetting('aiStreamResponse', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* 5. EXPORT & ASSETS TAB */}
            {activeTab === 'export' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                <div>
                  <h3 className="text-base font-semibold text-text-primary">Export &amp; Assets</h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Configure default export pixel density, background transparency, and markings.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] divide-y divide-white/[0.06]">
                  {/* Export Scale */}
                  <div className="p-4 space-y-2.5">
                    <div className="text-xs font-medium text-text-primary">
                      Default Resolution Scale
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { scale: 1 as ExportScale, label: '1x Standard', desc: 'Web & Discord' },
                        {
                          scale: 2 as ExportScale,
                          label: '2x Retina HD',
                          desc: 'Slide decks & Docs',
                        },
                        {
                          scale: 3 as ExportScale,
                          label: '3x Ultra HD',
                          desc: 'Crisp Print & Zoom',
                        },
                      ].map((item) => (
                        <button
                          key={item.scale}
                          type="button"
                          onClick={() => updateSetting('exportScale', item.scale)}
                          className={cn(
                            'p-3 rounded-xl border text-center transition-all cursor-pointer',
                            settings.exportScale === item.scale
                              ? 'bg-[#182d3b] border-[#7ecbd4]/50 text-[#7ecbd4]'
                              : 'bg-white/[0.03] border-white/[0.06] text-text-secondary hover:bg-white/[0.06]'
                          )}
                        >
                          <div className="text-xs font-semibold">{item.label}</div>
                          <div className="text-[10px] text-text-muted mt-0.5">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Export Background */}
                  <div className="p-4 space-y-2.5">
                    <div className="text-xs font-medium text-text-primary">Export Background</div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'dark' as const, label: 'Dark Canvas Theme' },
                        { id: 'transparent' as const, label: 'Transparent PNG' },
                      ].map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => updateSetting('exportBackground', bg.id)}
                          className={cn(
                            'px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer text-center',
                            settings.exportBackground === bg.id
                              ? 'bg-[#182d3b] text-[#7ecbd4] border-[#7ecbd4]/40'
                              : 'bg-white/[0.03] text-text-secondary border-white/[0.06] hover:bg-white/[0.06]'
                          )}
                        >
                          {bg.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ghost AI Watermark */}
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-text-primary">
                        Include Ghost AI Watermark
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        Adds a discrete &quot;Designed with Ghost AI&quot; badge to exported PNGs.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.exportIncludeWatermark}
                        onChange={(e) => updateSetting('exportIncludeWatermark', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* 6. PREFERENCES & AUDIO TAB */}
            {activeTab === 'preferences' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                <div>
                  <h3 className="text-base font-semibold text-text-primary">
                    Preferences &amp; Audio
                  </h3>
                  <p className="text-xs text-text-muted mt-0.5">
                    Fine-tune auditory feedback, tooltips, and interface density.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] divide-y divide-white/[0.06]">
                  {/* Tactile Audio Feedback */}
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-xl bg-white/[0.05] flex items-center justify-center text-[#7ecbd4]">
                        {settings.soundEffects ? (
                          <Volume2 className="h-4 w-4" />
                        ) : (
                          <VolumeX className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-medium text-text-primary">
                          Tactile Sound Effects
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Subtle mechanical clicks on tool selection, connections, and placement.
                        </div>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.soundEffects}
                        onChange={(e) => updateSetting('soundEffects', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                    </label>
                  </div>

                  {/* Hotkey Tooltips */}
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-text-primary">
                        Keyboard Shortcut Tooltips
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        Displays hotkey badges (V, H, R, D, Esc) when hovering toolbar tools.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.showTooltips}
                        onChange={(e) => updateSetting('showTooltips', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                    </label>
                  </div>

                  {/* Compact Toolbar */}
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-text-primary">Compact Toolbar</div>
                      <div className="text-[11px] text-text-muted mt-0.5">
                        Decreases button padding on floating canvas toolbars.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.compactToolbar}
                        onChange={(e) => updateSetting('compactToolbar', e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-white/[0.1] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00a3ad]" />
                    </label>
                  </div>
                </div>

                {/* Local Storage & Cache Controls */}
                <div className="space-y-3">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                    Data &amp; Local Storage
                  </span>

                  <div className="rounded-2xl bg-white/[0.025] border border-white/[0.06] divide-y divide-white/[0.06]">
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-text-primary">
                          Clear Canvas Local Cache
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Removes offline drafts and cached canvas state from this browser.
                        </div>
                      </div>
                      <EditorButton
                        type="button"
                        tone="socket"
                        size="xs"
                        onClick={() => {
                          clearLocalCache()
                          toast.success('Local canvas drafts cleared')
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Clear Cache</span>
                      </EditorButton>
                    </div>

                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-text-primary">
                          Reset All Preferences
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Revert all canvas, cursor, AI, and interface options to factory defaults.
                        </div>
                      </div>
                      <EditorButton
                        type="button"
                        tone="socket"
                        size="xs"
                        onClick={() => {
                          resetSettings()
                          toast.success('All settings reset to defaults')
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset Defaults</span>
                      </EditorButton>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </DialogContent>
    </Dialog>
  )
}
