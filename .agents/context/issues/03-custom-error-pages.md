# 03 - High-Fidelity Custom Error Experiences

## Problem Statement

Currently, the application relies on default Next.js error handling or basic, minimal components (like `AccessDenied`). This creates a "broken" feeling when a user hits an error, contrasting sharply with the high-fidelity, polished experience of the rest of the workspace.

Errors are not just failures; they are part of the user journey. A poor error page is a dead end, whereas a high-quality error page is a guide that helps the user recover and return to their flow.

### Current Gaps

1. **Generic 404s**: Users hitting a wrong URL see a default page that doesn't match the Ghost AI aesthetic.
2. **Cold "Access Denied"**: The current forbidden state is a simple message without clear paths for the user to request access or return to their dashboard.
3. **Unmanaged 500s**: Unexpected crashes lead to a jarring experience instead of a branded "Something went wrong" state.
4. **Lack of Guidance**: Errors provide the "what" (e.g., "Not Found") but not the "how" (e.g., "Try searching for your project in the dashboard").

## Proposed Solution: The "Guided Recovery" System

Create a suite of custom error pages that adhere to the **Dark Technical Workspace** theme and provide actionable recovery paths.

### 1. The "Ghosted" 404 (Not Found)
- **Visuals**: A technical, slightly glitchy aesthetic. Perhaps a "lost node" graphic or an empty canvas representation.
- **Contextual Help**: 
  - If the URL looks like a project (`/editor/[id]`), suggest that the project might have been deleted or the ID is mistyped.
  - Provide a prominent "Return to Dashboard" button.
- **Search Integration**: A small search bar to help the user find a project if they landed here by mistake.

### 2. The "Locked Gate" 403 (Forbidden/Access Denied)
- **Visuals**: An "Access Restricted" motif—using the `Lock` icon and a more guarded, secure aesthetic.
- **Actionable Recovery**:
  - "Request Access" button that triggers a notification to the project owner.
  - "Switch Account" option if the user might be logged in with the wrong email.
  - "Go back to my projects" as a fallback.

### 3. The "System Crash" 500 (Internal Server Error)
- **Visuals**: A "System Failure" diagnostic look—using mono-spaced fonts and perhaps a mock "error log" snippet to fit the technical theme.
- **Recovery**:
  - "Retry" button to attempt a page reload.
  - "Report Issue" link that opens a support channel or GitHub issue.
  - Clear, non-technical explanation that the team has been notified.

---

## Implementation Roadmap

### Phase 1: Foundation & Global Pages

- [ ] Create a shared `ErrorState` layout component (handles the background, centering, and common typography).
- [ ] Implement the global `app/not-found.tsx` page.
- [ ] Implement the global `app/error.tsx` (the Error Boundary) to catch unexpected crashes.

### Phase 2: Domain-Specific Recovery

- [ ] Redesign the `AccessDenied` component into a full-page experience.
- [ ] Add "Request Access" logic (Convex mutation to notify owner).
- [ ] Implement a specific "Invalid Room ID" state for the `/editor/[roomId]` route.

### Phase 3: Polish & Interaction

- [ ] Add subtle animations (e.g., a floating "lost" node) using `framer-motion`.
- [ ] Ensure full responsiveness across mobile and desktop.
- [ ] Implement a "Breadcrumb" return path on all error pages.

## Success Criteria

- [ ] Zero default Next.js error pages are visible to the user.
- [ ] Every error page provides at least one clear "Exit" or "Recovery" action.
- [ ] Error pages are visually consistent with the `bg-base` and `accent-primary` design system.
- [ ] The "Access Denied" state leads to a logical request-access flow rather than a dead end.
