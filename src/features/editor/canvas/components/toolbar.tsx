'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import {
  MousePointer2,
  Hand,
  Square,
  Diamond,
  Circle,
  Pill,
  Database,
  Hexagon,
  Frame,
  Type,
  ArrowRight,
  Pencil,
  Eraser,
  Lock,
  Unlock,
  HelpCircle,
  MoreHorizontal,
  Map as MapIcon,
  Magnet,
  LocateFixed,
  Users,
  Minimize2,
  MessageSquare,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { CanvasTool } from '@/lib/canvas/types'
import { AnchoredPopup } from '@/components/ui/anchored-popup'
import { Switch } from '@/components/ui/switch'
import { useCanvasTool } from '../context/canvas-tool-context'
import { useEditorRoom } from '@/features/editor/context/editor-room-context'
import { CanvasTheme, ConnectorStyle, GridStyle, useAppSettings } from '@/hooks/use-app-settings'

interface ToolItem {
  tool: CanvasTool
  icon: React.ReactNode
  label: string
  hotkey: string
  badge: string
  editOnly?: boolean
}

function ToolButton({
  icon,
  label,
  hotkey,
  badge,
  active,
  disabled,
  compact,
  showTooltip,
  tooltipAlign = 'center',
  onClick,
}: {
  icon: React.ReactNode
  label: string
  hotkey: string
  badge: string
  active: boolean
  disabled?: boolean
  compact?: boolean
  showTooltip?: boolean
  tooltipAlign?: 'start' | 'center'
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${label} (${hotkey})`}
      title={`${label} (${hotkey})`}
      className={cn(
        'relative group flex items-center justify-center rounded-lg transition-all duration-150 shrink-0',
        compact ? 'w-7 h-7' : 'w-8 h-8',
        'disabled:pointer-events-none disabled:opacity-35',
        active
          ? 'bg-white/[0.12] text-text-primary shadow-[inset_0_0_0_1px_rgba(229,229,229,0.22)]'
          : 'text-text-secondary hover:text-text-primary hover:bg-white/[0.06]'
      )}
    >
      {icon}
      <span
        className={cn(
          'pointer-events-none absolute right-0.5 bottom-0.5 text-[8px] font-mono leading-none',
          active ? 'text-text-primary' : 'text-text-faint'
        )}
      >
        {badge}
      </span>
      {showTooltip && (
        <div
          className={cn(
            'pointer-events-none absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity z-50',
            tooltipAlign === 'start' ? 'left-0' : 'left-1/2 -translate-x-1/2'
          )}
        >
          <div className="flex items-center gap-1.5 px-2 py-1 bg-bg-surface/95 backdrop-blur-xl rounded-md shadow-xl whitespace-nowrap">
            <span className="text-[11px] text-text-primary">{label}</span>
            <kbd className="text-[10px] text-text-muted font-mono bg-white/[0.06] px-1 rounded">
              {hotkey}
            </kbd>
          </div>
        </div>
      )}
    </button>
  )
}

function DockDivider() {
  return <div className="w-px h-5 bg-white/[0.08] mx-0.5 shrink-0" />
}

const NAV_TOOLS: ToolItem[] = [
  { tool: 'hand', icon: <Hand className="h-4 w-4" />, label: 'Hand (Pan)', hotkey: 'H', badge: '0' },
  { tool: 'select', icon: <MousePointer2 className="h-4 w-4" />, label: 'Selection', hotkey: 'V', badge: '1' },
]

const SHAPE_TOOLS: ToolItem[] = [
  { tool: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rectangle', hotkey: 'R', badge: '2', editOnly: true },
  { tool: 'diamond', icon: <Diamond className="h-4 w-4" />, label: 'Diamond', hotkey: 'D', badge: '3', editOnly: true },
  { tool: 'circle', icon: <Circle className="h-4 w-4" />, label: 'Ellipse', hotkey: 'O', badge: '4', editOnly: true },
  { tool: 'pill', icon: <Pill className="h-4 w-4" />, label: 'Pill / Service', hotkey: 'P', badge: '5', editOnly: true },
  { tool: 'cylinder', icon: <Database className="h-4 w-4" />, label: 'Database', hotkey: 'C', badge: '6', editOnly: true },
  { tool: 'hexagon', icon: <Hexagon className="h-4 w-4" />, label: 'External / Mesh', hotkey: 'X', badge: '7', editOnly: true },
  { tool: 'frame', icon: <Frame className="h-4 w-4" />, label: 'Container Frame', hotkey: 'G', badge: '8', editOnly: true },
]

const DRAW_TOOLS: ToolItem[] = [
  { tool: 'arrow', icon: <ArrowRight className="h-4 w-4" />, label: 'Arrow', hotkey: 'A', badge: '9', editOnly: true },
  { tool: 'freehand', icon: <Pencil className="h-4 w-4" />, label: 'Draw', hotkey: 'F', badge: 'F', editOnly: true },
  { tool: 'text', icon: <Type className="h-4 w-4" />, label: 'Text', hotkey: 'T', badge: 'T', editOnly: true },
  { tool: 'eraser', icon: <Eraser className="h-4 w-4" />, label: 'Eraser', hotkey: 'E', badge: 'E', editOnly: true },
]

function QuickToggleRow({
  id,
  icon,
  label,
  checked,
  onCheckedChange,
}: {
  id: string
  icon: React.ReactNode
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-white/[0.04] transition-colors">
      <label
        htmlFor={id}
        className="flex items-center gap-2 min-w-0 flex-1 text-xs text-text-primary cursor-pointer select-none"
      >
        <span className="text-text-muted shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="origin-right scale-[0.82]"
      />
    </div>
  )
}

function QuickOptionRow<T extends string>({
  label,
  value,
  options,
  onChange,
  columns = 3,
}: {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
  columns?: 3 | 4
}) {
  return (
    <div className="space-y-1.5">
      <span className="block px-1 text-[10px] font-medium uppercase tracking-wider text-text-muted">
        {label}
      </span>
      <div className={cn('grid gap-1', columns === 4 ? 'grid-cols-4' : 'grid-cols-3')}>
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                'h-7 rounded-lg text-[11px] font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-white/[0.12] text-text-primary shadow-[inset_0_0_0_1px_rgba(229,229,229,0.22)]'
                  : 'bg-white/[0.04] text-text-secondary hover:text-text-primary hover:bg-white/[0.08]'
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

const GRID_OPTIONS: ReadonlyArray<{ value: GridStyle; label: string }> = [
  { value: 'dots', label: 'Dots' },
  { value: 'lines', label: 'Lines' },
  { value: 'crosses', label: 'Cross' },
  { value: 'none', label: 'None' },
]

const THEME_OPTIONS: ReadonlyArray<{ value: CanvasTheme; label: string }> = [
  { value: 'obsidian', label: 'Obsidian' },
  { value: 'blueprint', label: 'Blueprint' },
  { value: 'midnight', label: 'Midnight' },
]

const CONNECTOR_OPTIONS: ReadonlyArray<{ value: ConnectorStyle; label: string }> = [
  { value: 'bezier', label: 'Smooth' },
  { value: 'straight', label: 'Straight' },
  { value: 'step', label: 'Step' },
]

export function CanvasToolbar() {
  const { activeTool, setTool, toolLocked, toggleToolLocked, setShowShortcuts } = useCanvasTool()
  const { isReadOnly } = useEditorRoom()
  const { settings, updateSetting } = useAppSettings()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreButtonRef = useRef<HTMLButtonElement>(null)
  const moreTriggerId = useId()
  const morePopoverId = useId()
  const compact = settings.compactToolbar
  const showTooltips = settings.showTooltips

  useEffect(() => {
    if (!moreOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [moreOpen])

  return (
    <div data-canvas-chrome="true" className="relative max-w-full">
      <div
        className={cn(
          'flex items-center gap-0.5 bg-bg-surface/92 backdrop-blur-xl rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.55)] overflow-x-auto sm:overflow-visible no-scrollbar',
          compact ? 'px-1 py-0.5' : 'px-1.5 py-1'
        )}
      >
        {/* Lock active tool toggle */}
        {!isReadOnly && (
          <>
            <button
              type="button"
              onClick={toggleToolLocked}
              aria-label="Keep selected tool active after drawing (Q)"
              title={toolLocked ? 'Tool locked (Q) — stays active after drawing' : 'Lock tool (Q)'}
              className={cn(
                'relative group flex items-center justify-center rounded-lg transition-all duration-150 shrink-0',
                compact ? 'w-7 h-7' : 'w-8 h-8',
                toolLocked
                  ? 'bg-white/[0.12] text-text-primary shadow-[inset_0_0_0_1px_rgba(229,229,229,0.22)]'
                  : 'text-text-muted hover:text-text-primary hover:bg-white/[0.06]'
              )}
            >
              {toolLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            </button>
            <DockDivider />
          </>
        )}

        {/* Nav tools */}
        {NAV_TOOLS.map((t, index) => (
          <ToolButton
            key={t.tool}
            icon={t.icon}
            label={t.label}
            hotkey={t.hotkey}
            badge={t.badge}
            active={activeTool === t.tool}
            compact={compact}
            showTooltip={showTooltips}
            tooltipAlign={isReadOnly && index === 0 ? 'start' : 'center'}
            onClick={() => setTool(t.tool)}
          />
        ))}

        {!isReadOnly && (
          <>
            <DockDivider />
            {SHAPE_TOOLS.map((t) => (
              <ToolButton
                key={t.tool}
                icon={t.icon}
                label={t.label}
                hotkey={t.hotkey}
                badge={t.badge}
                active={activeTool === t.tool}
                compact={compact}
                showTooltip={showTooltips}
                onClick={() => setTool(t.tool)}
              />
            ))}

            <DockDivider />
            {DRAW_TOOLS.map((t) => (
              <ToolButton
                key={t.tool}
                icon={t.icon}
                label={t.label}
                hotkey={t.hotkey}
                badge={t.badge}
                active={activeTool === t.tool}
                compact={compact}
                showTooltip={showTooltips}
                onClick={() => setTool(t.tool)}
              />
            ))}
          </>
        )}

        <DockDivider />
        <button
          type="button"
          onClick={() => setShowShortcuts(true)}
          aria-label="Keyboard shortcuts (?)"
          title="Keyboard shortcuts (?)"
          className={cn(
            'relative group flex items-center justify-center rounded-lg text-text-muted hover:text-text-primary hover:bg-white/[0.06] transition-colors shrink-0',
            compact ? 'w-7 h-7' : 'w-8 h-8'
          )}
        >
          <HelpCircle className="h-4 w-4" />
          {showTooltips && (
            <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity z-50">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-bg-surface/95 backdrop-blur-xl rounded-md shadow-xl whitespace-nowrap">
                <span className="text-[11px] text-text-primary">Shortcuts</span>
                <kbd className="text-[10px] text-text-muted font-mono bg-white/[0.06] px-1 rounded">
                  ?
                </kbd>
              </div>
            </div>
          )}
        </button>

        <button
          ref={moreButtonRef}
          id={moreTriggerId}
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          aria-controls={morePopoverId}
          aria-label="More canvas settings"
          title="Quick canvas settings"
          className={cn(
            'relative group flex items-center justify-center rounded-lg transition-all duration-150 shrink-0',
            compact ? 'w-7 h-7' : 'w-8 h-8',
            moreOpen
              ? 'bg-white/[0.12] text-text-primary shadow-[inset_0_0_0_1px_rgba(229,229,229,0.22)]'
              : 'text-text-muted hover:text-text-primary hover:bg-white/[0.06]'
          )}
        >
          <MoreHorizontal className="h-4 w-4" />
          {showTooltips && !moreOpen && (
            <div className="pointer-events-none absolute bottom-full mb-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity z-50">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-bg-surface/95 backdrop-blur-xl rounded-md shadow-xl whitespace-nowrap">
                <span className="text-[11px] text-text-primary">Canvas settings</span>
              </div>
            </div>
          )}
        </button>
      </div>

      <AnchoredPopup
        open={moreOpen}
        onOpenChange={setMoreOpen}
        anchorRef={moreButtonRef}
        align="end"
        sideOffset={10}
        minWidth={280}
        maxWidth={304}
        id={morePopoverId}
        role="dialog"
        ariaLabel="Quick canvas settings"
        className="p-3"
      >
        <div data-canvas-chrome="true" className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-text-primary">Quick canvas settings</span>
          </div>

          <div className="space-y-0.5">
            <QuickToggleRow
              id="canvas-quick-minimap"
              icon={<MapIcon className="h-3.5 w-3.5" />}
              label="Show minimap"
              checked={settings.showMinimap}
              onCheckedChange={(val) => updateSetting('showMinimap', val)}
            />
            {!isReadOnly && (
              <QuickToggleRow
                id="canvas-quick-snap"
                icon={<Magnet className="h-3.5 w-3.5" />}
                label="Snap to grid"
                checked={settings.snapToGrid}
                onCheckedChange={(val) => updateSetting('snapToGrid', val)}
              />
            )}
            <QuickToggleRow
              id="canvas-quick-autopan"
              icon={<LocateFixed className="h-3.5 w-3.5" />}
              label="Center on select"
              checked={settings.autoPanOnSelect}
              onCheckedChange={(val) => updateSetting('autoPanOnSelect', val)}
            />
            <QuickToggleRow
              id="canvas-quick-presence"
              icon={<Users className="h-3.5 w-3.5" />}
              label="Collaborator overlay"
              checked={settings.showPresenceAvatars}
              onCheckedChange={(val) => updateSetting('showPresenceAvatars', val)}
            />
            <QuickToggleRow
              id="canvas-quick-tooltips"
              icon={<MessageSquare className="h-3.5 w-3.5" />}
              label="Shortcut hints"
              checked={settings.showTooltips}
              onCheckedChange={(val) => updateSetting('showTooltips', val)}
            />
            <QuickToggleRow
              id="canvas-quick-compact"
              icon={<Minimize2 className="h-3.5 w-3.5" />}
              label="Compact toolbar"
              checked={settings.compactToolbar}
              onCheckedChange={(val) => updateSetting('compactToolbar', val)}
            />
          </div>

          <hr aria-hidden="true" className="border-white/[0.08]" />

          <div className="space-y-2.5">
            <QuickOptionRow
              label="Grid pattern"
              value={settings.gridStyle}
              options={GRID_OPTIONS}
              onChange={(val) => updateSetting('gridStyle', val)}
              columns={4}
            />
            <QuickOptionRow
              label="Canvas surface"
              value={settings.canvasTheme}
              options={THEME_OPTIONS}
              onChange={(val) => updateSetting('canvasTheme', val)}
            />
            {!isReadOnly && (
              <QuickOptionRow
                label="Default connector"
                value={settings.defaultConnectorStyle}
                options={CONNECTOR_OPTIONS}
                onChange={(val) => updateSetting('defaultConnectorStyle', val)}
              />
            )}
          </div>
        </div>
      </AnchoredPopup>
    </div>
  )
}
