'use client'

import React from 'react'
import { type LucideIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

export interface SettingsNavItem<T extends string> {
  id: T
  label: string
  icon: LucideIcon
}

interface SettingsModalShellProps<T extends string> {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  subtitle: string
  navLabel: string
  navItems: ReadonlyArray<SettingsNavItem<T>>
  activeTab: T
  onSelectTab: (tab: T) => void
  sidebarFooter?: React.ReactNode
  maxWidthClassName?: string
  children: React.ReactNode
}

/**
 * Shared two-column modal layout for settings pop-ups with responsive tab rail
 * and independently scrollable content pane.
 */
export function SettingsModalShell<T extends string>({
  open,
  onOpenChange,
  title,
  subtitle,
  navLabel,
  navItems,
  activeTab,
  onSelectTab,
  sidebarFooter,
  maxWidthClassName = 'sm:max-w-[840px]',
  children,
}: SettingsModalShellProps<T>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className={cn(
          'w-[calc(100vw-1.5rem)] h-[min(86vh,680px)] p-0 gap-0 overflow-hidden bg-bg-base border border-border-default shadow-2xl',
          maxWidthClassName
        )}
      >
        <div className="flex h-full w-full flex-col overflow-hidden sm:flex-row">
          <aside className="flex shrink-0 flex-col justify-between border-b border-border-default bg-bg-surface p-3.5 sm:w-54 sm:border-b-0 sm:border-r sm:p-4">
            <div className="space-y-4 sm:space-y-5">
              <div className="px-1">
                <DialogTitle className="font-heading text-base font-semibold tracking-tight text-text-primary">
                  {title}
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs text-text-muted">
                  {subtitle}
                </DialogDescription>
              </div>

              <nav
                role="tablist"
                aria-label={navLabel}
                className="flex gap-1 overflow-x-auto no-scrollbar sm:flex-col sm:gap-1"
              >
                {navItems.map((item) => {
                  const Icon = item.icon
                  const isActive = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onSelectTab(item.id)}
                      className={cn(
                        'flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer sm:w-full',
                        isActive
                          ? 'bg-accent-primary-dim text-accent-primary'
                          : 'text-text-muted hover:bg-bg-elevated hover:text-text-primary'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-accent-primary' : 'text-text-muted'
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  )
                })}
              </nav>
            </div>

            {sidebarFooter && (
              <div className="hidden border-t border-border-default pt-3.5 sm:block">
                {sidebarFooter}
              </div>
            )}
          </aside>

          <main className="min-h-0 min-w-0 flex-1 overflow-hidden">
            <GhostScrollArea
              orientation="vertical"
              className="h-full"
              viewportClassName="px-4 py-5 sm:px-7 sm:py-6"
            >
              <div role="tabpanel" className="space-y-6 animate-in fade-in duration-150">
                {children}
              </div>
            </GhostScrollArea>
          </main>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function SettingsSectionHeader({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div>
      <h3 className="text-base font-semibold tracking-tight text-text-primary">{title}</h3>
      <p className="mt-0.5 text-xs text-text-muted">{description}</p>
    </div>
  )
}

export function SettingsGroup({
  title,
  action,
  children,
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h4 className="text-xs font-medium text-text-muted">{title}</h4>
        {action}
      </div>
      <div className="rounded-2xl border border-border-default/80 bg-bg-surface/70 divide-y divide-border-default/60">
        {children}
      </div>
    </section>
  )
}

export function SettingsToggleRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <div className="text-xs font-medium text-text-primary">{label}</div>
        <div className="mt-0.5 text-[11px] text-text-muted">{description}</div>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}

export interface SegmentedOption<T extends string | number> {
  value: T
  label: string
  hint?: string
}

export function SettingsSegmentedRow<T extends string | number>({
  label,
  description,
  options,
  value,
  onChange,
  columnsClassName,
}: {
  label: string
  description?: string
  options: ReadonlyArray<SegmentedOption<T>>
  value: T
  onChange: (value: T) => void
  columnsClassName?: string
}) {
  return (
    <div className="space-y-2.5 p-4">
      <div>
        <div className="text-xs font-medium text-text-primary">{label}</div>
        {description && <div className="mt-0.5 text-[11px] text-text-muted">{description}</div>}
      </div>
      <div className={cn('grid gap-2', columnsClassName ?? 'grid-cols-3')}>
        {options.map((opt) => {
          const active = value === opt.value
          return (
            <button
              key={String(opt.value)}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                'rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer',
                opt.hint ? 'flex flex-col gap-0.5' : 'text-center',
                active
                  ? 'border-accent-primary/45 bg-accent-primary-dim text-accent-primary'
                  : 'border-transparent bg-bg-elevated/80 text-text-secondary hover:bg-bg-subtle hover:text-text-primary'
              )}
            >
              <span className="text-xs font-medium">{opt.label}</span>
              {opt.hint && (
                <span
                  className={cn(
                    'text-[11px]',
                    active ? 'text-accent-primary/80' : 'text-text-muted'
                  )}
                >
                  {opt.hint}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
