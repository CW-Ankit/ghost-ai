'use client'

import React, { useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useClerk, useOrganization, useUser } from '@clerk/nextjs'
import {
  Building2,
  ChevronsUpDown,
  Loader2,
  LogOut,
  type LucideIcon,
  MessageSquare,
  SlidersHorizontal,
  User as UserIcon,
} from 'lucide-react'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { FeedbackDialog } from '@/components/layouts/feedback-dialog'
import { cn } from '@/lib/utils'
import { GhostAvatar } from './clerk-shared'
import { useOrganizationModal } from './org-profile-dialog'
import { GhostWorkspaceSettingsDialog } from './settings-dialog'

interface GhostUserButtonProps {
  /** `sidebar` renders a full-width card matching GhostOrgSwitcher; `header` renders a tactile button; `compact` renders an avatar ring. */
  variant?: 'header' | 'sidebar' | 'compact'
  className?: string
}

interface MenuActionRowProps {
  icon: LucideIcon
  label: string
  hint?: string
  onClick: () => void
  iconClassName?: string
}

function MenuActionRow({
  icon: Icon,
  label,
  hint,
  onClick,
  iconClassName,
}: MenuActionRowProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.06] focus-visible:outline-none cursor-pointer"
    >
      <Icon className={cn('h-4 w-4 shrink-0 text-text-secondary', iconClassName)} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-text-primary">{label}</div>
        {hint && <div className="truncate text-[11px] text-text-muted">{hint}</div>}
      </div>
    </button>
  )
}

export function GhostUserButton({ variant = 'header', className }: GhostUserButtonProps) {
  const { user, isLoaded, isSignedIn } = useUser()
  const { organization } = useOrganization()
  const clerk = useClerk()

  const [open, setOpen] = useState(false)
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const { openOrganizationModal, orgModalPortals } = useOrganizationModal()

  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const triggerId = useId()

  if (!isLoaded) {
    return (
      <div
        className={cn(
          'animate-pulse bg-bg-elevated',
          variant === 'sidebar'
            ? 'h-10 w-full rounded-xl bg-white/[0.04]'
            : variant === 'compact'
              ? 'h-8 w-8 rounded-full'
              : 'h-9 w-9 rounded-xl sm:w-28',
          className
        )}
      />
    )
  }

  if (!isSignedIn || !user) {
    return (
      <Link
        href="/sign-in"
        className="inline-flex h-8 items-center justify-center rounded-xl bg-[linear-gradient(180deg,var(--bg-elevated)_0%,var(--bg-surface)_100%)] px-3 text-xs font-medium text-accent-primary-text shadow-[inset_0_1px_0_rgba(229,229,229,0.10),0_4px_12px_-4px_rgba(0,0,0,0.7)] transition-all hover:brightness-115"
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

  const openWorkspaceSettings = () => {
    setOpen(false)
    setWorkspaceOpen(true)
  }

  const openAccountSettings = () => {
    setOpen(false)
    clerk.openUserProfile()
  }

  const openOrganizationSettings = () => {
    setOpen(false)
    openOrganizationModal('default')
  }

  const openFeedback = () => {
    setOpen(false)
    setFeedbackOpen(true)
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
    <div
      className={cn(
        'relative inline-flex items-center',
        variant === 'sidebar' && 'w-full',
        className
      )}
    >
      {variant === 'sidebar' ? (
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
            'w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
            'hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-primary-text',
            open && 'bg-white/[0.07]'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <GhostAvatar
              imageUrl={user.imageUrl}
              hasImage={user.hasImage}
              name={displayName}
              size="sm"
              shape="rounded"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-text-primary truncate">{displayName}</div>
              <div className="text-[11px] text-text-muted truncate">
                {email || (organization ? organization.name : 'Personal workspace')}
              </div>
            </div>
          </div>
          <ChevronsUpDown className="h-3.5 w-3.5 text-text-muted shrink-0" />
        </button>
      ) : variant === 'compact' ? (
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
            'relative rounded-full transition-transform cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary-text',
            open && 'ring-2 ring-accent-primary-text/60'
          )}
        >
          <GhostAvatar
            imageUrl={user.imageUrl}
            hasImage={user.hasImage}
            name={displayName}
            size="md"
            shape="circle"
            className="ring-2 ring-border-subtle"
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
            open && 'ring-1 ring-accent-primary-text/50'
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
          <ChevronsUpDown
            className={cn(
              'hidden h-3.5 w-3.5 shrink-0 transition-colors duration-150 md:block',
              open ? 'text-text-primary' : 'text-text-muted'
            )}
          />
        </button>
      )}

      <AnchoredPopup
        open={open}
        onOpenChange={setOpen}
        anchorRef={triggerRef}
        align={variant === 'sidebar' ? 'start' : 'end'}
        minWidth={variant === 'sidebar' ? 240 : 280}
        maxWidth={304}
        matchAnchorWidth={variant === 'sidebar'}
        enableArrowNavigation
        id={menuId}
        role="menu"
        ariaLabelledBy={triggerId}
        className="p-2"
      >
        <div className="space-y-1">
          {/* Identity summary */}
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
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
              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-text-muted">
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

          <div className="space-y-0.5 pt-1">
            <MenuActionRow
              icon={SlidersHorizontal}
              label="Settings"
              hint="Canvas, AI & exports"
              iconClassName="text-text-secondary"
              onClick={openWorkspaceSettings}
            />
            <MenuActionRow
              icon={UserIcon}
              label="Manage account"
              onClick={openAccountSettings}
            />
            {organization && (
              <MenuActionRow
                icon={Building2}
                label={organization.name}
                hint="Organization settings"
                onClick={openOrganizationSettings}
              />
            )}
            <MenuActionRow
              icon={MessageSquare}
              label="Send feedback"
              hint="Report a bug or idea"
              onClick={openFeedback}
            />
          </div>

          <div className="pt-1">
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
        </div>
      </AnchoredPopup>

      <GhostWorkspaceSettingsDialog
        open={workspaceOpen}
        onOpenChange={setWorkspaceOpen}
      />
      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
      {orgModalPortals}
    </div>
  )
}
