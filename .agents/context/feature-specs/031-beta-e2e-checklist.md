# Free Public Beta MVP — Multi-User E2E Verification Checklist

Run this checklist before announcing the public beta after pushing Convex functions (`npx convex dev --once`) and verifying Vercel environment variables.

## Pre-Flight Environment Checks

- [ ] `CLERK_FRONTEND_API_URL` is set in Convex cloud env.
- [ ] `NEXT_PUBLIC_CLERK_PROXY_URL` matches the live production host (no trailing slash) or is unset.
- [ ] `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `CONVEX_INTERNAL_SECRET` are set in Convex cloud env.
- [ ] `BLOB_READ_WRITE_TOKEN` is set in Vercel (and `CONVEX_INTERNAL_SECRET` matches Convex).
- [ ] Optional: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` are set in Vercel for Gmail SMTP invite emails.
- [ ] Optional: `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_DSN` are set in Vercel for error reporting.

## Milestone 1 — Launch Blockers & Beta Loop

- [ ] **Waitlist (signed out)**: Open `/#pricing`, click **Join Pro waitlist**, submit email -> confirm success state and row appears in Convex `waitlist` table. Re-submit same email with `team` -> confirm deduplication (`alreadyJoined: true`).
- [ ] **Waitlist (signed in)**: Open AI sidebar usage ring -> click **Join waitlist**; trigger Trash confirm modal -> click **join the waitlist** (confirm dialog stays visible cleanly without unmounting in workspace shell).
- [ ] **Legal pages**: Open `/privacy` and `/terms` while signed out (no redirect to `/sign-in`). Confirm links work from landing footer and `/sign-in`.
- [ ] **Beta feedback**: Submit bug report from `GhostUserButton` -> **Send feedback**, and from landing footer -> confirm rows appear in Convex `feedback`.
- [ ] **Starter chat-history teaser**: On a Starter account, verify the subtle `Chat history is session-only on Starter. Pro waitlist` line appears above the AI Architect prompt bar and opens the waitlist modal.
- [ ] **Sentry smoke test**: Trigger a test error with `NEXT_PUBLIC_SENTRY_DSN` set and confirm an event arrives in Sentry.

## Milestone 2 — Collaboration & Sharing

- [ ] **Project collaborator invite (with SMTP)**: User A invites User B by email in **Share** -> verify User B receives Gmail email AND in-app notification.
- [ ] **Project collaborator invite (without SMTP)**: Unset SMTP env locally -> verify invite still succeeds with `"Collaborator added — share the project link below"`.
- [ ] **Org invite flow**: Admin invites member via **Invite members** -> verify email (or copyable `/invite/[token]` link) adds member on acceptance.
- [ ] **Two-user canvas sync**: Open the same room in Account A and Account B; drag/add/edit nodes and edges and verify live cursors, selection overlays, and autosave recovery.
- [ ] **AI concurrency soft guard**: Trigger AI Architect generation in Account A -> verify Account B sees `"Waiting for <Name>..."` with AI Architect `PromptBar` disabled while Account A can still click Stop.
- [ ] **Pinned canvas comments**: Account A drops a pinned comment on a node; Account B sees the pin, pans/zooms (pin stays anchored), replies, and resolves it; verify **Open/All** filter toggles resolved pins. Verify a `VIEW_ONLY` guest can read threads but cannot create or reply.
- [ ] **Standalone `/spec/[specId]`**:
  - While project is `PRIVATE`, confirm incognito browser sees **Specification unavailable**.
  - Enable **Public Link Sharing (View Only)**, open `/spec/[specId]` in incognito -> verify GFM Markdown renders cleanly, **Copy MD**, **Download .md**, **Print / PDF**, and **Open canvas** work without signing in.

## Milestone 3 — Polish

- [ ] **Mermaid export**: Open Export menu in bottom-left canvas bar -> click **Export Mermaid (.mmd)** and **Copy Mermaid Syntax**; paste into a Mermaid renderer and verify frames render as `subgraph`, shapes match, and dashed/labeled edges render properly.
- [ ] **Starter quotas**: Confirm hitting 3 active projects / 3 daily designs / 1 daily spec shows the waitlist banner instead of a dead-end link.
