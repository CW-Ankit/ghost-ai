# UI Context

## Theme

Dark only. No light mode. The visual language is a dark technical workspace — near-black backgrounds, layered surfaces, and vivid accent colors for interactive elements.

All colors are defined as CSS custom properties in `globals.css` and mapped to Tailwind tokens via `@theme inline`. Components must use these tokens — no hardcoded hex values or raw Tailwind color classes like `zinc-*`.

| Role             | CSS Variable            | Hex / Value               |
| ---------------- | ----------------------- | ------------------------- |
| Page background  | `--bg-base`             | `#000814`                 |
| Deep shell       | `--bg-shell-deep`       | `#00050b`                 |
| Surface          | `--bg-surface`          | `#0b0d11`                 |
| Elevated surface | `--bg-elevated`         | `#12151a`                 |
| Subtle surface   | `--bg-subtle`           | `#1a1e24`                 |
| Default border   | `--border-default`      | `#232830`                 |
| Subtle border    | `--border-subtle`       | `#323842`                 |
| Primary text     | `--text-primary`        | `#e5e5e5`                 |
| Secondary text   | `--text-secondary`      | `#c5c8ce`                 |
| Muted text       | `--text-muted`          | `#8b9098`                 |
| Faint text       | `--text-faint`          | `#5b6069`                 |
| Primary CTA fill | `--accent-primary`      | `#01497c` (deep blue)     |
| Primary text/UI  | `--accent-primary-text` | `#5ba8dc` (accessible)    |
| Primary dim      | `--accent-primary-dim`  | `rgba(1, 73, 124, 0.22)`  |
| AI accent        | `--accent-ai`           | `#01497c` (aliased)       |
| AI text          | `--accent-ai-text`      | `#5ba8dc` (aliased)       |
| Error            | `--state-error`         | `#ff4d4f`                 |
| Success          | `--state-success`       | `#34d399`                 |
| Warning          | `--state-warning`       | `#fbbf24`                 |

Color hierarchy follows the 60-30-10 rule: low-saturation neutral dark surfaces (`#000814`, `#0b0d11`, `#12151a`, `#1a1e24`), neutral borders/muted text, and off-white `#e5e5e5` cover 60%–85% of the UI (including active toggles, tool dock selections, property controls, chat bubbles, minimap, and sidebar/dashboard icons). Solid `#01497c` (with `#e5e5e5` text, 7.42:1) is reserved sparingly (5%–10%) for primary CTAs and brand fills, `#5ba8dc` handles occasional links, focus rings, and transient canvas selection/connection cues, and semantic colors remain strictly for feedback. AI controls share the monochromatic `#01497c` / `#5ba8dc` family.

Tailwind utility names map to these variables. Use `bg-base`, `bg-surface`, `text-copy-primary`, `text-copy-muted`, `border-surface-border`, `text-brand`, `bg-accent-dim`, etc.

## Typography

| Role                  | Font             | Source / CSS Variable                                        |
| --------------------- | ---------------- | ------------------------------------------------------------ |
| UI & Body text        | Google Sans Flex | `app/fonts/GoogleSansFlex-Variable.woff2` (`--font-sans`)    |
| Headings & Titles     | Google Sans Flex | `app/fonts/GoogleSansFlex-Variable.woff2` (`--font-heading`) |
| Code & Technical mono | JetBrains Mono   | `@fontsource/jetbrains-mono` (`--font-mono`)                 |

Google Sans Flex is self-hosted locally via `next/font/local` (`app/fonts/GoogleSansFlex-Variable.woff2`), and JetBrains Mono is self-hosted via `@fontsource`, guaranteeing zero network waterfalls during compilation, maximum rendering crispness, antialiasing, and subpixel rendering.

## Copy

- Use short, direct labels and messages. Remove filler, metaphors, and repeated explanations.
- Keep essential instructions visible. Put optional control details in hover tooltips when useful.
- Use sentence case and plain language across the app.

## Border Radius

Radius increases with surface depth — smaller for inner elements, larger for outer containers.

| Context           | Class         |
| ----------------- | ------------- |
| Inline / small UI | `rounded-xl`  |
| Cards / panels    | `rounded-2xl` |
| Modal / overlay   | `rounded-3xl` |

## Canvas

### Node Color Palette

8 defined color pairs. Each pair specifies a dark node fill and a vivid contrasting text color tuned for readability on the dark canvas. Defined in `types/canvas.ts` as `NODE_COLORS`.

| Node fill | Text color | Character              |
| --------- | ---------- | ---------------------- |
| `#1F1F1F` | `#EDEDED`  | Neutral dark (default) |
| `#10233D` | `#52A8FF`  | Blue                   |
| `#2E1938` | `#BF7AF0`  | Purple                 |
| `#331B00` | `#FF990A`  | Orange                 |
| `#3C1618` | `#FF6166`  | Red                    |
| `#3A1726` | `#F75F8F`  | Pink                   |
| `#0F2E18` | `#62C073`  | Green                  |
| `#062822` | `#0AC7B4`  | Teal                   |

Default node color: `#1F1F1F` with `#EDEDED` text.

### Edge Style

Smooth-step path with an arrow marker. Default edge color: `#f8fafc`. Stroke width is thin — edges are visually secondary to nodes.

### Node Shapes

6 supported shapes, defined in `types/canvas.ts` as `NODE_SHAPES`. Complex shapes (diamond, hexagon, cylinder) are rendered as inline SVGs rather than CSS borders.

- `rectangle` — default general-purpose node
- `diamond` — decision / gateway
- `circle` — event / endpoint
- `pill` — service / process
- `cylinder` — database / storage
- `hexagon` — external system / boundary

### Connection Handles

Small white circular handles, hidden by default, revealed on node hover. Appear at all four sides of a node.

### Canvas Background

React Flow `<Background>` component. Canvas sits on the base background color.

## Component Library

shadcn/ui on top of Tailwind. No custom design system. Components live in `components/ui/`. Use the `shadcn` CLI to add new components rather than writing them from scratch.

### No Unsolicited Pills

Never add pill-shaped options, status badges, or tag chips (`rounded-full` badges/chips/toggles) anywhere in the app unless explicitly requested by the user.

## Layout Patterns

- Editor workspace: full-viewport layout — floating sidebar overlay on the left, center canvas, slide-over AI sidebar on the right.
- Sidebars: floating overlay with dark semi-transparent background (borderless, separated by surface tone and shadow depth).
- Modals, popups, and dialogs: centered overlay (`rounded-3xl` for modals, `rounded-2xl` for popups), dark background with backdrop blur and shadow depth (no outer borders/outlines).
- List rows & menus: borderless flat rows whose background reveals on hover; menu/dialog headers use standalone Lucide stroke icons without boxed icon backgrounds.
- Navbar: top bar with dark background.

## Icons

Lucide React. Stroke-based icons only — no filled variants and no square/rounded icon wrapper boxes in menus or dialog headers. Icon sizes: `h-4 w-4` for inline/menu actions, `h-5 w-5` for buttons/dialog headers, `h-8 w-8` for feature icons in empty states.
