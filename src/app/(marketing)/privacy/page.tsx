import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Logo } from '@/components/ui/logo'

export const metadata: Metadata = {
  title: 'Privacy Policy — Ghost AI',
  description: 'How Ghost AI collects, uses, and protects your data during the public beta.',
}

const UPDATED_DATE = 'December 23, 2026'

export default function PrivacyPage() {
  return (
    <main className="min-h-screen w-full bg-bg-base text-text-primary">
      <div className="mx-auto w-full max-w-3xl px-6 py-14 space-y-10">
        <header className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-text-primary hover:opacity-90 transition-opacity"
            >
              <Logo size={22} className="text-accent-primary-text" />
              <span className="font-heading text-base font-bold tracking-tight">Ghost AI</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back home</span>
            </Link>
          </div>

          <div className="space-y-2">
            <h1 className="font-heading text-3xl font-bold tracking-tight">Privacy Policy</h1>
            <p className="text-xs text-text-muted">Last updated {UPDATED_DATE}</p>
          </div>
        </header>

        <article className="space-y-8 text-sm leading-relaxed text-text-secondary">
          <section className="space-y-2.5">
            <h2 className="font-heading text-lg font-semibold text-text-primary">
              1. Information we collect
            </h2>
            <p>
              When you sign in to Ghost AI, our authentication provider (Clerk) supplies your
              account identifier, email address, display name, profile image, and optional
              organization membership. We also store the projects, canvas snapshots, generated
              technical specifications, collaborator emails, waitlist entries, and feedback messages
              you submit.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-heading text-lg font-semibold text-text-primary">
              2. How we use your information
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Operate real-time collaborative rooms, project access controls, and notifications.</li>
              <li>Process AI architecture and specification prompts you explicitly submit.</li>
              <li>Enforce daily usage quotas and protect service availability during the public beta.</li>
              <li>Respond to feedback, bug reports, and waitlist sign-ups.</li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-heading text-lg font-semibold text-text-primary">
              3. Infrastructure &amp; subprocessors
            </h2>
            <p>Ghost AI relies on the following services to run the workspace:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <span className="font-medium text-text-primary">Clerk</span> — authentication,
                sessions, and organization management.
              </li>
              <li>
                <span className="font-medium text-text-primary">Convex</span> — relational database
                for project metadata, invitations, notifications, and quotas.
              </li>
              <li>
                <span className="font-medium text-text-primary">Liveblocks</span> — real-time
                canvas state synchronization, presence, and cursors.
              </li>
              <li>
                <span className="font-medium text-text-primary">Cloudflare Workers AI</span> — LLM
                inference for architecture and technical specification generation.
              </li>
              <li>
                <span className="font-medium text-text-primary">Vercel &amp; Vercel Blob</span> —
                hosting, analytics, speed insights, canvas snapshots, and Markdown spec storage.
              </li>
              <li>
                <span className="font-medium text-text-primary">Sentry</span> (when configured) —
                diagnostic error reporting to diagnose crashes and runtime failures.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-heading text-lg font-semibold text-text-primary">
              4. Sharing &amp; public links
            </h2>
            <p>
              Projects are private by default and visible only to you, invited email collaborators,
              or members of your selected Clerk organization. If you enable a public view-only link,
              anyone with that URL can view the canvas and its specifications.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-heading text-lg font-semibold text-text-primary">
              5. Data retention &amp; deletion
            </h2>
            <p>
              Projects moved to Trash are kept for 7 days on the Starter beta plan before automatic
              permanent deletion, and you can delete a trashed project permanently at any time. To
              request deletion of your account data, waitlist entry, or feedback submission, contact
              us through the in-app feedback dialog.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-heading text-lg font-semibold text-text-primary">
              6. Local storage &amp; cookies
            </h2>
            <p>
              Authentication uses session cookies managed by Clerk. Workspace preferences (such as
              grid style, toolbar density, and default AI preferences) are stored locally in your
              browser&apos;s <code className="font-mono text-xs text-text-primary">localStorage</code>
              .
            </p>
          </section>
        </article>

        <footer className="border-t border-border-default pt-6 flex items-center justify-between text-xs text-text-muted">
          <Link href="/terms" className="hover:text-text-primary transition-colors">
            Terms of Service
          </Link>
          <Link href="/" className="hover:text-text-primary transition-colors">
            Ghost AI Home
          </Link>
        </footer>
      </div>
    </main>
  )
}
