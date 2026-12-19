# Architecture Context

## Stack

| Layer            | Technology              | Role                                                                      |
| ---------------- | ----------------------- | ------------------------------------------------------------------------- |
| Framework        | Next.js 16 + TypeScript | Full-stack app with server/client boundaries                              |
| UI               | Tailwind + shadcn/ui    | Component composition and styling                                         |
| Auth             | Clerk                   | User identity and route protection                                        |
| Database         | Convex                  | Relational metadata: projects, collaborators, specs, task runs, templates, notifications, verified AI models |
| Canvas           | Liveblocks + React Flow | Real-time collaborative canvas, presence, and cursors                     |
| Background tasks | Convex actions          | Durable AI generation workflows (design + spec) + daily CF model sync     |
| AI               | Cloudflare Workers AI   | OpenAI-compatible LLM inference for tool-calling architecture & spec generation |
| Artifact storage | Vercel Blob             | Canvas snapshots and generated Markdown specs                             |

## System Boundaries

- `src/app/api/` — Authenticated request handlers: input validation, ownership checks, and persistence.
- `convex/` — Database schema, thin queries/mutations/actions (`convex/*.ts`), domain logic (`convex/model/`), and shared backend utilities (`convex/lib/`).
- `src/lib/` — Shared infrastructure (`src/lib/server/` with `import 'server-only'`, `src/lib/canvas/types.ts`, `src/lib/search/`, `src/lib/templates.ts`, `src/lib/utils.ts`).
- `src/components/` — App-wide, domain-agnostic UI (`ui/`, `illustrations/`, `layouts/`).
- `src/features/` — Vertical feature slices (`auth/`, `landing/`, `dashboard/`, `editor/canvas/`, `editor/ai/`).
- `data/` — Legacy local directory. Not used for new artifacts.

## Storage Model

- **Database**: metadata, ownership, relationships, and task run records (managed via Convex).
- **Vercel Blob**: generated artifacts — canvas snapshots at `canvas/{projectId}.json` and specs at `specs/{projectId}/{specId}.md`.
- Project records, spec records, and task run records belong in Convex.
- Notification records belong in Convex, indexed by normalized recipient email and creation time; read state is per recipient.
- Canvas content and Markdown output are stored in and retrieved from Vercel Blob.
- The blob URL is stored in the database (`canvasJsonPath`, `filePath`) as the reference to the artifact.

## Auth and Collaboration Model

- Every project has a creator/owner (`ownerId`, Clerk user `tokenIdentifier`) and an optional Clerk organization (`orgId`).
- Users can work under their personal profile (`orgId` unset) or switch into an active Clerk organization (`orgId` set).
- Personal projects (`!orgId`) are owned by `ownerId` and can include additional email-invited collaborators.
- Organization projects (`orgId` set) grant automatic edit access to active members of that Clerk organization (`org:admin` or the creator can manage/delete/configure sharing; `org:member` has editor access), and also support external email collaborators.
- Organization invitations (`orgInvites` in Convex) support standalone email + shareable `/invite/[token]` link flows without requiring a Clerk custom domain: `POST /api/organizations/invites` records pending invites + in-app `organization_invited` notifications, and `POST /api/organizations/invites/accept` adds the authenticated user directly via Clerk's `createOrganizationMembership` Backend SDK.
- Only authenticated users can access protected routes.
- Only authorized editors/owners (not `VIEW_ONLY` public viewers) can mutate project resources.
- Liveblocks room tokens are issued only after verifying project membership (`READ_ACCESS` vs `FULL_ACCESS`).

## Starter System Designs

