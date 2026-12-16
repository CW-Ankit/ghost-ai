# Lessons Learned & Mistakes Log: Ghost AI

This document serves as the project's engineering memory, recording mistakes, bugs, architectural oversights, security findings, and performance traps encountered during development, along with the root causes and preventative patterns.

---

## 1. Architecture & Backend Integration

### 1.1 Request-Response Latency vs. Reactive WebSockets

- **Mistake**: Initially routing project mutations (create, rename, delete) through Next.js API routes (`UI -> Next.js API -> DB -> Response -> UI`) and calling `router.refresh()`.
- **Symptom**: High perceived latency (300-800ms), flickering layouts, and persistent loading spinners during basic CRUD operations.
- **Root Cause**: Next.js App Router route hops created an unnecessary middleman layer for real-time relational data.
- **Solution**: Migrated from API route polling to direct Convex client integration (`useQuery`, `useMutation`), enabling real-time WebSocket subscriptions and optimistic UI updates.

### 1.2 Convex Cloud Auth Environment Variable Isolation

- **Mistake**: Placing `CLERK_FRONTEND_API_URL` solely in `.env.local` and expecting `convex/auth.config.ts` to access it.
- **Symptom**: `ctx.auth.getUserIdentity()` returned `null` in Convex mutations and queries, causing all authenticated mutations to fail silently or throw unauthorized errors.
- **Root Cause**: `.env.local` is read by the Next.js local Node runtime, but Convex executes functions in its own serverless runtime/cloud environment.
- **Solution**: Explicitly set the variable in the Convex backend environment using `npx convex env set CLERK_FRONTEND_API_URL ...`.

### 1.3 Documentation & Dependency Speculation Drift

- **Mistake**: Documenting uninstalled tools (Trigger.dev, Vercel Blob) in `README.md`, `package.json` environment checklists, and architecture docs as if they were active dependencies.
- **Symptom**: Confusion during onboarding and setup when environment keys had no corresponding consumers in code.
- **Solution**: Clearly separate active implementations (`Live`) from roadmap features (`Roadmap / In Progress`) in documentation and feature trackers.

### 1.4 Unhandled Clerk Server-Side JWT Template Fetch Errors

- **Mistake**: Calling `auth().getToken({ template: "convex" })` directly inside server utilities without try/catch handling.
- **Symptom**: Unhandled `ClerkAPIResponseError` crashed Next.js Server Component render when the `"convex"` template wasn't configured in the Clerk dashboard or the session was refreshing.
- **Solution**: Wrapped server token retrieval in a resilient try/catch block with fallback to standard session tokens.

### 1.5 Blocking Server Component Route Fetches on Reactive Workspaces

- **Mistake**: Executing blocking async project permission checks on the server inside `app/editor/[roomId]/page.tsx` before rendering `WorkspaceShell`.
- **Symptom**: Noticeable route switching latency (800ms+ delay) and layout tearing when clicking between projects in the sidebar.
- **Solution**: Streamed `WorkspaceShell` immediately from the server, delegating project synchronization to Convex's real-time WebSocket client (`useQuery`) with client-side caching and instant prefetching (`next/link`).

### 1.6 Hard-Coding Paid Mistral Model Aliases in the AI Architect

- **Mistake**: The AI architect hard-coded `mistral-medium-latest` / `mistral-large-latest` (and advertised them in the UI model picker and settings) as if every API key could call them.
- **Symptom**: On a free Mistral account ("Free mode"), calls to those models returned HTTP 403 `This model is not available in your subscription tier`, so design generation silently degraded to the offline demo generator and spec generation burned a fallback round-trip on every request.
- **Root Cause**: `-latest` aliases track the newest (often paid / subscription-gated) model version, and Mistral retires old versions (e.g. Small 3.2, Medium 3.1, Large 2.1 in 2026) without the codebase noticing. Mistral does not publish a per-model free-tier list; model availability is only visible on the account's Limits page.
- **Solution**: Restricted `ALLOWED_MISTRAL_MODELS` to free-mode-capable Apache 2.0 models (`mistral-small-latest` → Mistral Small 4, `magistral-small-latest` → Magistral Small 1.2), made Magistral Small the spec-generation primary with Small 4 as the retry, added HTTP 404 (retired model) to `isMistralFallbackStatus`, and updated the UI pickers. Preventative pattern: when touching model IDs, re-verify against docs.mistral.ai; treat unknown `-latest` aliases as unverified and keep an in-code fallback chain (primary → small → offline) so retired IDs degrade instead of failing the task run.

---

## 2. Security & Authorization

### 2.1 Unprotected Snapshot Mutation (`updateSnapshot`)

- **Mistake**: `updateSnapshot` mutation accepted a `projectId` and `snapshot` payload without validating whether the caller was the project owner or an authorized collaborator.
- **Symptom**: Vulnerability where any authenticated user with a valid project ID could overwrite another user's canvas state.
- **Root Cause**: Assuming that possessing the room ID was sufficient proof of authorization.
- **Solution**: Added strict project membership verification in Convex functions:
  ```ts
  const hasAccess =
    project.ownerId === identity.subject || project.collaborators?.includes(identity.subject)
  if (!hasAccess) throw new Error('Unauthorized to modify project snapshot')
  ```

