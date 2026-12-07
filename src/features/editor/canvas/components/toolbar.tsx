'use client'

import React from 'react'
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
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { CanvasTool } from '@/lib/canvas/types'
import { useCanvasTool } from '../context/canvas-tool-context'
import { useEditorRoom } from '@/features/editor/context/editor-room-context'
import { useAppSettings } from '@/hooks/use-app-settings'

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
          ? 'bg-accent-primary/18 text-accent-primary shadow-[inset_0_0_0_1px_rgba(0,200,212,0.55)]'
          : 'text-text-secondary hover:text-text-primary hover:bg-white/[0.06]'
      )}
    >
      {icon}
      <span
        className={cn(
          'pointer-events-none absolute right-0.5 bottom-0.5 text-[8px] font-mono leading-none',
          active ? 'text-accent-primary' : 'text-text-faint'
        )}
      >
        {badge}
      </span>
      {showTooltip && (
        <div className="pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-50">
          <div className="flex items-center gap-1.5 px-2 py-1 bg-[#0b1016]/95 backdrop-blur-xl border border-white/[0.1] rounded-md shadow-xl whitespace-nowrap">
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

export function CanvasToolbar() {
  const { activeTool, setTool, toolLocked, toggleToolLocked, setShowShortcuts } = useCanvasTool()
  const { isReadOnly } = useEditorRoom()
  const { settings } = useAppSettings()
  const compact = settings.compactToolbar
  const showTooltips = settings.showTooltips

  return (
    <div
      data-canvas-chrome="true"
      className="absolute top-3.5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100%-2rem)]"
    >
      <div className={cn(
        'flex items-center gap-0.5 bg-[#0d1117]/92 backdrop-blur-xl border border-white/[0.09] rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.55)] overflow-x-auto no-scrollbar',
        compact ? 'px-1 py-0.5' : 'px-1.5 py-1'
      )}>
        {/* Lock active tool toggle */}
        {!isReadOnly && (
          <>
            <button
              type="button"
              onClick={toggleToolLocked}
              aria-label="Keep selected tool active after drawing (Q)"
              title={toolLocked ? 'Tool locked (Q) — stays active after drawing' : 'Lock tool (Q)'}
              className={cn(
                'relative flex items-center justify-center rounded-lg transition-all duration-150 shrink-0',
                compact ? 'w-7 h-7' : 'w-8 h-8',
                toolLocked
                  ? 'bg-accent-primary/18 text-accent-primary shadow-[inset_0_0_0_1px_rgba(0,200,212,0.5)]'
                  : 'text-text-muted hover:text-text-primary hover:bg-white/[0.06]'
              )}
            >
              {toolLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            </button>
            <DockDivider />
          </>
        )}

        {/* Nav tools */}
        {NAV_TOOLS.map((t) => (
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
            'flex items-center justify-center rounded-lg text-text-muted hover:text-text-primary hover:bg-white/[0.06] transition-colors shrink-0',
            compact ? 'w-7 h-7' : 'w-8 h-8'
          )}
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
