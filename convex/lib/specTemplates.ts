export interface SpecTemplateOption {
  key: string
  name: string
  tag: string
  description: string
  guidance: string
}

export const SPEC_TEMPLATES: readonly SpecTemplateOption[] = [
  {
    key: 'full-architecture',
    name: 'Full Architecture',
    tag: 'Default',
    description: 'Complete technical spec with components, data flow, HA, security, and SLAs',
    guidance:
      'Produce a comprehensive technical specification covering: 1. Executive Overview, 2. System Components & Topology (Markdown table), 3. Data Flow & Protocols, 4. Infrastructure & HA, 5. Security & Zero-Trust, 6. Observability & SLAs.',
  },
  {
    key: 'api-contracts',
    name: 'API & Data Contracts',
    tag: 'Schemas',
    description: 'Endpoints, event schemas, payload contracts, and storage models',
    guidance:
      'Focus heavily on service boundaries, synchronous REST/gRPC endpoints, asynchronous event payloads, database schemas/indexes, idempotency, and error-handling contracts with concrete Markdown tables and fenced JSON/TypeScript contract examples.',
  },
  {
    key: 'security-review',
    name: 'Security & Threat Model',
    tag: 'AppSec',
    description: 'AuthN/AuthZ boundaries, trust zones, STRIDE threats, and mitigations',
    guidance:
      'Produce a security-focused architecture review covering trust boundaries, authentication/authorization flows, encryption in transit and at rest, secrets management, rate limiting, and a STRIDE threat-and-mitigation Markdown table for the canvas components.',
  },
  {
    key: 'infra-runbook',
    name: 'Infra & Deployment',
    tag: 'SRE',
    description: 'Scaling rules, failover topology, CI/CD, and incident runbook',
    guidance:
      'Produce an infrastructure and reliability specification covering compute topology, autoscaling thresholds, multi-AZ/multi-region failover, backup RPO/RTO targets, deployment rollouts, alerting SLOs, and operational runbooks.',
  },
  {
    key: 'adr-brief',
    name: 'Architecture Decision',
    tag: 'ADR',
    description: 'Concise RFC / ADR summarizing context, trade-offs, and consequences',
    guidance:
      'Write a crisp Architecture Decision Record (ADR) covering Context, System Topology Summary, Key Architectural Decisions & Trade-offs (table), Rejected Alternatives, Risks, and Implementation Milestones.',
  },
] as const

export const DEFAULT_SPEC_TEMPLATE_KEY = 'full-architecture'

export function resolveSpecTemplate(key?: string): SpecTemplateOption {
  if (!key) return SPEC_TEMPLATES[0]
  return SPEC_TEMPLATES.find((t) => t.key === key) ?? SPEC_TEMPLATES[0]
}

import { PLAN_CONFIGS } from './plans'

export const DEFAULT_TRASH_RETENTION_DAYS = PLAN_CONFIGS.starter.trashRetentionDays

export interface RetentionTierOption {
  id: 'starter' | 'pro' | 'team'
  name: string
  retentionDays: number
  priceLabel: string
  summary: string
}

export const TRASH_RETENTION_TIERS: readonly RetentionTierOption[] = [
  {
    id: 'starter',
    name: PLAN_CONFIGS.starter.name,
    retentionDays: PLAN_CONFIGS.starter.trashRetentionDays,
    priceLabel: 'Free',
    summary: `Current plan — trashed canvases are kept for ${PLAN_CONFIGS.starter.trashRetentionDays} days before automatic deletion.`,
  },
  {
    id: 'pro',
    name: PLAN_CONFIGS.pro.name,
    retentionDays: PLAN_CONFIGS.pro.trashRetentionDays,
    priceLabel: `$${PLAN_CONFIGS.pro.priceUsdPerMonth} / mo`,
    summary: `Extended ${PLAN_CONFIGS.pro.trashRetentionDays}-day Trash recovery window plus unlimited projects and higher AI limits.`,
  },
  {
    id: 'team',
    name: PLAN_CONFIGS.team.name,
    retentionDays: PLAN_CONFIGS.team.trashRetentionDays,
    priceLabel: `$${PLAN_CONFIGS.team.priceUsdPerMonth} / mo`,
    summary: `${PLAN_CONFIGS.team.trashRetentionDays}-day Trash retention archive for organizations with shared access controls.`,
  },
] as const