### 2.2 Liveblocks Room Token Issuance Without Membership Validation

- **Mistake**: The `/api/liveblocks-auth` route initialized user room sessions based purely on Clerk authentication without querying project membership.
- **Symptom**: Any logged-in user could connect to any Liveblocks room ID and read/write real-time canvas events.
- **Solution**: Integrated Convex HTTP client checks inside `/api/liveblocks-auth` to ensure `userId` is either the project owner or a registered collaborator before calling `liveblocks.identifyUser()`.

### 2.3 Liveblocks Auth Protocol Payload Format (`room` vs `roomId`)

- **Mistake**: Expecting the Liveblocks client to send `{ roomId: "..." }` in `/api/liveblocks-auth` POST requests, and returning `NextResponse.json({ token: result.body })`.
- **Symptom**: Liveblocks client logged `Unauthorized: Room ID is required (400 returned by POST /api/liveblocks-auth)` and `Connection to websocket server closed`.
- **Root Cause**: The official `@liveblocks/client` protocol sends `{ room: string }` (named `room`, not `roomId`). Additionally, `session.authorize()` returns a pre-serialized JSON string in `body`, so wrapping it with `NextResponse.json({ token })` double-encoded the JSON token string.
- **Solution**: Extracted `body.room || body.roomId || searchParams.get("room")` and returned `new Response(authBody, { status })` directly.

---

## 3. Real-Time Canvas & React Flow Integration

### 3.1 Unhandled Null State on Canvas Mount

- **Mistake**: Accessing `nodes.length` or mapping over `nodes` immediately upon `CanvasInner` mounting.
- **Symptom**: App crashed with runtime error `TypeError: Cannot read properties of null (reading 'length')`.
- **Root Cause**: `useLiveblocksFlow()` returns `null`/`undefined` for `nodes` and `edges` while the Liveblocks room is in the connecting/hydrating phase.
- **Solution**: Added explicit null guards and fallback skeleton loading states before rendering React Flow components.

### 3.2 Screen Coordinate vs. Canvas Flow Coordinate Misalignment

- **Mistake**: Using raw browser event coordinates (`event.clientX`, `event.clientY`) when dropping shapes onto the canvas.
- **Symptom**: Dropped nodes appeared far away from the user cursor, especially when the canvas was panned or zoomed.
- **Root Cause**: React Flow uses a transformed SVG/HTML coordinate space that differs from DOM viewport pixels.
- **Solution**: Converted mouse coordinates using React Flow's `screenToFlowPosition({ x: event.clientX, y: event.clientY })`.

### 3.3 Missing Edge Handle Identifiers

- **Mistake**: Rendering multiple `Handle` components (top, bottom, left, right) on `CanvasNode` without distinct `id` attributes.
- **Symptom**: Connecting edges always snapped to the default handle, causing strange orthogonal routing and overlapping lines.
- **Solution**: Provided unique handle IDs (`id="top"`, `id="bottom"`, etc.) alongside explicit `Position` constants (`Position.Top`, `Position.Bottom`).

### 3.4 Mutation Storms During Node Dragging

- **Mistake**: Syncing snapshot state to Convex on every continuous `onNodesChange` event.
- **Symptom**: Hundreds of database write mutations per second, overwhelming the Convex client and causing OCC (Optimistic Concurrency Control) conflicts.
- **Solution**: Implemented a 5-second debounce window with `clearTimeout` on unmount to persist snapshots only after user interaction settles.

### 3.5 Liveblocks Global Interface & Canvas Cursor Coordinate Projection

- **Mistake**: Broadcasting raw screen mouse coordinates across collaborators or defining unconstrained `Storage` in `declare global { interface Liveblocks }`.
- **Symptom**: Cursors appeared in wrong positions when users panned or zoomed independently; TypeScript build failed with `RoomProvider` demanding mandatory `initialStorage` matching raw TypeScript interfaces.
- **Root Cause**: Collaborators view the canvas with independent viewport pan (`x`, `y`) and `zoom` factors. Additionally, `@liveblocks/react` requires LSON-compatible `initialStorage` when `Storage` is declared globally on `Liveblocks`.
- **Solution**: Broadcast cursor coordinates in React Flow space via `screenToFlowPosition({ x: clientX, y: clientY })`, and project other users' cursors onto the screen using `useViewport()` (`flowX * zoom + viewportX`, `flowY * zoom + viewportY`). Typed `Presence` and `UserMeta` on global `Liveblocks` interface.

---

## 4. State Management & Lifecycle

### 4.1 Presence Cleanup Race Conditions on Unmount

- **Mistake**: Relying solely on `useEffect` cleanup in `WorkspaceShell` to remove user presence from the database on page exit.
- **Symptom**: If the user closed the browser tab abruptly, closed their laptop, or navigated rapidly, their presence avatar remained "stuck" indefinitely.
- **Root Cause**: Unmount hooks are not guaranteed to finish asynchronous network calls when a tab is terminated.
- **Solution**: Implemented a two-pronged strategy:
  1. Best-effort client cleanup on unmount.
  2. Scheduled Convex cron job (`convex/crons.ts`) to automatically prune stale presence records older than 30 seconds.

