# Code Standards

## General

- Keep modules small and single-purpose.
- Fix root causes — do not layer workarounds.
- Do not mix unrelated concerns in one component or route.
- Respect the system boundaries defined in `architecture-context.md`.
- Never use emojis in the codebase.
- Never add pill-shaped badges, chips, or pill options (`rounded-full` status pills, tag chips, or pill toggles) anywhere in the app unless explicitly requested by the user.

## TypeScript

- Strict mode is required throughout the project.
- Avoid `any`; use explicit interfaces or narrowly scoped types.
- Validate unknown external input at system boundaries before trusting it.
- Use `interface` for object contracts.

## Next.js

- Default to React Server Components.
- Add `"use client"` only when the component needs browser interactivity, hooks, or real-time state.
- Keep route handlers focused on a single responsibility.
- Long-running work belongs in background tasks, not in request handlers.

## Styling

- Use CSS custom property tokens defined in `globals.css` — no raw Tailwind color classes like `zinc-*` or hardcoded hex values.
- Reference tokens through their Tailwind utility names: `bg-base`, `text-copy-primary`, `border-surface-border`, `text-brand`, etc.
- Maintain the border radius scale: `rounded-xl` for small elements, `rounded-2xl` for cards, `rounded-3xl` for modals.

## API Routes

- Validate and parse request input before any logic runs.
- Enforce auth and project ownership checks before any mutation.
- Return consistent, predictable response shapes.
- Keep route handlers thin — push complexity into shared modules or background tasks.

## Data and Storage

- Project metadata and relationships belong in Convex.
- Canvas snapshots and generated specs belong in Vercel Blob; Convex stores only the blob URL reference.
- Do not store large generated content directly in the database.
- Task run records are first-class relational data — treat ownership and run IDs as verified before any token issuance.

## File Organization

- `src/lib/` — shared infrastructure: server-only helpers (`src/lib/server/`), canvas types (`src/lib/canvas/types.ts`), search, templates, and utilities.
- `convex/` — database schema, thin entrypoints (`convex/*.ts`), domain models (`convex/model/`), and backend utilities (`convex/lib/`).
- `src/components/` — domain-agnostic UI primitives (`ui/`), illustrations, and shared layouts.
- `src/features/` — domain vertical slices (`auth/`, `landing/`, `dashboard/`, `editor/`).
- `src/app/` — Next.js App Router pages, route groups, and API route handlers (`src/app/api/`).
- Name files after the responsibility they contain, not the technology. See `.agents/context/file-structure-and-naming.md` for full naming and boundary rules.