- High-quality blueprint JSON files live in `templates/` covering diverse system design use cases (`Microservices`, `SaaS & Enterprise`, `AI & ML`, `Data & Analytics`, `Cloud Native`, `Real-Time`, `FinTech`, `DevOps & Security`, `Media & Streaming`).
- Templates are validated and synced into the Convex `templates` table via `scripts/upload-templates.mjs` (`pnpm templates:upload`) -> `POST /api/templates/sync` (`convex/http.ts`) -> `internal.templates.upsertBatch` (`convex/templates.ts`).
- The UI (`StarterTemplatesModal`, `SearchCommandBar`, `ProjectDialogsComponent`, `CanvasInner`) queries templates reactively from Convex (`api.templates.list`, `api.templates.getBySlug`) rather than hardcoding them.
- Import can occur on project creation (via `templateSlug` on `projects.create`, seeding `canvasSnapshot`, `tags`, and hydrating the empty Liveblocks room on open) or from within the editor at any time.
- Template data follows the same node/edge schema as user-created canvas content.

## AI Generation Model

## Notifications

- Notifications are persisted in Convex and addressed to normalized Clerk identity email addresses and/or resolved Clerk user IDs (`recipientUserId`), matching both email-based collaborator invites and Clerk organization invitations.
- Collaborator invitations and organization invitations notify the invited user in their in-app notification inbox. AI design/spec terminal outcomes notify the initiating user and invited collaborators.
- Authenticated users can only list and update notifications addressed to their verified identity email or user ID. A server-verified sync endpoint binds `recipientUserId` from Clerk user records so notifications arrive even when JWT templates omit `email`. The editor header exposes the unread count and a right-side notification panel.

## Project Lifecycle & Trash Retention

- `projects.status` tracks active workflow (`DRAFT`, `REVIEW`) vs `ARCHIVED`. Archived projects are excluded from the main workspace lists and shown in the Archive view.
- Soft-deleted projects record `trashedAt`, `trashExpiresAt` (default 7 days; plan tiers map Starter=7d, Pro=30d, Team=90d), and `preTrashStatus`. An hourly Convex cron (`purge-expired-trash`) permanently cascade-deletes projects whose `trashExpiresAt` has passed.

### Design Generation

- Input: user prompt, project context, selection/viewport state, and current canvas state.
- Execution: Convex action (`convex/ai.ts` -> `runDesignPipeline`) calling Cloudflare Workers AI (`https://api.cloudflare.com/client/v4/accounts/{accountId}/ai/v1/chat/completions`) using plan-gated, daily-verified tool-calling models from `aiModels` (Starter locked to `fast` tier such as `@cf/ibm-granite/granite-4.0-h-micro`; Pro/Team default to `@cf/meta/llama-4-scout-17b-16e-instruct`), enforced by atomic per-account quotas + global free-tier Neuron circuit breaker (`8,500 / 10,000 Neurons/day`), and recording `model` + token `usage` on `taskRuns`.
- Output: structured node and edge updates written into the shared Liveblocks room via the client.

### Spec Generation

- Input: current canvas graph and project context.
- Execution: Convex action (`convex/ai.ts` -> `runSpecPipeline`) calling Cloudflare Workers AI across plan-allowed `spec` -> `smart` -> `fast` models (with effort-gated thinking mode and `<think>` stripping) for Markdown generation.
- Output: Markdown technical spec saved to Vercel Blob and linked to the project in the database.

### Daily Model Catalog Sync

- Execution: 24-hour Convex cron (`convex/crons.ts` -> `internal.aiModels.syncFreeModels`) fetching Text Generation models from Cloudflare's `GET /client/v4/accounts/{accountId}/ai/models/search`, filtering to curated tool-capable architecture/spec LLMs, probing endpoints against `/ai/v1/chat/completions`, and updating `aiModels` (`api.aiModels.listActiveModels`).

## Invariants

1. Request handlers do not run long-lived AI work — that belongs in background tasks.
2. Metadata and large generated artifacts are stored in separate layers.
3. Auth and ownership are enforced at every mutation boundary.
4. Client components are used only where browser interactivity or real-time state requires them.
5. The canvas schema must remain consistent between user-created content and imported templates.