### 4.2 Inconsistent Error Handling (`alert()` vs. Toast Notifications)

- **Mistake**: Using native browser `alert()` in `useProjectActions` for failed project deletions or renames.
- **Symptom**: Harsh, blocking modal popups that froze user interaction and broke the design system aesthetic.
- **Solution**: Replaced all native dialogs with `sonner` toast notifications (`toast.error(...)`, `toast.success(...)`).

### 4.3 React Hook Order Invariants & Early Returns

- **Mistake**: Placing an early return (`if (!nodes || !edges) return <Loading />`) in `CanvasInner` above `useEffect` and `useCallback` hook declarations.
- **Symptom**: Runtime console crash: `React has detected a change in the order of Hooks called by CanvasInner. This will lead to bugs and errors if not fixed`.
- **Root Cause**: On the initial render when nodes/edges were hydrating, the component exited early without registering subsequent hooks; on the next render when data arrived, React encountered new hooks in an unexpected position, violating the Rules of Hooks.
- **Solution**: Positioned all hook definitions (`useEffect`, `useCallback`, `useMemo`, `useMutation`) unconditionally at the top of the component before any conditional early returns.

---

## 5. Development Tools & Workspace Traps

### 5.1 Unbounded Recursive Terminal Commands

- **Mistake**: Running unconstrained terminal commands such as `grep -r "..." .` or `find .` across the workspace.
- **Symptom**: Commands hung indefinitely traversing massive `node_modules/`, `.next/`, and generated directories, locking agent execution.
- **Root Cause**: Windows PowerShell and CLI tools scanning deeply nested dependency folders.
- **Solution**: Mandated scoped searches with exclusions or targeted search tools (`grep_search` with glob filters, `find_by_name`).

---

## 6. Build, Package Management & Frontend Lifecycle

### 6.1 Remote Font Fetch Failures in Next.js Turbopack (`next/font/google`)

- **Mistake**: Using `next/font/google` to fetch Google Fonts (`Geist`, `Geist_Mono`) dynamically during production builds (`next build`).
- **Symptom**: Build aborted with `Turbopack build failed: Failed to fetch Geist from Google Fonts. Error while requesting https://fonts.googleapis.com/...`.
- **Root Cause**: Next.js requires active remote network connections to Google Fonts servers during compile time. In offline, high-latency, or restricted network environments, font fetch calls timeout and fail the entire build.
- **Solution**: Defined font families directly via CSS variables in `globals.css` and applied standard font stacks in `layout.tsx`, decoupling builds from external CDN uptime.

### 6.2 Client-Only Component Hydration Patterns (`useSyncExternalStore`)

- **Mistake**: Using `useEffect` to set a `hasMounted` boolean state flag in `ClientOnly` components.
- **Symptom**: React lint warning `react-hooks/set-state-in-effect: Calling setState synchronously within an effect can trigger cascading renders`.
- **Root Cause**: Synchronously setting state in `useEffect` causes extra render passes and hydration flicker.
- **Solution**: Migrated to React 18/19's `useSyncExternalStore(emptySubscribe, () => true, () => false)` for synchronous, tier-safe client mount detection.

### 6.3 PNPM v10+ Ignored Build Scripts Enforcement

- **Mistake**: Expecting dependency lifecycle scripts (`sharp`, `esbuild`, `@clerk/shared`) to run implicitly during `pnpm install` in CI/CLI.
- **Symptom**: PNPM exited with `[ERR_PNPM_IGNORED_BUILDS] Ignored build scripts: ... Run "pnpm approve-builds" to pick which dependencies should be allowed to run scripts`.
- **Solution**: Explicitly ran `pnpm approve-builds --all` to authorize and compile native bindings.

---

## 7. Convex Deployment & Backend Function Sync

### 7.1 Missing Public Function Error on Newly Added Convex Mutations

- **Mistake**: Writing new Convex mutations (`projects.updateStatus`, `projects.bulkUpdateStatus`) in local `convex/` files without pushing them to the active Convex deployment.
- **Symptom**: Client console error `[CONVEX M(projects:updateStatus)] Server Error: Could not find public function for 'projects:updateStatus'`.
- **Root Cause**: Unlike local Next.js API routes that hot-reload in Node, Convex functions run on the Convex serverless backend and must be synchronized via `npx convex dev` or `npx convex dev --once`.
- **Solution**: Keep `npx convex dev` running in a dedicated terminal during development or execute `npx convex dev --once` immediately after creating new queries/mutations.

### 7.2 Convex Node.js Runtime Isolation & API Type Regeneration

- **Mistake**: Mixing Convex mutations or queries directly inside a `"use node"` action file (e.g. `convex/ai.ts`) or calling newly created actions before regenerating `convex/_generated/api.d.ts`.
- **Symptom**: Build failure or runtime exception stating that queries/mutations cannot execute in the Node.js runtime, alongside TypeScript errors stating `Property 'ai' does not exist on type 'api'`.
- **Root Cause**: Convex strictly isolates Node runtime actions from standard V8 runtime queries/mutations. Additionally, `api.*` and `internal.*` types are statically declared in `convex/_generated/api.d.ts` which must be regenerated when new backend files are added.
- **Solution**: Keep `"use node"` actions in dedicated files (`convex/ai.ts`) and place database mutations/queries in standard runtime files (`convex/taskRuns.ts`, `convex/specs.ts`). Run `npx convex dev --once` whenever new files or functions are declared.

