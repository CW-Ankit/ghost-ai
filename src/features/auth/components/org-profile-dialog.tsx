'use client'

import React, { useEffect } from 'react'
import { OrganizationProfile } from '@clerk/nextjs'
import { UserPlus } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { OrgInvitePage } from './org-invite-page'

export type OrganizationDialogTab = 'default' | 'invite'

interface GhostOrganizationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: OrganizationDialogTab
}

export function GhostOrganizationDialog({
  open,
  onOpenChange,
  initialTab = 'default',
}: GhostOrganizationDialogProps) {
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (open) {
      if (initialTab === 'invite') {
        window.location.hash = '#/invite'
      } else if (window.location.hash === '#/invite') {
        window.location.hash = '#/'
      }
      return
    }

    if (window.location.hash.startsWith('#/')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
  }, [open, initialTab])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="w-[calc(100%-2rem)] max-w-[880px] sm:max-w-[880px] overflow-hidden rounded-3xl border-0 bg-[#0e141c] p-0 shadow-[0_32px_96px_-16px_rgba(0,0,0,0.92)]"
      >
        <DialogTitle className="sr-only">Organization settings</DialogTitle>
        {open && (
          <OrganizationProfile
            routing="hash"
            appearance={{
              elements: {
                rootBox: 'w-full',
                cardBox: 'w-full max-w-none border-0! shadow-none! rounded-none! bg-transparent!',
                navbar: 'border-r-0! bg-white/[0.02]!',
                scrollBox: 'bg-transparent!',
                membersPageInviteButton: '!hidden',
              },
            }}
          >
            <OrganizationProfile.Page
              label="Invite"
              url="invite"
              labelIcon={<UserPlus className="h-4 w-4" />}
            >
              <OrgInvitePage />
            </OrganizationProfile.Page>
          </OrganizationProfile>
        )}
      </DialogContent>
    </Dialog>
  )
}
