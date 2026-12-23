import { BuiltWithMarquee } from '@/features/landing'
import { FeaturesBento } from '@/features/landing'
import { HeroSection } from '@/features/landing'
import { LandingFooter } from '@/features/landing'
import { LandingNav } from '@/features/landing'
import { PricingSection } from '@/features/landing'

export default function Home() {
  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-bg-base">
      <HeroSection />

      <FeaturesBento />

      <BuiltWithMarquee />

      <PricingSection />

      <LandingFooter />

      <LandingNav />
    </main>
  )
}