---

## 8. AI Canvas Refinement & Tooling Evolution

### 8.1 Liveblocks CRDT In-Place Reconciliation vs. Full Map Overwrite

- **Mistake**: Completely clearing `nodesMap` and `edgesMap` (`nodesMap.delete(key)`) every time the AI generated an updated architecture.
- **Symptom**: Collaborator active selections, connection drags, and focus states were abruptly destroyed; visual flicker occurred during multi-turn prompting.
- **Root Cause**: Wiping the collection drops all reactive `LiveObject` instances and forces the canvas to rebuild all React Flow nodes from scratch.
- **Solution**: Implemented in-place reconciliation: update existing nodes/edges by ID, insert newly added nodes/edges, and prune only deleted elements.

### 8.2 Next.js 16 CLI Deprecation of `next lint`

- **Mistake**: Retaining `"lint": "next lint"` in `package.json` under Next.js 16.2.4.
- **Symptom**: `pnpm lint` failed with `Invalid project directory provided, no such directory: D:\Projects\ghost-ai\lint`.
- **Root Cause**: Next.js 16 dropped the embedded `next lint` sub-command, treating `lint` as a directory argument to `next dev/build`.
- **Solution**: Updated `package.json` script to `"lint": "eslint ."` and registered `convex/_generated/**` in ESLint's `globalIgnores`.

---

## 9. Next.js 16 Middleware & Cross-Origin File Downloads

### 9.1 Middleware Route Redirection on Backend AI Action Invocations

- **Mistake**: Restricting `isPublicRoute` in `proxy.ts` strictly to `['/sign-in(.*)', '/sign-up(.*)']` and redirecting all unauthenticated requests to `/sign-in`.
- **Symptom**: Backend AI actions (`convex/ai.ts` `generateSpec`) calling `/api/specs/upload` were greeted with HTTP 307 redirects to `/sign-in` HTML, failing with `SyntaxError: Unexpected token '<'` when parsing the response.
- **Root Cause**: Convex action executions run in the Convex serverless cloud and do not carry Clerk browser session cookies.
- **Solution**: Added `/api/specs/upload(.*)` to `isPublicRoute` in `proxy.ts`, and configured `proxy.ts` to return HTTP 401 JSON for unauthenticated API requests rather than redirecting them to the user HTML sign-in page.

### 9.2 Browser Cross-Origin Download Attribute Ignoring Remote Blob URLs

- **Mistake**: In `AISidebar`, triggering downloads by injecting `<a href={spec.filePath} download="...">` where `spec.filePath` is a remote Vercel Blob storage URL.
- **Symptom**: Clicking "Download" opened the Markdown document in a new browser tab instead of triggering a local file save dialog.
- **Root Cause**: The HTML5 `download` attribute is strictly disabled by browsers when pointing to cross-origin URLs.
- **Solution**: Routed downloads through the authenticated internal Next.js API proxy (`/api/specs/[specId]?url=...`), which sets `Content-Disposition: attachment; filename="..."`.

---

## 10. Clerk Authentication & Privacy Browser Shield Traps

### 10.1 Clerk JS Script Blocked by Brave Shields / Ad-Blockers

- **Mistake**: Relying on unhandled client-side `<ClerkProvider>` initialization without an App Router error boundary when users access the app from privacy-focused browsers (Brave, Firefox with strict tracking prevention, or Chrome with uBlock Origin / Privacy Badger).
- **Symptom**: Browser console throws unhandled `ClerkRuntimeError: Clerk: Failed to load Clerk JS (code="failed_to_load_clerk_js")`, crashing into a raw Next.js development error overlay.
- **Root Cause**: Brave Shields and ad-blocker filter lists aggressively identify third-party development domains (`*.clerk.accounts.dev`) as cross-site trackers and block the `<script>` tag from loading.
- **Solution**:
  1. Built custom `app/error.tsx` error boundary that intercepts `failed_to_load_clerk_js` and displays an informative dark technical shield dialog explaining the issue with step-by-step instructions to toggle Shields off for `localhost:3000`.
  2. For production environments, configure a custom domain (e.g. `auth.yourdomain.com`) in the Clerk Dashboard to route auth requests through the first-party domain, completely bypassing ad-blocker filter lists.

---

## 11. Public Link Sharing & Multi-User Permission Stratification

### 11.1 Liveblocks Token Permissions (`session.READ_ACCESS` vs. `session.FULL_ACCESS`)

