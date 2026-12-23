# Ghost AI

## Overview

Ghost AI is a real-time collaborative system design workspace. Users describe a system in plain English, an AI agent maps that system onto a shared canvas, collaborators refine the architecture, and the app generates a technical specification from the resulting graph.

## Goals

1. Let authenticated users create and manage architecture projects.
2. Provide a collaborative real-time canvas for system design.
3. Let users import prebuilt starter system designs into the canvas.
4. Let AI generate an initial architecture from a natural language prompt.
5. Let collaborators refine the generated architecture.
6. Convert the final graph into a persistent Markdown technical spec.

## Core User Flow

1. User signs in.
2. User creates or selects a project.
3. User enters the project workspace.
4. User optionally imports a starter system design template into the canvas.
5. User prompts the AI to generate or extend the system design.
6. AI generates nodes and edges in the shared canvas.
7. Collaborators edit and refine the design.
8. User triggers spec generation.
9. App persists the generated Markdown spec.
10. User reviews or downloads the spec.

## Features

### Authentication and Projects

- User sign-in and route protection.
- Project creation, ownership, and collaborator access.
- Project list and workspace navigation.

### Collaborative Canvas

- Shared real-time canvas using Liveblocks and React Flow.
- Live cursors, presence indicators, and node/edge editing.
- Canvas snapshots persisted to Vercel Blob (with metadata in Convex).

### Starter System Designs

- A curated library of prebuilt system design templates.
- Users can import a starter template into the canvas at any point during editing.
- Templates are static canvas snapshots loaded directly into the active room.
- Covers common patterns: monolith, microservices, event-driven, serverless, and more.

### AI Architecture Generation

- AI generates a system design from a user-supplied prompt.
- Output is structured as canvas nodes and edges written into the shared room.
- Generation runs as a durable Convex background action using Cloudflare Workers AI.

### Spec Generation

- The current canvas graph is converted into a Markdown technical specification, optionally guided by custom instructions and a spec template.
- Specs are persisted to Vercel Blob (with a data-URL fallback in local dev) and linked to the project in Convex.
- Users can preview (full GFM Markdown), edit in-app, print/export PDF, and download generated specs.

### Project Lifecycle (Archive, Trash, Pinning, Tags)

- Projects can be tagged, pinned, archived (moved to the Archive view), or moved to Trash.
- Trashed projects are retained for 7 days by default (with higher retention tiers documented for Pro 30d and Team 90d packs) before automatic permanent deletion, and can be restored or permanently deleted from Trash.

## Scope

### In Scope

- Authentication and route protection
- Project creation, ownership, pinning, tagging, archiving, and 7-day Trash retention
- Collaborator access by project and organization invite notifications
- Starter system design template library and import
- Real-time shared canvas with nodes, edges (connect, detach, reconnect), and presence
- AI-powered architecture generation from prompts
- AI-powered Markdown spec generation (with custom instructions & templates) and in-app Markdown editing
- Free public beta pricing posture: strict Starter quotas remain active, and Pro/Team CTAs collect early-access waitlist sign-ups in Convex
- In-app beta feedback submission persisted in Convex
- Public `/privacy` and `/terms` legal pages and optional Sentry error reporting
- Persistent storage for project metadata (Convex) and generated artifacts (Vercel Blob)
- Spec download (Markdown & PDF/print) and canvas export (PNG/SVG/JSON)

### Out Of Scope

- Live payment gateway / Stripe checkout integration (deferred until post-beta)
- Enterprise permission tiers beyond owner, org admin/member, and collaborator
- Persistent AI chat history across reloads (deferred to Pro/Team post-beta)
- Versioned canvas/spec history and review workflows (deferred to Pro/Team post-beta)
- Cross-device workspace settings sync (kept in `localStorage` for beta)
- Mobile-native applications

## Success Criteria

1. A signed-in user can create and open a project.
2. Multiple users can collaborate in the same canvas simultaneously.
3. A user can import a prebuilt starter design into the canvas.
4. AI can generate an architecture into the shared room from a prompt.
5. The graph can be converted into a persisted Markdown spec.
6. Project metadata and generated artifacts are stored in the correct layers.
