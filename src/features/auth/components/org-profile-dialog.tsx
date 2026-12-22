'use client'

import React, { useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { useClerk } from '@clerk/nextjs'
import { UserPlus } from 'lucide-react'
import { OrgInvitePage } from './org-invite-page'

export type OrganizationDialogTab = 'default' | 'invite'

export function useOrganizationModal() {
  const clerk = useClerk()
  const [pageContainer, setPageContainer] = useState<HTMLDivElement | null>(null)
  const [iconContainer, setIconContainer] = useState<HTMLDivElement | null>(null)

  const openOrganizationModal = useCallback(
    (tab: OrganizationDialogTab = 'default') => {
      clerk.openOrganizationProfile({
        ...(tab === 'invite' ? { __experimental_startPath: '/invite' } : {}),
        appearance: {
          elements: {
            modalContent: 'bg-transparent! border-0! shadow-none!',
            cardBox: 'border-0! shadow-2xl! rounded-3xl! bg-bg-surface/95! overflow-hidden!',
            navbar: 'border-0! mr-0! bg-white/[0.02]!',
            scrollBox: 'border-0! m-0! rounded-none! bg-transparent!',
            membersPageInviteButton: '!hidden',
          },
        },
        customPages: [
          {
            label: 'Invite',
            url: 'invite',
            mountIcon: (el: HTMLDivElement) => setIconContainer(el),
            unmountIcon: (el?: HTMLDivElement) =>
              setIconContainer((curr) => (!el || curr === el ? null : curr)),
            mount: (el: HTMLDivElement) => setPageContainer(el),
            unmount: (el?: HTMLDivElement) =>
              setPageContainer((curr) => (!el || curr === el ? null : curr)),
          },
        ],
      })
    },
    [clerk]
  )

  const orgModalPortals = (
    <>
      {iconContainer ? createPortal(<UserPlus className="h-4 w-4" />, iconContainer) : null}
      {pageContainer ? createPortal(<OrgInvitePage />, pageContainer) : null}
    </>
  )

  return { openOrganizationModal, orgModalPortals }
}
