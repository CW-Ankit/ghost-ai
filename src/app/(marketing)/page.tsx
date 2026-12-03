import { BuiltWithMarquee } from '@/features/landing'
import { FeaturesBento } from '@/features/landing'
import { HeroBackground } from '@/features/landing'
import { LandingNav } from '@/features/landing'
import { PricingSection } from '@/features/landing'

export default function Home() {
  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-bg-base">
      <section
        id="hero"
        tabIndex={-1}
        className="relative flex h-dvh w-full max-w-full items-center justify-center overflow-hidden px-6 pb-24 outline-none"
      >
        <HeroBackground />
        <h1 className="pointer-events-none relative z-10 select-none font-heading text-6xl font-bold tracking-tight text-text-primary drop-shadow-[0_4px_24px_rgba(8,8,9,0.85)] sm:text-7xl md:text-8xl">
          Ghost AI
        </h1>
      </section>

      <FeaturesBento />

      <BuiltWithMarquee />

      <PricingSection />

      <LandingNav />
    </main>
  )
}
