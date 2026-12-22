import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import { ClerkProvider } from '@clerk/nextjs'
import { shadcn } from '@clerk/ui/themes'
import ConvexClientProvider from '@/providers/convex-client-provider'
import { CustomCursor } from '@/components/layouts/custom-cursor'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { resolveClerkProxyUrl, resolveClerkRouteUrl } from '@/lib/clerk-proxy'

const googleSansFlex = localFont({
  src: './fonts/GoogleSansFlex-Variable.woff2',
  variable: '--font-google-sans-flex',
  weight: '100 900',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'GHOST AI — Collaborative Architecture Canvas',
  description: 'Design system architectures together with AI.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const clerkProxyUrl = resolveClerkProxyUrl()
  const signInUrl = resolveClerkRouteUrl(process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL, '/sign-in')
  const signUpUrl = resolveClerkRouteUrl(process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL, '/sign-up')
  const afterSignInUrl = resolveClerkRouteUrl(
    process.env.NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL,
    '/editor'
  )
  const afterSignUpUrl = resolveClerkRouteUrl(
    process.env.NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL,
    '/editor'
  )

  return (
    <html lang="en" className={`${googleSansFlex.variable} dark h-full antialiased`}>
      <body
        className="min-h-full flex flex-col font-sans selection:bg-accent-primary/35 selection:text-text-primary"
        suppressHydrationWarning
      >
        <ClerkProvider
          {...(clerkProxyUrl ? { proxyUrl: clerkProxyUrl } : {})}
          signInUrl={signInUrl}
          signUpUrl={signUpUrl}
          signInFallbackRedirectUrl={afterSignInUrl}
          signUpFallbackRedirectUrl={afterSignUpUrl}
          appearance={{
            cssLayerName: 'clerk',
            theme: shadcn,
            variables: {
              colorPrimary: 'var(--accent-primary)',
              colorPrimaryForeground: 'var(--text-primary)',
              colorBackground: 'var(--bg-surface)',
              colorForeground: 'var(--text-primary)',
              colorMuted: 'var(--bg-subtle)',
              colorMutedForeground: 'var(--text-muted)',
              colorNeutral: 'var(--text-primary)',
              colorBorder: 'rgba(229, 229, 229, 0.08)',
              colorInput: 'var(--bg-base)',
              colorInputForeground: 'var(--text-primary)',
              colorRing: 'var(--accent-primary-text)',
              colorModalBackdrop: 'color-mix(in srgb, var(--bg-base) 78%, transparent)',
              colorDanger: 'var(--state-error)',
              colorSuccess: 'var(--state-success)',
              borderRadius: '0.75rem',
              fontFamily: 'var(--font-sans)',
              fontFamilyButtons: 'var(--font-sans)',
            },
            elements: {
              rootBox: 'bg-transparent',
              cardBox:
                'w-full bg-bg-surface/95! backdrop-blur-2xl border-0! rounded-2xl shadow-2xl! overflow-hidden',
              card: 'bg-transparent shadow-none border-0 p-6 sm:p-8',
              headerTitle: 'font-heading text-xl font-semibold tracking-tight text-text-primary',
              headerSubtitle: 'text-sm text-text-muted',
              socialButtonsBlockButton:
                'bg-bg-elevated hover:bg-bg-subtle border border-white/[0.08] text-text-primary rounded-xl h-10 transition-colors',
              dividerLine: 'bg-white/[0.08]',
              dividerText: 'text-xs text-text-muted uppercase tracking-wider',
              formFieldLabel: 'text-xs font-medium text-text-secondary',
              input:
                'bg-bg-base/85! dark:bg-bg-base/85! border border-white/[0.09]! text-text-primary placeholder:text-text-faint rounded-xl h-10 focus:border-accent-primary-text focus:ring-1 focus:ring-accent-primary-text',
              formButtonPrimary:
                'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--accent-primary)_88%,white)_0%,var(--accent-primary)_100%)]! hover:brightness-110 text-primary-foreground font-semibold rounded-xl h-10 shadow-[inset_0_1px_0_rgba(229,229,229,0.25),0_8px_20px_-6px_color-mix(in_srgb,var(--accent-primary)_50%,transparent)] transition-all',
              footer: 'bg-white/[0.025] border-0!',
              footerActionText: 'text-text-muted text-xs',
              footerActionLink: 'text-accent-primary-text hover:text-text-primary font-medium',
              popoverBox:
                'bg-bg-surface! border-0! rounded-2xl shadow-2xl! overflow-hidden',
              userButtonPopoverMain: 'bg-bg-surface',
              userButtonPopoverActions: 'border-0!',
              userButtonPopoverActionButton:
                'text-text-secondary hover:text-text-primary hover:bg-white/[0.06]',
              userButtonPopoverFooter: 'bg-white/[0.02] border-0!',
              userButtonAvatarBox: 'h-8 w-8',
              modalContent: 'bg-transparent! border-0! shadow-none!',
            },
          }}
        >
          <ConvexClientProvider>{children}</ConvexClientProvider>
        </ClerkProvider>
        <CustomCursor />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
