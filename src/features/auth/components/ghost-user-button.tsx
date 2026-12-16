'use client'

import React, { useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useClerk, useOrganization, useUser } from '@clerk/nextjs'
import {
  Bot,
  Building2,
  ChevronDown,
  ChevronRight,
  Download,
  Loader2,
  LogOut,
  type LucideIcon,
  Palette,
  Shield,
  User as UserIcon,
} from 'lucide-react'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { cn } from '@/lib/utils'
import { type AccountTabId, GhostAccountDialog } from './ghost-account-dialog'
import { GhostAvatar } from './ghost-clerk-shared'
import { GhostOrgProfileDialog } from './ghost-org-dialogs'
import {
  GhostWorkspaceSettingsDialog,
  type WorkspaceSettingsTabId,
} from './ghost-workspace-settings-dialog'

interface GhostUserButtonProps {
  /** `header` renders a tactile button for the app bar; `compact` renders an avatar ring for the canvas dock. */
  variant?: 'header' | 'compact'
  className?: string
}

interface MenuActionRowProps {
  icon: LucideIcon
  label: string
  hint: string
  onClick: () => void
  iconClassName?: string
  iconWrapClassName?: string
}

function MenuActionRow({
  icon: Icon,
  label,
  hint,
  onClick,
  iconClassName,
  iconWrapClassName,
}: MenuActionRowProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="group flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-bg-elevated/90 focus-visible:bg-bg-elevated focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary/45 cursor-pointer"
    >
      <div
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-default/60 bg-bg-elevated/80 transition-colors group-hover:border-border-subtle',
          iconWrapClassName
        )}
      >
        <Icon className={cn('h-3.5 w-3.5 text-text-secondary', iconClassName)} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-text-primary">{label}</div>
        <div className="truncate text-[11px] text-text-muted">{hint}</div>
      </div>
      <ChevronRight
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 text-text-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-text-secondary"
      />
    </button>
  )
}

