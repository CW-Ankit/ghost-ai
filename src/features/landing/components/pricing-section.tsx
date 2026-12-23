'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { Check, Rocket, Sparkles, Users } from 'lucide-react'
import { PLAN_CONFIGS, formatTokenBudget } from '@/convex/lib/plans'
import {
  WaitlistDialog,
  type WaitlistPlanInterest,
} from '@/components/layouts/waitlist-dialog'
import PixelCard from './pixel-card'
import { cn } from '@/lib/utils'

interface PricingTier {
  id: 'starter' | 'pro' | 'team'
  name: string
  tagline: string
  price: number
  popular?: boolean
  featured?: boolean
  ctaLabel: string
  icon: ReactNode
  colors: string[]
  glowColor: string
  shape: 'square' | 'circle' | 'diamond'
  trigger: 'hover' | 'always'
  gap: number
  pixelSize: number
  opacity: number
  introDelay: number
  features: string[]
}

const TIERS: PricingTier[] = [
  {
    id: 'starter',
    name: PLAN_CONFIGS.starter.name,
    tagline: PLAN_CONFIGS.starter.tagline,
    price: PLAN_CONFIGS.starter.priceUsdPerMonth,
    ctaLabel: 'Open Studio',
    icon: <Sparkles className="h-5 w-5 text-text-primary" />,
    colors: ['var(--text-primary)', 'var(--text-secondary)', 'var(--border-subtle)'],
    glowColor: 'var(--text-secondary)',
    shape: 'square',
    trigger: 'hover',
    gap: 9,
    pixelSize: 1.6,
    opacity: 0.25,
    introDelay: 0,
    features: [
      `${PLAN_CONFIGS.starter.maxProjects} active projects`,
      `${PLAN_CONFIGS.starter.maxDesignRunsPerDay} AI designs & ${PLAN_CONFIGS.starter.maxSpecRunsPerDay} spec / day`,
      `${formatTokenBudget(PLAN_CONFIGS.starter.maxTokensPerDay)} tokens/day · Fast model only`,
      `${PLAN_CONFIGS.starter.trashRetentionDays}-day Trash retention`,
    ],
  },
  {
    id: 'pro',
    name: PLAN_CONFIGS.pro.name,
    tagline: PLAN_CONFIGS.pro.tagline,
    price: PLAN_CONFIGS.pro.priceUsdPerMonth,
    popular: true,
    featured: true,
    ctaLabel: 'Join Pro waitlist',
    icon: <Rocket className="h-5 w-5 text-text-primary" />,
    colors: ['var(--text-primary)', 'var(--accent-primary-text)', 'var(--accent-primary)'],
    glowColor: 'var(--accent-primary-text)',
    shape: 'square',
    trigger: 'always',
    gap: 7,
    pixelSize: 1.6,
    opacity: 0.32,
    introDelay: 90,
    features: [
      'Unlimited active projects',
      `${PLAN_CONFIGS.pro.maxDesignRunsPerDay} AI designs & ${PLAN_CONFIGS.pro.maxSpecRunsPerDay} specs / day`,
      `${formatTokenBudget(PLAN_CONFIGS.pro.maxTokensPerDay)} tokens/day · All models`,
      `${PLAN_CONFIGS.pro.trashRetentionDays}-day Trash retention`,
    ],
  },
  {
    id: 'team',
    name: PLAN_CONFIGS.team.name,
    tagline: PLAN_CONFIGS.team.tagline,
    price: PLAN_CONFIGS.team.priceUsdPerMonth,
    ctaLabel: 'Join Team waitlist',
    icon: <Users className="h-5 w-5 text-text-primary" />,
    colors: ['var(--text-primary)', 'var(--text-secondary)', 'var(--border-subtle)'],
    glowColor: 'var(--text-secondary)',
    shape: 'diamond',
    trigger: 'hover',
    gap: 9,
    pixelSize: 1.6,
    opacity: 0.3,
    introDelay: 180,
    features: [
      'Unlimited shared workspaces',
      `${PLAN_CONFIGS.team.maxDesignRunsPerDay} AI designs & ${PLAN_CONFIGS.team.maxSpecRunsPerDay} specs / day`,
      `${formatTokenBudget(PLAN_CONFIGS.team.maxTokensPerDay)} tokens/day · All models`,
      `${PLAN_CONFIGS.team.trashRetentionDays}-day Trash retention`,
    ],
  },
]

interface PricingSectionProps {
  isSignedIn?: boolean
}

