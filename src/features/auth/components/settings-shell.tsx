'use client'

import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { GhostScrollArea } from '@/components/ui/ghost-scroll-area'
import { cn } from '@/lib/utils'

export interface SettingsNavItem<T extends string = string> {
  id: T
  label: string
  icon: React.ComponentType<{ className?: string }>
}

interface SettingsDialogShellProps<T extends string> {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  subtitle?: string
  navItems: ReadonlyArray<SettingsNavItem<T>>
  activeTab: T
  onTabChange: (tab: T) => void
  sidebarFooter?: React.ReactNode
  children: React.ReactNode
}

export function SettingsDialogShell<T extends string>({
  open,
  onOpenChange,
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  sidebarFooter,
  children,
}: SettingsDialogShellProps<T>) {
  const activeItem = navItems.find((item) => item.id === activeTab)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="sm:max-w-[740px] gap-0 overflow-hidden rounded-3xl border-0 bg-bg-surface p-0 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.92)]"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">
          {subtitle ?? title}
        </DialogDescription>

        <div className="flex flex-col sm:flex-row min-h-[480px] sm:h-[540px]">
          <aside className="sm:w-[216px] shrink-0 bg-bg-elevated px-3.5 py-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="px-2.5">
                <h2 className="font-heading text-[15px] font-semibold text-text-primary tracking-tight">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {subtitle}
                  </p>
                )}
              </div>

              <nav
                aria-label={`${title} sections`}
                className="flex flex-row sm:flex-col gap-1 overflow-x-auto sm:overflow-visible"
              >
                {navItems.map((item) => {
                  const Icon = item.icon
                  const isActive = item.id === activeTab

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onTabChange(item.id)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer',
                        isActive
                          ? 'bg-white/[0.10] text-text-primary'
                          : 'text-text-muted hover:bg-white/[0.04] hover:text-text-primary'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-text-primary' : 'text-text-muted'
                        )}
                      />
                      <span>{item.label}</span>
                    </button>
                  )
                })}
              </nav>
            </div>

            {sidebarFooter && <div className="pt-2">{sidebarFooter}</div>}
          </aside>

          <section className="flex-1 min-w-0 flex flex-col bg-bg-surface">
            <header className="px-6 pt-5 pb-3 pr-12 shrink-0">
              <h3 className="font-heading text-[15px] font-semibold text-text-primary">
                {activeItem?.label ?? title}
              </h3>
            </header>

            <GhostScrollArea className="flex-1 min-h-0" viewportClassName="px-6 pb-6">
              <div className="space-y-5">{children}</div>
            </GhostScrollArea>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface SettingsSectionProps {
  title?: string
  children: React.ReactNode
}

export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <div className="space-y-2">
      {title && (
        <h4 className="px-1 text-[11px] font-medium uppercase tracking-wider text-text-muted">
          {title}
        </h4>
      )}
      <div className="overflow-hidden rounded-2xl bg-white/[0.03] divide-y divide-white/[0.04]">
        {children}
      </div>
    </div>
  )
}

interface SettingsToggleRowProps {
  label: string
  checked: boolean
  onCheckedChange: (next: boolean) => void
  disabled?: boolean
}

export function SettingsToggleRow({
  label,
  checked,
  onCheckedChange,
  disabled = false,
}: SettingsToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <span className="text-[13px] font-medium text-text-primary">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary-text/60',
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
          checked ? 'bg-accent-primary' : 'bg-white/[0.12]'
        )}
      >
        <span
          className={cn(
            'pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          )}
        />
      </button>
    </div>
  )
}

export interface SettingsOption<T extends string | number> {
  value: T
  label: string
}

interface SettingsOptionRowProps<T extends string | number> {
  label: string
  value: T
  options: ReadonlyArray<SettingsOption<T>>
  onChange: (value: T) => void
  columns?: 2 | 3 | 4
}

export function SettingsOptionRow<T extends string | number>({
  label,
  value,
  options,
  onChange,
  columns = 3,
}: SettingsOptionRowProps<T>) {
  const gridCols =
    columns === 2
      ? 'grid-cols-2'
      : columns === 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : 'grid-cols-3'

  return (
    <div className="px-4 py-3.5 space-y-2.5">
      <div className="text-[13px] font-medium text-text-primary">{label}</div>
      <div className={cn('grid gap-1.5', gridCols)}>
        {options.map((opt) => {
          const isSelected = opt.value === value
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'rounded-xl px-3 py-2 text-center text-xs font-medium transition-colors cursor-pointer',
                isSelected
                  ? 'bg-white/[0.12] text-text-primary shadow-[inset_0_0_0_1px_rgba(229,229,229,0.18)]'
                  : 'bg-white/[0.04] text-text-secondary hover:bg-white/[0.07] hover:text-text-primary'
              )}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
