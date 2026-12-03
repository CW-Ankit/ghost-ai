'use client'

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { CanvasTool } from '@/lib/canvas/types'
import { isEditableEventTarget } from '@/features/editor/canvas/lib/canvas-helpers'

interface CanvasToolContextValue {
  activeTool: CanvasTool
  setTool: (tool: CanvasTool) => void
}

const CanvasToolContext = createContext<CanvasToolContextValue>({
  activeTool: 'select',
  setTool: () => {},
})

export function CanvasToolProvider({
  children,
  isReadOnly = false,
}: {
  children: React.ReactNode
  isReadOnly?: boolean
}) {
  const [activeTool, setActiveTool] = useState<CanvasTool>('select')

  const setTool = useCallback(
    (tool: CanvasTool) => {
      setActiveTool(tool)
    },
    []
  )

  // Global keyboard shortcuts for tool switching. Read-only viewers never
  // switch tools: panOnDrag only allows panning in select/hand mode, and with
  // the editing toolbar hidden they could not switch back.
  useEffect(() => {
    if (isReadOnly) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return

      switch (e.key.toLowerCase()) {
        case 'v':
        case 'escape':
          setTool('select')
          break
        case 'h':
          setTool('hand')
          break
        case 'r':
          setTool('rectangle')
          break
        case 'd':
          setTool('diamond')
          break
        case 'o':
          setTool('circle')
          break
        case 'p':
          setTool('pill')
          break
        case 'c':
          setTool('cylinder')
          break
        case 'x':
          setTool('hexagon')
          break
        case 't':
          setTool('text')
          break
        case 'a':
          setTool('arrow')
          break
        case 'f':
          setTool('freehand')
          break
        case 'e':
          setTool('eraser')
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [setTool, isReadOnly])

  return (
    <CanvasToolContext.Provider value={{ activeTool, setTool }}>
      {children}
    </CanvasToolContext.Provider>
  )
}

export function useCanvasTool() {
  return useContext(CanvasToolContext)
}
