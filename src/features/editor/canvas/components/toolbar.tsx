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
  Type,
  ArrowRight,
  Pencil,
  Eraser,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { CanvasTool } from '@/lib/canvas/types'
import { useCanvasTool } from '../context/canvas-tool-context'
import { useCanvasContext } from '../context/canvas-context'

interface ToolButtonProps {
  tool: CanvasTool
  icon: React.ReactNode
  label: string
  hotkey: string
  active: boolean
  disabled?: boolean
  onClick: () => void
}

function ToolButton({ tool, icon, label, hotkey, active, disabled, onClick }: ToolButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={`${label} (${hotkey})`}
      className={cn(
        'relative group w-9 h-9 flex items-center justify-center rounded-xl transition-all duration-150',
        'disabled:pointer-events-none disabled:opacity-40',
        active
          ? 'bg-accent-primary/15 text-accent-primary shadow-[inset_0_0_0_1px_var(--accent-primary)] shadow-accent-primary/30'
          : 'text-text-secondary hover:text-text-primary hover:bg-bg-elevated'
      )}
    >
      {icon}
      {/* Tooltip */}
      <div className="pointer-events-none absolute left-full ml-2.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-50">
        <div className="flex items-center gap-1.5 px-2 py-1 bg-[#0e141c]/95 backdrop-blur-xl border border-white/[0.08] rounded-lg shadow-xl whitespace-nowrap">
          <span className="text-xs text-text-primary">{label}</span>
          <kbd className="text-[10px] text-text-muted font-mono bg-bg-elevated px-1 py-0.5 rounded">
            {hotkey}
          </kbd>
        </div>
      </div>
    </button>
  )
}

function Divider() {
  return <div className="w-5 h-px bg-border-subtle mx-auto my-0.5" />
}

export function CanvasToolbar() {
  const { activeTool, setTool } = useCanvasTool()
  const { isReadOnly } = useCanvasContext()

  const tools: {
    tool: CanvasTool
    icon: React.ReactNode
    label: string
    hotkey: string
    editOnly?: boolean
  }[] = [
    { tool: 'select', icon: <MousePointer2 className="h-4 w-4" />, label: 'Select', hotkey: 'V' },
    { tool: 'hand', icon: <Hand className="h-4 w-4" />, label: 'Pan', hotkey: 'H' },
  ]

  const shapeTools: { tool: CanvasTool; icon: React.ReactNode; label: string; hotkey: string }[] = [
    { tool: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rectangle', hotkey: 'R' },
    { tool: 'diamond', icon: <Diamond className="h-4 w-4" />, label: 'Diamond', hotkey: 'D' },
    { tool: 'circle', icon: <Circle className="h-4 w-4" />, label: 'Circle', hotkey: 'O' },
    { tool: 'pill', icon: <Pill className="h-4 w-4" />, label: 'Pill', hotkey: 'P' },
    { tool: 'cylinder', icon: <Database className="h-4 w-4" />, label: 'Cylinder', hotkey: 'C' },
    { tool: 'hexagon', icon: <Hexagon className="h-4 w-4" />, label: 'Hexagon', hotkey: 'X' },
  ]

  const drawTools: { tool: CanvasTool; icon: React.ReactNode; label: string; hotkey: string }[] = [
    { tool: 'text', icon: <Type className="h-4 w-4" />, label: 'Text', hotkey: 'T' },
    { tool: 'arrow', icon: <ArrowRight className="h-4 w-4" />, label: 'Arrow', hotkey: 'A' },
    { tool: 'freehand', icon: <Pencil className="h-4 w-4" />, label: 'Draw', hotkey: 'F' },
    { tool: 'eraser', icon: <Eraser className="h-4 w-4" />, label: 'Eraser', hotkey: 'E' },
  ]

  return (
    <div data-canvas-chrome="true" className="absolute left-4 top-1/2 -translate-y-1/2 z-40">
      <div className="flex flex-col items-center gap-0.5 p-1.5 bg-bg-surface/90 backdrop-blur-xl border border-border-default rounded-2xl shadow-2xl">
        {/* Nav tools */}
        {tools.map((t) => (
          <ToolButton
            key={t.tool}
            {...t}
            active={activeTool === t.tool}
            onClick={() => setTool(t.tool)}
          />
        ))}

        <Divider />

        {/* Shape tools */}
        {shapeTools.map((t) => (
          <ToolButton
            key={t.tool}
            {...t}
            active={activeTool === t.tool}
            disabled={isReadOnly}
            onClick={() => setTool(t.tool)}
          />
        ))}

        <Divider />

        {/* Draw tools */}
        {drawTools.map((t) => (
          <ToolButton
            key={t.tool}
            {...t}
            active={activeTool === t.tool}
            disabled={isReadOnly}
            onClick={() => setTool(t.tool)}
          />
        ))}
      </div>
    </div>
  )
}
