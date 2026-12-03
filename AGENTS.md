<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

## Application Building Context

Read the following files in order before implementing or making any architectural decision:

1. `.agents/context/project-overview.md` — product definition, goals, features, and scope
2. `.agents/context/architecture-context.md` — system structure, boundaries, storage model, and invariants
3. `.agents/context/ui-context.md` — theme, colors, typography, canvas design, and component conventions
4. `.agents/context/code-standards.md` — implementation rules and conventions
5. `.agents/context/ai-workflow-rules.md` — development workflow, scoping rules, and delivery approach
6. `.agents/context/lessons-learned.md` — log of mistakes, postmortems, edge cases, and architectural lessons
7. `.agents/context/progress-tracker.md` — current phase, completed work, open questions, and next steps
8. `.agents/context/file-structure-and-naming.md` — repository layout, file naming standards, and architectural boundaries

Update `.agents/context/progress-tracker.md` after each meaningful implementation change and record new edge cases or mistakes in `.agents/context/lessons-learned.md`. Use them for your memory management and make sure to check them before starting any work.

If implementation changes the architecture, scope, or standards documented in the context files, update the relevant file before continuing.
