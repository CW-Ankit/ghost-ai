# 05 - Advanced Project Dashboard & Visual Insights

## Problem Statement

The current `ProjectDashboard` provides a clean, functional entry point to the application, but it operates as a static directory. It lacks the "at-a-glance" intelligence expected from a modern design tool. Users currently have to enter a project to know its complexity, recent activity, or current state.

Specifically:
1.  **Lack of Visual Context**: Project cards are text-heavy. There is no visual indication of what the architecture actually looks like without opening the room.
2.  **Missing Activity Insights**: There is no information on when a project was last modified or who the last contributor was.
3.  **Binary Organization**: The "My Projects" vs "Shared" split is a good start, but as the project count grows, the lack of search, tags, or folders will make the dashboard overwhelming.
4.  **Single-View Constraint**: The grid view is aesthetically pleasing but inefficient for users managing dozens of projects who might prefer a dense list view for rapid scanning.

## Proposed Solution: The "Intelligence" Hub

Transform the dashboard from a simple list of links into a visual management hub that provides immediate insight into every architecture.

### 1. Visual Previews (The "Canvas Snapshot")
- **Automatic Thumbnails**: Implement a system to generate and store a low-resolution snapshot of the canvas.
- **Hover Previews**: On hover, show a slightly enlarged, interactive preview of the architecture.
- **Dynamic State**: Use a "Preview" mode in the card that shows a simplified version of the node count and primary technology used.

### 2. Enhanced Metadata & Intelligence
- **Activity Feed**: Add a "Last edited [X] hours ago by [User]" label to each card.
- **Complexity Metrics**: Display a "Node Count" or "Edge Count" badge to give a sense of the project's scale.
- **Status Indicators**: Expand the `status` field (DRAFT, ARCHIVED, REVIEW) with color-coded badges.

### 3. Advanced Navigation & Layout
- **View Toggles**: Allow users to switch between **Grid View** (visual/exploratory) and **List View** (dense/administrative).
- **Dashboard Search**: Implement a global search bar that filters projects across both "My" and "Shared" tabs.
- **Recent Projects**: Add a "Recent" section at the top of the dashboard featuring the 3-5 most recently accessed projects for instant reentry.

---

## Implementation Roadmap

### Phase 1: Metadata & Discovery
- [ ] Integrate a search bar into the `ProjectDashboard` header.
- [ ] Update `ProjectCard` to display "Last Modified" and "Contributor" information.
- [ ] Implement a "Recent" projects rail at the top of the dashboard.

### Phase 2: Layout Flexibility
- [ ] Create a `ListView` component for projects.
- [ ] Implement a toggle switch to swap between `GridView` and `ListView`.
- [ ] Add "Bulk Action" checkboxes to the List View for mass archiving or deletion.

### Phase 3: Visual Previews (The "Snapshot" System)
- [ ] Develop a mechanism to capture the current canvas state as a simplified JSON "summary" or image.
- [ ] Implement the `CanvasPreview` component inside the `ProjectCard`.
- [ ] Set up a background task (Trigger.dev) to update snapshots whenever a project is saved.

## Success Criteria

- [ ] User can identify a project by its visual layout without reading the title.
- [ ] Users can jump back into their most recent work in a single click.
- [ ] Project scale (complexity) is apparent from the dashboard via metadata.
- [ ] The dashboard remains performant and responsive even with 100+ projects.
- [ ] Users can rapidly switch between a visual and a dense administrative view.