export function GhostUserButton({ variant = 'header', className }: GhostUserButtonProps) {
  const { user, isLoaded, isSignedIn } = useUser()
  const { organization } = useOrganization()
  const clerk = useClerk()

  const [open, setOpen] = useState(false)

  // Separate pop-up state: Ghost AI Workspace Features vs Clerk Account & Security vs Organization
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceSettingsTabId>('canvas')

  const [accountOpen, setAccountOpen] = useState(false)
  const [accountTab, setAccountTab] = useState<AccountTabId>('profile')

  const [orgDialogOpen, setOrgDialogOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const triggerId = useId()

  if (!isLoaded) {
    return (
      <div
        className={cn(
          'animate-pulse bg-bg-elevated',
          variant === 'compact' ? 'h-8 w-8 rounded-full' : 'h-9 w-9 rounded-xl sm:w-28',
          className
        )}
      />
    )
  }

  if (!isSignedIn || !user) {
    return (
      <Link
        href="/sign-in"
        className="inline-flex h-8 items-center justify-center rounded-xl bg-[linear-gradient(180deg,var(--bg-shell-surface)_0%,var(--bg-shell)_100%)] px-3 text-xs font-medium text-accent-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_-4px_rgba(0,0,0,0.7)] transition-all hover:brightness-110"
      >
        Sign in
      </Link>
    )
  }

  const displayName =
    user.fullName ||
    user.firstName ||
    user.username ||
    user.primaryEmailAddress?.emailAddress ||
    'User'
  const shortName = user.firstName || user.username || displayName.split(' ')[0]
  const email = user.primaryEmailAddress?.emailAddress || ''

  const openWorkspaceSettings = (targetTab: WorkspaceSettingsTabId) => {
    setOpen(false)
    setWorkspaceTab(targetTab)
    setWorkspaceOpen(true)
  }

  const openAccountSettings = (targetTab: AccountTabId) => {
    setOpen(false)
    setAccountTab(targetTab)
    setAccountOpen(true)
  }

  const openOrganizationSettings = () => {
    setOpen(false)
    setOrgDialogOpen(true)
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await clerk.signOut({ redirectUrl: '/' })
    } finally {
      setSigningOut(false)
      setOpen(false)
    }
  }

  return (
    <div className={cn('relative inline-flex items-center', className)}>
      {variant === 'compact' ? (
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label="Open account and workspace menu"
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            'relative rounded-full transition-transform cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary',
            open && 'ring-2 ring-accent-primary/60'
          )}
        >
          <GhostAvatar
            imageUrl={user.imageUrl}
            hasImage={user.hasImage}
            name={displayName}
            size="md"
            shape="circle"
            className="ring-2 ring-accent-primary/45"
          />
        </button>
      ) : (
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label="Open account and workspace menu"
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-xl px-1.5 sm:pr-2.5 select-none cursor-pointer transition-all',
            'bg-[linear-gradient(180deg,var(--bg-shell-surface)_0%,var(--bg-shell)_100%)] hover:brightness-110',
            'shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_6px_14px_-4px_rgba(0,0,0,0.85)]',
            open && 'ring-1 ring-accent-primary/45'
          )}
        >
          <GhostAvatar
            imageUrl={user.imageUrl}
            hasImage={user.hasImage}
            name={displayName}
            size="xs"
            shape="rounded"
          />
          <span className="hidden max-w-[104px] truncate text-xs font-medium text-text-primary md:inline">
            {shortName}
          </span>
          <ChevronDown
            className={cn(
              'hidden h-3.5 w-3.5 text-text-muted transition-transform duration-150 md:block',
              open && 'rotate-180 text-accent-primary'
            )}
          />
        </button>
      )}

      <AnchoredPopup
        open={open}
        onOpenChange={setOpen}
        anchorRef={triggerRef}
        align="end"
        minWidth={304}
        maxWidth={320}
        enableArrowNavigation
        id={menuId}
        role="menu"
        ariaLabelledBy={triggerId}
        className="p-2"
      >
        <div className="space-y-1">
          {/* Identity summary */}
          <div className="flex items-center gap-3 rounded-xl border border-border-default/70 bg-bg-elevated/70 px-3 py-2.5">
            <GhostAvatar
              imageUrl={user.imageUrl}
              hasImage={user.hasImage}
              name={displayName}
              size="md"
              shape="circle"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-text-primary">{displayName}</div>
              {email && <div className="truncate text-[11px] text-text-muted">{email}</div>}
              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-accent-primary">
                {organization ? (
                  <Building2 className="h-3 w-3 shrink-0" />
                ) : (
                  <UserIcon className="h-3 w-3 shrink-0" />
                )}
                <span className="truncate">
                  {organization ? organization.name : 'Personal workspace'}
                </span>
              </div>
            </div>
          </div>

          {/* Category 1: Ghost AI Features */}
          <div className="px-2 pt-2 pb-0.5 text-[11px] font-medium text-text-faint">Ghost AI</div>
          <div className="space-y-0.5">
            <MenuActionRow
              icon={Palette}
              label="Canvas & collaboration"
              hint="Theme, grid & live cursors"
              iconClassName="text-accent-primary"
              iconWrapClassName="bg-accent-primary-dim border-accent-primary/25"
              onClick={() => openWorkspaceSettings('canvas')}
            />
            <MenuActionRow
              icon={Bot}
              label="AI Architect"
              hint="Model tier & output depth"
              iconClassName="text-accent-ai-text"
              iconWrapClassName="bg-accent-ai/15 border-accent-ai/25"
              onClick={() => openWorkspaceSettings('ai')}
            />
            <MenuActionRow
              icon={Download}
              label="Exports & data"
              hint="Resolution, toolbar & drafts"
              onClick={() => openWorkspaceSettings('exports')}
            />
          </div>

          <hr aria-hidden="true" className="my-1.5 border-border-default/60" />

          {/* Category 2: Account & Security (Clerk) */}
          <div className="px-2 pt-0.5 pb-0.5 text-[11px] font-medium text-text-faint">Account</div>
          <div className="space-y-0.5">
            <MenuActionRow
              icon={UserIcon}
              label="Profile & sign-in"
              hint="Name, emails & linked logins"
              onClick={() => openAccountSettings('profile')}
            />
            <MenuActionRow
              icon={Shield}
              label="Security & devices"
              hint="Password, 2FA & active sessions"
              onClick={() => openAccountSettings('security')}
            />
            {organization && (
              <MenuActionRow
                icon={Building2}
                label={organization.name}
                hint="Members & organization settings"
                onClick={openOrganizationSettings}
              />
            )}
          </div>

          <hr aria-hidden="true" className="my-1.5 border-border-default/60" />

          {/* Sign Out */}
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-state-error/90 transition-colors hover:bg-state-error/10 hover:text-state-error focus-visible:bg-state-error/10 focus-visible:outline-none disabled:opacity-50 cursor-pointer"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4 shrink-0" />
            )}
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </AnchoredPopup>

      {/* Ghost AI Features pop-up */}
      <GhostWorkspaceSettingsDialog
        open={workspaceOpen}
        onOpenChange={setWorkspaceOpen}
        initialTab={workspaceTab}
      />

      {/* Clerk Auth & Security pop-up */}
      <GhostAccountDialog
        open={accountOpen}
        onOpenChange={setAccountOpen}
        initialTab={accountTab}
      />

      {/* Organization Workspace pop-up */}
      <GhostOrgProfileDialog open={orgDialogOpen} onOpenChange={setOrgDialogOpen} />
    </div>
  )
}