- **Mistake**: Issuing `session.allow(roomId, session.FULL_ACCESS)` indiscriminately to any user whose presence was approved by token auth.
- **Symptom**: Unauthorized visitors or view-only link recipients could still mutate the collaborative Liveblocks CRDT storage (`room:write`).
- **Root Cause**: Liveblocks permission enforcement is declared server-side in the auth endpoint (`/api/liveblocks-auth`). If the session grants `FULL_ACCESS`, the client can dispatch storage mutations regardless of client-side UI flags.
- **Solution**: Evaluated `project.isReadOnly` in `/api/liveblocks-auth`. If `isReadOnly === true`, call `session.allow(roomId, session.READ_ACCESS)` which assigns `['room:read', 'room:presence:write', 'comments:read']` but denies `room:write`. Client-side mutations are rejected at the protocol layer.

### 11.2 React Flow Node Memoization & Viewport Culling for 100+ Node Graphs

- **Mistake**: Rendering unmemoized custom `CanvasNode`, `CanvasEdge`, and `LiveCursors` components in `ReactFlow` without element culling.
- **Symptom**: In large architectures (100+ nodes), dragging a single node or receiving rapid collaborator cursor moves dropped framerates down to 15-20fps due to full graph re-renders.
- **Root Cause**: Every node movement in React Flow dispatches updated node position props to the entire node collection. Without `React.memo` and viewport culling, hundreds of React components and SVG paths re-render on every animation frame.
- **Solution**:
  1. Wrapped `CanvasNode`, `CanvasEdge`, and `LiveCursors` in `React.memo`.
  2. Configured `onlyRenderVisibleElements={true}` on `<ReactFlow />`, dynamically unmounting out-of-viewport nodes and edges from the DOM tree.
  3. Added `CanvasContextProvider` to distribute read-only status without re-triggering storage listeners.

---

## 12. Network Resiliency & Graceful Degradation in Hybrid Cloud Runtimes

### 12.1 Liveblocks Client Auth Timeout from Serialized Server Hops

- **Mistake**: Serially chaining three remote HTTP round-trips (`Convex query` -> Clerk `currentUser()` API -> Liveblocks `session.authorize()`) inside `/api/liveblocks-auth`.
- **Symptom**: `@liveblocks/client` threw `Authentication failed: Timed out during auth` in browser consoles when network latency or cold-start overhead exceeded `@liveblocks/core`'s 10,000ms `AUTH_TIMEOUT`.
- **Root Cause**: Calling `await currentUser()` executes an outbound HTTP request to `https://api.clerk.com/v1/users/{id}`, whereas `await auth()` decodes identity and user claims directly from the request JWT with zero network overhead. Additionally, `checkProjectAccess` had no bounded query timeout against Convex.
- **Solution**:
  1. Extracted `userId` and decoded claims directly from `auth()` without remote network requests.
  2. Added a 3500ms timeout guard (`Promise.race`) in `checkProjectAccess` to prevent hanging Convex queries.
  3. Added an optional 1200ms `Promise.race` timeout fallback for `currentUser()` only if claims lacked display names.

### 12.2 Missing External LLM Provider Key Unhandled Exception in Serverless Actions

- **Mistake**: Throwing an unhandled server error in `convex/ai.ts` when `process.env.MISTRAL_API_KEY` was missing from the Convex cloud environment.
- **Symptom**: User canvas chat crashed with `[CONVEX A(ai:generateDesign)] Server Error: Uncaught Error: MISTRAL_API_KEY environment variable is not set`, locking the UI in an error state.
- **Root Cause**: Expecting third-party API keys to always be pre-configured before allowing any AI features to execute.
- **Solution**:
  1. Implemented a deterministic offline generator in `convex/ai.ts` that synthesizes valid graph architectures matching user prompt intent (AI/Agentic, E-Commerce, Streaming/Analytics, Serverless, DevOps, Chat, or General Microservices) with layout coordinates and connections.
  2. Added contextual refinement support in offline mode to add/remove components while preserving existing nodes.
  3. Returned an informative user note explaining how to add `MISTRAL_API_KEY` to unlock live LLM reasoning via `npx convex env set MISTRAL_API_KEY <key>`.

### 12.3 Data URL Fallback for Local Development Asset Storage

- **Mistake**: Pointing `filePath` to unresolvable remote placeholder URLs (e.g. `https://blob.vercel-storage.com/...`) when `BLOB_READ_WRITE_TOKEN` was absent in local development.
- **Symptom**: Clicking "Preview" or "Download" on generated specifications returned HTTP 404 or failed network fetches.
- **Solution**: Encoded spec markdown content as a self-contained data URL (`data:text/markdown;charset=utf-8,...`), enabling client preview dialogs and downloads to resolve instantly with zero external storage dependency.

---

## 13. Backend Authorization, SSRF & Convex Action Guards

### 13.1 Unauthenticated Convex Actions & Task Run Queries

- **Mistake**: `convex/ai.ts` (`generateDesign`, `generateSpec`) and `convex/taskRuns.ts` (`getTaskRun`, `getLatestTaskRun`, `getTaskRunsByProject`) did not verify project membership before creating/reading `taskRuns` and invoking Mistral AI.
- **Root Cause**: Relying on UI-layer checks instead of enforcing ownership/collaborator checks at the Convex function boundary.
- **Solution**: Added `internal.projects.verifyMemberAccess` called at the start of every AI action, and enforced `resolveProjectAccess` in all `taskRuns`, `specs`, `presence`, and `projects.getCollaborators` queries.

