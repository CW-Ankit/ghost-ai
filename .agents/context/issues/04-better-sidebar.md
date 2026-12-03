# 04 - Advanced Project Navigation & Sidebar UX

## Problem Statement

The current `ProjectSidebar` serves as a basic project switcher, but it lacks the utility and polish required for a professional system design workspace. As users scale their number of projects, the current simple list becomes a bottleneck. Specifically:

1. **Discovery Friction**: There is no way to search for a project by name; users must scroll through the entire list.
2. **Lack of Prioritization**: All projects are treated equally, with no way to "Pin" or "Favorite" high-priority architectures.
3. **Static Nature**: The sidebar doesn't communicate the "live" nature of the app—it doesn't show who is currently working in which project.
4. **Visual Rigidity**: The transition and layout are basic, lacking the high-fidelity "technical tool" feel (e.g., smooth sliding, subtle borders, and refined interaction states).
5. **Action Fragmentation**: Sharing a project requires navigating into the workspace first, rather than providing a quick-access entry point from the navigation layer.

## Proposed Solution: The "Power-User" Sidebar

Transform the sidebar from a simple list into a comprehensive project management hub.

### 1. Utility & Organization

- **Real-time Search**: Add a search input at the top of the sidebar to filter projects instantly.
- **Smart Sorting**: Implement sorting toggles (Alphabetical, Recently Modified, Date Created).
- **Project Pinning**: Allow users to "Pin" projects to a dedicated "Favorites" section at the top.
- **Quick-Share**: Add a "Share" icon to each project entry that opens the `ShareDialog` directly without requiring the user to enter the room.

### 2. Collaboration Indicators

- **Live Presence**: Integrate Liveblocks presence to show a subtle "Active" indicator (e.g., a small pulsing green dot) next to projects where other collaborators are currently active.
- **Collaborator Avatars**: Show a mini-stack of avatars for projects with multiple active users.

### 3. Visual & Interaction Polish

- **Refined Motion**: Replace the basic slide with a high-performance transition using `framer-motion` or optimized CSS transforms, incorporating a "blurred glass" backdrop.
- **Technical Aesthetics**: 
  - Add a "dotted grid" background pattern to the sidebar surface.
  - Implement "active" states with a vivid `accent-primary` left-border indicator.
  - Use a more hierarchical typography scale to distinguish between section headers and project names.

---

## Implementation Roadmap

### Phase 1: Filtering & Discovery

- [ ] Add a search input field to `ProjectSidebar`.
- [ ] Implement client-side filtering logic for `myProjects` and `sharedProjects`.
- [ ] Add a "Sort" dropdown with options for A-Z and Recent.

### Phase 2: Pinning & Persistence

- [ ] Update Convex schema to include a `pinned` boolean or a `favorites` table.
- [ ] Implement a `togglePin` mutation in `convex/projects.ts`.
- [ ] Create a "Pinned" section in the UI that overrides the standard list.

### Phase 3: Presence Integration

- [ ] Create a server-side or client-side mechanism to track which `roomId`s have active users.
- [ ] Render "Active" indicators in the project list based on Liveblocks presence data.

### Phase 4: UI/UX Polish

- [ ] Implement smooth sliding transitions and a blurred backdrop.
- [ ] Add the "dotted grid" background to the sidebar surface.
- [ ] Integrate the "Quick-Share" action into the project menu.

## Success Criteria

- [ ] User can find any project in < 2 seconds via search.
- [ ] Favorite projects are always visible at the top regardless of sorting.
- [ ] Users can tell if a collaborator is active in a project without entering the room.
- [ ] The sidebar feels like a native part of a professional IDE (smooth, precise, and visually technical).
- [ ] Sharing a project can be initiated directly from the sidebar.
