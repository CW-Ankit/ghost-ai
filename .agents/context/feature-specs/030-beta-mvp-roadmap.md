# Free Public Beta MVP Roadmap

Status: Approved (in progress on `feat/beta-mvp-m1-launch-blockers`)

## Launch Target

Ship Ghost AI as a **free public beta** first:
- Keep existing Starter plan limits active as cost/abuse guardrails.
- Defer live payment checkout/Stripe billing until post-beta demand is validated.
- Focus on closing dead-end loops, enabling real invites & collaboration, and ensuring production trust/observability.

## Explicitly Deferred (Post-Beta / Higher Plans)

- **Stripe / Live Billing** — No checkout gateway during beta; Upgrade CTAs capture waitlist interest in Convex.
- **Persistent AI Chat History** — Pro/Team differentiator; Starter stays session-only.
- **Version History & Named Checkpoints** — Pro/Team differentiator; rely on Liveblocks undo/redo and project Duplicate during beta.
- **Cross-Device Settings Sync** — Keep `use-app-settings` in `localStorage`.
- **Server-Side AI Room Lock & Shared Run Feed** — Use the lightweight `presence.thinking` soft guard instead.

## Milestone 1 — Launch Blockers & Beta Loop (Current)

1. **Waitlist / Early Access Capture**
   - Convex `waitlist` table (`by_email`, `by_createdAt`) + `api.beta.joinWaitlist` mutation (works signed-in and signed-out, deduplicates by normalized email).
   - Shared `WaitlistDialog` modal replacing dead-end Upgrade CTAs in `PricingSection` and `AISidebar` (usage ring + quota wall banners).
2. **Legal Pages**
   - Public `/privacy` and `/terms` routes (whitelisted in `src/proxy.ts`), linked from the landing footer and auth layout.
3. **In-App Beta Feedback Modal**
   - Convex `feedback` table (`by_createdAt`, `by_userId`) + `api.beta.submitFeedback` mutation.
   - Shared `FeedbackDialog` modal accessible from `GhostUserButton` and landing footer.
4. **AI Concurrency Soft Guard**
   - Disable sending in AI Architect `PromptBar` while another collaborator has `presence.thinking === true` (without disabling Stop for the active sender).
5. **Sentry (Free Tier) Error Reporting**
   - Lightweight Sentry integration (`src/lib/error-reporting.ts`, `src/app/global-error.tsx`, `src/app/error.tsx`, and optional `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN` env config) without bloating or breaking Next.js 16 `cacheComponents` / Turbopack builds.
6. **Documentation Alignment**
   - Update `README.md` and `.agents/context/project-overview.md` to accurately reflect live Cloudflare Workers AI, Convex, and Vercel Blob architecture.

## Milestone 2 — Collaboration & Sharing (Next)

1. **Transactional Invite Emails (`sendEmail()` Adapter)**
   - Gmail SMTP via Nodemailer behind `src/lib/server/email.ts` (swappable later for Resend/Brevo/Cloudflare), wired into `POST /api/projects/[projectId]/collaborators` and `POST /api/organizations/invites`, with copyable invite-link fallback when SMTP env vars are unset.
2. **Pinned Canvas Comments**
   - Minimal threaded pinned comments on the canvas powered by existing `@liveblocks/react-ui`.
3. **Standalone Shareable Spec Route (`/spec/[specId]`)**
   - Read-only public view for specs belonging to `VIEW_ONLY` projects without loading the full canvas editor.

## Milestone 3 — Polish & Verification

1. **Mermaid Diagram Export**
   - Add Mermaid `.mmd` / copy export alongside existing PNG/SVG/JSON export.
2. **Starter Chat-History Teaser**
   - Subtle note in AI Architect stating chat history is session-only on Starter, with a Waitlist trigger for Pro/Team.
3. **Multi-User E2E Verification**
   - Interactive two-account verification covering live canvas sync, AI concurrency guard, comments, invite email/link acceptance, `/spec/[specId]`, quotas, waitlist, and feedback flows.