### 13.2 SSRF & Missing Ownership Checks in Artifact API Routes

- **Mistake**: `/api/specs/[specId]` fetched any arbitrary `?url=` query parameter server-side, `/api/canvas/save` did not verify project write access, and `/api/specs/upload` allowed unauthenticated uploads outside production.
- **Solution**: Verified artifact ownership via Convex before reading or writing Blob storage, matched any `?url=` parameter against the verified `spec.filePath` and `isAllowedArtifactUrl()` whitelist, and required either `x-internal-secret` or authenticated project write membership for uploads.

---

## 14. Interactive Canvas Tool Modes & Node Extensions

### 14.1 Exhaustive Record Typing on NodeShape Union Expansions

- **Mistake**: Adding new shape variants (`text`, `freehand`) to `NODE_SHAPES` without updating helper lookup maps typed with `Record<NodeShape, ...>` (e.g. `SHAPE_PREVIEWS` in `drag-preview.tsx`).
- **Symptom**: TypeScript build failure with `TS2739: Type '{ ... }' is missing the following properties from type 'Record<NodeShape, ...>': text, freehand`.
- **Solution**: Provided dedicated previews for extended shape types and aligned shape lookup records whenever `NODE_SHAPES` union is extended.

### 14.2 SSR-Safe Canvas Export via Dynamic DOM Serializer

- **Mistake**: Importing DOM-heavy canvas rendering libraries (`html-to-image`) statically at module top-level in Next.js Server / Client boundaries.
- **Symptom**: SSR build or hydration warnings due to browser globals (`document`, `window`, SVG foreignObjects) being accessed during server evaluation.
- **Solution**: Dynamically imported `html-to-image` inside the execution scope of `exportCanvasToPng` and `exportCanvasToSvg`, ensuring evaluation happens exclusively in browser event loops.

---

## 15. Liveblocks Authorization & App Settings Customization

### 15.1 Liveblocks 403 Authorization Mismatches & Identity Token Normalization

- **Mistake**: Comparing `identity.tokenIdentifier === project.userId` with strict string equality when Clerk's JWT template in Convex provides a full URI string (`https://domain|user_xyz`) while `project.userId` is stored as `user_xyz`.
- **Symptom**: Users navigating to rooms they created were rejected by `/api/liveblocks-auth` with a 403 Unauthorized error `[Liveblocks "Unauthorized: Unauthorized access to project"]`.
- **Root Cause**: `resolveProjectAccess()` in `convex/lib/access.ts` failed the string equality check when `identity.tokenIdentifier` had a prefix, and also skipped owner verification if `project.orgId` existed.
- **Solution**: Implemented `isOwnerIdentity()` in `convex/lib/access.ts` matching across both `tokenIdentifier` and `subject`/`userId` claims, and allowed verified identity claim forwarding from the Next.js server route `/api/liveblocks-auth` via `CONVEX_INTERNAL_SECRET`.

### 15.2 Vitest Node.js Runtime Storage Isolation for App Settings

- **Mistake**: Directly calling `localStorage.clear()` in unit tests running under Vitest's default `node` environment without a DOM mock.
- **Symptom**: Tests threw `TypeError: Cannot read properties of undefined (reading 'clear')` because Node.js does not provide a default `window.localStorage` implementation.
- **Root Cause**: Next.js App Router hooks that access browser storage must gracefully fall back when `typeof window === 'undefined'`, but unit tests asserting persistence need an in-memory mock when running in a Node.js test runner.
- **Solution**: Created an in-memory `MockLocalStorage` implementation in `test/app-settings.test.ts` bound to `globalThis.localStorage` and `globalThis.window`.

---

## 16. Next.js 16 Cache Components & Prerendering

### 16.1 Runtime Data (`auth()`, `params`, `usePathname()`) Outside `<Suspense>` with `cacheComponents: true`

- **Mistake**: Calling `await auth()` at the top level of `app/page.tsx` and `app/editor/[roomId]/page.tsx`, and rendering client components using `usePathname()` (`GhostSignIn`, `GhostSignUp`) without `<Suspense>` while `cacheComponents: true` is enabled in `next.config.ts`.
- **Symptom**: Next.js 16.4.6 threw `Blocking Route: Next.js encountered runtime data during prerendering` on `/` and `CLIENT_HOOK_DYNAMIC` prerender errors on `/sign-in/[[...sign-in]]` during `next build`.
- **Root Cause**: With `cacheComponents: true`, Next.js requires all runtime request data (`cookies()`, `headers()`, `params`, `auth()`) and dynamic client URL hooks (`usePathname()`) to either be omitted from the static shell or wrapped inside a `<Suspense>` boundary.
- **Solution**:
  1. Removed server-side `await auth()` from `app/page.tsx` and read auth state on the client via `useAuth()` in `PricingSection` (matching `LandingNav`), keeping `/` 100% static.
  2. Wrapped `<GhostSignIn />`, `<GhostSignUp />`, and `EditorRoomContent` (`await params` + `await auth()`) in `<Suspense>` boundaries so their routes prerender cleanly with Partial Prerendering (`◐`).