export function PricingSection({ isSignedIn: initialSignedIn = false }: PricingSectionProps) {
  const { isLoaded, isSignedIn } = useAuth()
  const showOpenStudio = isLoaded ? Boolean(isSignedIn) : initialSignedIn
  const starterHref = showOpenStudio ? '/editor' : '/sign-up'
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const [waitlistPlan, setWaitlistPlan] = useState<WaitlistPlanInterest>('pro')

  const openWaitlist = (plan: WaitlistPlanInterest) => {
    setWaitlistPlan(plan)
    setWaitlistOpen(true)
  }

  return (
    <section
      id="pricing"
      tabIndex={-1}
      className="mx-auto w-full max-w-6xl scroll-mt-8 space-y-10 px-6 pt-12 pb-36 outline-none"
    >
      <div className="max-w-2xl space-y-3">
        <p className="font-mono text-xs font-medium tracking-[0.14em] text-text-muted uppercase">
          Pricing
        </p>
        <h2 className="font-heading text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
          Free during public beta.
        </h2>
        <p className="text-sm leading-relaxed text-text-secondary sm:text-base">
          Start on Starter today. Join the waitlist for Pro and Team plans.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {TIERS.map((tier) => (
          <PixelCard
            key={tier.id}
            colors={tier.colors}
            glowColor={tier.glowColor}
            shape={tier.shape}
            origin="pointer"
            gap={tier.gap}
            pixelSize={tier.pixelSize}
            speed={22}
            revealDuration={600}
            spotlight={0.65}
            glow={0.45}
            opacity={tier.opacity}
            fade={0.35}
            trigger={tier.trigger}
            radius={24}
            clickPulse
            intro
            introDelay={tier.introDelay}
            theme="dark"
            className="h-full min-h-[380px] w-full"
          >
            <div className="flex h-full w-full flex-col justify-between gap-7 p-6 sm:p-7">
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[linear-gradient(180deg,var(--bg-subtle)_0%,var(--bg-elevated)_100%)] shadow-[inset_0_1px_0_rgba(229,229,229,0.14),inset_0_0_0_1px_rgba(229,229,229,0.08),0_6px_14px_-4px_rgba(0,0,0,0.85)]">
                      {tier.icon}
                    </span>
                    <h3 className="font-heading text-base font-semibold text-text-primary">
                      {tier.name}
                    </h3>
                  </div>

                  {tier.popular && (
                    <span className="text-xs font-medium text-text-secondary">Popular</span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-heading text-4xl font-bold tracking-tight text-text-primary">
                      ${tier.price}
                    </span>
                    <span className="text-sm text-text-muted">/month</span>
                  </div>
                  <p className="text-sm text-text-muted">{tier.tagline}</p>
                </div>

                <ul className="space-y-3">
                  {tier.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-2.5 text-sm text-text-secondary"
                    >
                      <Check
                        className={cn(
                          'h-4 w-4 shrink-0',
                          tier.featured ? 'text-accent-primary-text' : 'text-text-muted'
                        )}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {tier.id === 'starter' ? (
                <Link
                  href={starterHref}
                  className={cn(
                    'inline-flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium transition-[transform,filter,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary-text',
                    'bg-[linear-gradient(180deg,var(--bg-subtle)_0%,var(--bg-elevated)_100%)] text-text-primary shadow-[inset_0_1px_0_rgba(229,229,229,0.12),inset_0_0_0_1px_rgba(229,229,229,0.08),0_8px_18px_-6px_rgba(0,0,0,0.85)] hover:brightness-110'
                  )}
                >
                  {tier.ctaLabel}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => openWaitlist(tier.id === 'team' ? 'team' : 'pro')}
                  className={cn(
                    'inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl text-sm font-medium transition-[transform,filter,background-color] duration-200 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-primary-text',
                    tier.featured
                      ? 'bg-[linear-gradient(180deg,color-mix(in_oklab,var(--accent-primary)_88%,white)_0%,var(--accent-primary)_100%)] font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(229,229,229,0.22),0_10px_24px_-6px_color-mix(in_srgb,var(--accent-primary)_55%,transparent)] hover:brightness-110'
                      : 'bg-[linear-gradient(180deg,var(--bg-subtle)_0%,var(--bg-elevated)_100%)] text-text-primary shadow-[inset_0_1px_0_rgba(229,229,229,0.12),inset_0_0_0_1px_rgba(229,229,229,0.08),0_8px_18px_-6px_rgba(0,0,0,0.85)] hover:brightness-110'
                  )}
                >
                  {tier.ctaLabel}
                </button>
              )}
            </div>
          </PixelCard>
        ))}
      </div>

      <WaitlistDialog
        open={waitlistOpen}
        onOpenChange={setWaitlistOpen}
        defaultPlan={waitlistPlan}
        source={`pricing_${waitlistPlan}`}
      />
    </section>
  )
}
