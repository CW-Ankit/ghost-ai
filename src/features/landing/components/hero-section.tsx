import { Big_Shoulders } from 'next/font/google'
import { GhostHeroMascot } from '@/components/illustrations'
import { HeroBackground } from './hero-background'

// If your Next.js version predates the Google Fonts rename, import `Big_Shoulders_Display` instead.
const displayFont = Big_Shoulders({
  subsets: ['latin'],
  weight: ['800', '900'],
})

export function HeroSection() {
  return (
    <section
      id="hero"
      tabIndex={-1}
      className="relative flex min-h-dvh w-full max-w-full flex-col items-center justify-center overflow-hidden px-6 pt-8 pb-28 outline-none sm:pt-10 sm:pb-32"
    >
      <HeroBackground />

      <div className="pointer-events-none relative z-10 flex w-full mt-12 flex-1 flex-col items-center justify-center">
        <div className="relative flex flex-col items-center text-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-16 -inset-y-12 -z-10 bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--bg-base)_72%,transparent)_0%,color-mix(in_srgb,var(--bg-base)_36%,transparent)_58%,transparent_100%)]"
          />

          <div className="relative isolate flex flex-col items-center">
            <h1
              className={`${displayFont.className} pointer-events-none relative z-0 -mb-[0.52em] select-none whitespace-nowrap text-center text-[clamp(6.5rem,19vmin,12.5rem)] leading-[0.82] font-black tracking-[-0.02em] text-text-primary/90 uppercase [word-spacing:-0.08em] drop-shadow-[0_4px_24px_color-mix(in_srgb,var(--bg-base)_85%,transparent)]`}
            >
              GHOST AI
            </h1>

            <div className="pointer-events-auto relative z-10">
              <GhostHeroMascot
                size={800}
                theme="dark"
                className="h-[clamp(17rem,44vmin,27rem)] w-[clamp(17rem,44vmin,27rem)]"
              />
            </div>
          </div>

          <p className="relative z-20 mt-3 max-w-[52ch] text-balance font-sans text-[clamp(0.9375rem,0.85rem+0.42vw,1.125rem)] leading-[1.6] font-normal text-text-secondary drop-shadow-[0_2px_16px_color-mix(in_srgb,var(--bg-base)_90%,transparent)] sm:mt-4">
            Turn living architecture graphs into production specs, API contracts, and threat models.
          </p>
        </div>
      </div>
    </section>
  )
}