### 16.2 Calling `"use client"` Module Functions from Server Components During Prerender

- **Mistake**: `app/not-found.tsx` (a server component) imported and *called* `editorButtonClass()` from `components/editor/editor-button.tsx`, a `'use client'` module.
- **Symptom**: Vercel production build failed during static generation: `Attempted to call editorButtonClass() from the server but editorButtonClass is on the client. It's not possible to invoke a client function from the server...` — `next build` aborted on `/_not-found`.
- **Root Cause**: Under the RSC model, every export of a `'use client'` module becomes a client reference on the server. Rendering a client *component* from a server component is fine, but *invoking* an exported function (even a pure className helper) during prerender throws.
- **Solution**: Split pure style helpers into a server-safe module without `'use client'` (`components/editor/editor-button-styles.ts` holds the `cva` variants, size/tone types, and `editorButtonClass()`); `editor-button.tsx` keeps only the interactive `EditorButton` component and re-exports the types. All callers import the class helper from the styles module.
- **Preventative Pattern**: Server components may import client modules only to render components or pass props — never to call functions. Keep shared className/variant helpers in plain modules (`cn`, `cva` are isomorphic); reserve `'use client'` for modules with hooks, events, or browser-only primitives.

### 16.3 Documenting a Production Env Var with an Unreachable Host (`NEXT_PUBLIC_CLERK_PROXY_URL`)

- **Mistake**: `.env.example` documented the production Clerk proxy URL as `https://accounts.ghost-ai-zeta.vercel.app/__clerk/` — a host that does not exist — and it was set verbatim in Vercel's environment variables.
- **Symptom**: Production-only auth breakage: sign-up form rendered but its button silently did nothing (`if (!signUp) return` when Clerk never initializes), and the organisation switcher / user profile popovers hung on infinite skeletons. Local dev worked because `.env.local` omits `NEXT_PUBLIC_CLERK_PROXY_URL`, so Clerk fell back to direct FAPI calls.
- **Root Cause**: `NEXT_PUBLIC_*` values are inlined into the client bundle at build time; the browser routed every Clerk FAPI request to the unreachable `accounts.` host, so the Clerk client never finished bootstrapping (`isLoaded` stayed `false`). Verified by finding the literal dead URL inside the deployed production chunk and by the host failing to respond while the real app answered at `ghost-ai-zeta.vercel.app`.
- **Solution**: Set `NEXT_PUBLIC_CLERK_PROXY_URL=https://<actual-production-domain>/__clerk` (no trailing slash) in Vercel and redeploy (inlined value requires a fresh build). Alternatively, remove the variable entirely — the app's `pk_test_` dev instance works with direct FAPI, so the proxy is only needed when a production domain requires it.
- **Preventative Pattern**: Never document exact deployment URLs from memory — verify the host resolves and answers (curl) before writing it into `.env.example`, and smoke-test a production env var's host right after setting it in the dashboard.

### 16.4 Mistral Model Quota Variance Across Aliases & Liveblocks `useStorage` Reference Equality

- **Mistake**: Assuming all models returned by `GET /v1/models` share the same rate-limit quota, and calling Liveblocks `useStorage(selector)` with a selector that allocates a fresh object without passing `shallow`.
- **Symptom**: `mistral-small-latest` and `magistral-small-latest` immediately returned `429 Rate limit exceeded` with `x-ratelimit-limit-req-minute: 0` on the configured key, while `ministral-14b-latest`, `ministral-8b-latest`, and `codestral-latest` had active quotas (`200 OK`). Additionally, `useStorage(readCanvasSnapshot)` without `shallow` risks React 19 `useSyncExternalStore` infinite render loops because `useStorage` uses strict `===` equality by default.
- **Solution**: Query `/v1/models` and probe candidate models for actual `x-ratelimit-limit-req-minute` & tool-calling support (`ministral-14b-latest`, `ministral-8b-latest`, `codestral-latest`), map legacy aliases gracefully, and always pass `shallow` from `@liveblocks/react` whenever a `useStorage` selector constructs a new object or array.

### 16.5 Root `proxy.ts` Ignored After Migrating App Router to `src/app/`

- **Mistake**: Moving `app/` into `src/app/` during repository reorganization while leaving `proxy.ts` at the repository root instead of `src/proxy.ts`.
- **Symptom**: Next.js 16 built with an empty `.next/server/middleware-manifest.json` (`middleware: {}`), so `clerkMiddleware` never ran: `/__clerk/v1/*` returned 404, `/editor` loaded unauthenticated instead of redirecting to `/sign-in`, `/api/projects` and `/api/ai/*` crashed with 500 (`auth()` called without `clerkMiddleware()`), and `/editor/[roomId]` threw a runtime error.
- **Solution**: Moved `proxy.ts` into `src/proxy.ts` (same level as `src/app/`) and passed normalized `proxyUrl` via `resolveClerkProxyUrl()`. Verify `.next/server/middleware-manifest.json` registers the proxy after any directory restructure.

### 16.6 Next.js 16 `cacheComponents` `HANGING_PROMISE_REJECTION` on `/editor/[roomId]`

