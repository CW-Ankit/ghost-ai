# 02 - Making the App "Instant" (Reactive UI)

## Problem Statement

The application currently follows a traditional request-response architecture. Every user action (creating, renaming, or deleting a project) triggers a chain of network requests:
`UI` $\rightarrow$ `Next.js API Route` $\rightarrow$ `Convex Backend` $\rightarrow$ `API Route` $\rightarrow$ `UI`.

This leads to several "friction points" that make the app feel slow:

1. **Network Latency**: The "middleman" (API routes) adds an extra network hop.
2. **Pessimistic Updates**: The UI waits for the server's confirmation before updating, often displaying loading spinners that block user interaction.
3. **Manual State Sync**: The app relies on `router.refresh()` or `router.push()` to update the UI after a mutation, causing a noticeable delay and potential layout shifts.

## Proposed Solution: The Reactive Model

To achieve an "instant" feel, the app must move from a **Request-Response** model to a **Reactive** model using Convex's real-time capabilities.

### 1. Direct Convex Integration

Remove the Next.js API routes for standard CRUD operations and use the `@convex-dev/react` hooks (`useQuery` and `useMutation`) directly in the client components.

* **Benefit**: Eliminates the API route latency.
* **Benefit**: Establishes a WebSocket connection for real-time data pushing.

### 2. Real-time Synchronization

Replace manual refreshes with Convex's automatic subscriptions.

* **Benefit**: When data changes in the database, the UI updates automatically across all open tabs/clients without any manual refresh.

### 3. Optimistic UI Updates

Implement optimistic updates for high-frequency actions.

* **Benefit**: The UI updates the state locally *immediately* upon a user action, assuming success.
* **Benefit**: Zero perceived latency for the user. If the server request fails, the UI rolls back to the previous state and displays an error.

### 4. Non-Blocking Background Sync

Shift from "Loading Spinners" to "Background Sync" indicators.

* **Benefit**: Users can keep interacting with the app while mutations happen in the background.

---

## Implementation Roadmap

### Phase 1: Infrastructure Setup

* [ ] Ensure `ConvexProvider` and `ClerkProvider` are correctly wrapping the application root to allow secure, direct client-side access to Convex.
* [ ] Verify that the Convex schema and functions are optimized for direct client calls.

### Phase 2: Reactive Read Path

* [ ] **Project Listing**: Replace `fetch('/api/projects')` in `ProjectSidebar` with `useQuery(api.projects.list)`.
* [ ] **Project Details**: Replace server-side project fetching with `useQuery(api.projects.get)` in the workspace shell.
* [ ] **Result**: Project lists and project metadata will update in real-time across all clients.

### Phase 3: Reactive Write Path

* [ ] **Create Project**: Replace `/api/projects` POST with `useMutation(api.projects.create)`.
* [ ] **Rename Project**: Replace `/api/projects/[id]` PATCH with `useMutation(api.projects.rename)`.
* [ ] **Delete Project**: Replace `/api/projects/[id]` DELETE with `useMutation(api.projects.remove)`.

### Phase 4: Optimistic Polish

* [ ] Implement `useMutation`'s optimistic update patterns for project renaming.
* [ ] Implement optimistic state for project creation to immediately transition the user into the new workspace.
* [ ] Replace blocking loading states with subtle "Saving..." indicators.

## Success Criteria

* [ ] No `router.refresh()` calls are used for data synchronization.
* [ ] Project names update instantly across multiple open browser tabs.
* [ ] No blocking spinners are used for simple metadata updates (rename/delete).
* [ ] Interaction latency is reduced to nearly 0ms (perceived).
