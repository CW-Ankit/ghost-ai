'use client'

import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCanvasTool } from '../context/canvas-tool-context'

const SHORTCUT_GROUPS = [
  {
    title: 'Tools',
    items: [
      { keys: '0 / H', label: 'Hand (Pan canvas)' },
      { keys: '1 / V', label: 'Selection (Box select)' },
      { keys: '2 / R', label: 'Rectangle' },
      { keys: '3 / D', label: 'Diamond' },
      { keys: '4 / O', label: 'Ellipse' },
      { keys: '5 / P', label: 'Pill / Service' },
      { keys: '6 / C', label: 'Database Cylinder' },
      { keys: '7 / X', label: 'Hexagon' },
      { keys: '8 / G', label: 'Architecture Frame' },
      { keys: '9 / A', label: 'Connector Arrow' },
      { keys: 'F / T / E', label: 'Draw / Text / Eraser' },
      { keys: 'Q', label: 'Lock / Unlock active tool' },
    ],
  },
  {
    title: 'Navigation & Editing',
    items: [
      { keys: 'Space + Drag', label: 'Temporary pan anywhere' },
      { keys: 'Shift + Drag', label: 'Lock 1:1 proportions / resize' },
      { keys: '+ / -', label: 'Zoom in / out' },
      { keys: 'Ctrl + 0', label: 'Reset zoom to 100%' },
      { keys: 'Shift + 1 / 2', label: 'Fit all / Fit selection' },
      { keys: 'Enter / Dbl-click', label: 'Edit label (or add node)' },
      { keys: 'Arrows / Shift', label: 'Nudge 1px / 15px' },
      { keys: 'Ctrl + A', label: 'Select all elements' },
      { keys: 'Ctrl + C / X / V', label: 'Copy / Cut / Paste' },
      { keys: 'Ctrl + D', label: 'Duplicate with edges' },
      { keys: 'Ctrl + ] / [', label: 'Layer forward / backward' },
      { keys: 'Ctrl + Shift + L', label: 'Tidy graph auto-layout' },
      { keys: 'Ctrl + Z / Y', label: 'Undo / Redo' },
      { keys: 'Del / Backspace', label: 'Delete selection' },
      { keys: 'Esc', label: 'Clear selection / Select tool' },
    ],
  },
]

export function ShortcutsDialog() {
  const { showShortcuts, setShowShortcuts } = useCanvasTool()

  return (
    <Dialog open={showShortcuts} onOpenChange={setShowShortcuts}>
      <DialogContent
        showCloseButton
        className="max-w-lg max-h-[85vh] flex flex-col overflow-hidden bg-bg-surface text-text-primary"
      >
        <DialogHeader className="shrink-0 pr-10">
          <DialogTitle className="text-base font-heading">Canvas shortcuts</DialogTitle>
          <DialogDescription className="sr-only">
            Keyboard shortcuts for tools, navigation, and editing.
          </DialogDescription>
        </DialogHeader>
        <div className="grid sm:grid-cols-2 gap-4 pt-2 overflow-y-auto pr-1 min-h-0">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                {group.title}
              </h3>
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <div
                    key={item.keys}
                    className="flex items-center justify-between gap-2 text-xs py-1 rounded-lg px-1.5 hover:bg-white/[0.04] transition-colors"
                  >
                    <span className="text-text-secondary">{item.label}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[10px] font-mono text-text-primary shrink-0">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