- **Mistake**: Running `checkProjectAccess()` (which calls `ConvexHttpClient.query()` raced against `setTimeout`) inside a `<Suspense>` child in `src/app/(workspace)/editor/[roomId]/page.tsx` without awaiting `connection()` first.
- **Symptom**: Vercel production runtime logs emitted `Error checking project access: Error: During prerendering, fetch() rejects when the prerender is complete... digest: 'HANGING_PROMISE_REJECTION'` on `/editor/test-room` when Next.js 16 `cacheComponents` / `partialPrefetching` initiated a prerender pass.
- **Solution**: Call `await connection()` from `next/server` at the start of `EditorRoomContent` (inside `<Suspense>`) so Next.js cleanly defers `auth()` and Convex queries to request time.

### 16.7 `@liveblocks/react-flow` `LiveMap` Layer Ordering & Deletion Semantics

- **Mistake**: Assuming array reordering in `setNodes` updates visual layer order across Liveblocks collaborators, or that filtering arrays in `setNodes`/`setEdges` deletes items from Liveblocks storage.
- **Symptom**: `reorderNodesLayer` had no persistent effect across collaborators because `useLiveblocksFlow` stores nodes in an unordered `LiveMap` (`Object.values(nodesMap)`), and `applyNodeChanges`/`applyEdgeChanges` explicitly ignore `change.type === 'remove'` (deletions only execute via `onDelete` / `deleteElements`).
- **Solution**: Persist layer order on `node.zIndex` (keeping `frame` nodes in a negative tier below foreground nodes), always delete via React Flow's `deleteElements(...)`, and update reconnected edges in place via `setEdges` preserving the edge `id` (`replace` reconciliation) rather than replacing IDs.

### 16.8 AI Tool Opacity Scale Mismatch & Liveblocks Edge `markerEnd` Clearing

- **Mistake**: `normalizeNode` in `convex/model/aiTools.ts` clamped `opacity` to `[0.1, 1]` while `CanvasNode`, `FrameNode`, and `TextNode` divide `data.opacity` by `100`, and `reconcileLiveEdge` in `src/features/editor/lib/room-flow-storage.ts` skipped updating `markerEnd` when its value became `undefined`.
- **Symptom**: Any AI-generated node with an explicit `opacity` rendered near-invisible (`0.01`), and updating an edge's `arrowType` to `'none'` left stale `markerEnd` arrowheads in Liveblocks storage.
- **Solution**: Normalized AI `opacity` to `[10, 100]` (auto-scaling unit decimals `0 < v <= 1` to percentages) and updated `reconcileLiveEdge` to explicitly `existing.delete('markerEnd')` when transitioning from a defined `markerEnd` to `undefined`.

### 16.9 Palette `strokeColor` Precedence & Top-Level `width`/`height` in React Flow Reconciliation

- **Mistake**: `PropertiesPanel.patchColor()` persists both `data.color` and `data.strokeColor` on nodes, and React Flow v12 passes top-level `node.width`/`node.height` (or `measured`) into custom nodes ahead of `node.style.width`. When `update_nodes` in `aiTools.ts` only changed `data.color` and `style.width` without updating `data.strokeColor` or top-level `width`/`height` (and `prepareGraphForAi` stripped `width`/`height`), AI color/resize edits were masked on user-edited nodes.
- **Solution**: Synced `strokeColor` in `update_nodes` whenever a palette `color` changes without an explicit `strokeColor`, preserved `width`/`height` across `prepareGraphForAi` and `update_nodes`, and normalized implicit default style fields in `computeArchitectureDiffs` so unchanged manual nodes are not falsely flagged as `modified`.

### 16.10 Live-Probing NVIDIA NIM `/v1/models` Before Hardcoding Curated Endpoints

- **Mistake**: Initially populating `CURATED_NIM_MODELS` from generic documentation examples (`meta/llama-3.3-70b-instruct`, `qwen/qwen3-235b-a22b`, etc.) and adding `-vl-` to `NON_TOOL_LLM_PATTERNS` without probing the live account's `GET /v1/models` + `POST /v1/chat/completions` first.
- **Symptom**: On the live `integrate.api.nvidia.com/v1` key (33 models), only 1 of 11 assumed IDs existed, `-vl-` blocked `nvidia/nemotron-3.5-super-vl-120b-a12b` (which supports tool calling in ~7.5s), `nvidia/nemotron-3.5-bolt-e4b` returned `400 DEGRADED`, and `nvidia/nemotron-3-ultra-550b-a55b` timed out without `AbortSignal.timeout`.
- **Solution**: Probed all 33 live models with `tools` + `AbortSignal.timeout`, aligned `CURATED_NIM_MODELS` to verified working endpoints (`nvidia/nemotron-3.5-super-vl-120b-a12b`, `nvidia/nemotron-3.5-lightning-30b-a3b`, `qwen/qwen4-35b-a3b`, `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`, `minimaxai/minimax-m3.1-flash`, `poolside/laguna-xs-2.1`), parallelized daily cron probing with timeouts, and added `400`/timeout handling to `isNimFallbackStatus`.
