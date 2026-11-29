'use client'

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { CanvasTool } from '@/types/canvas'

interface CanvasToolContextValue {
  activeTool: CanvasTool
  setTool: (tool: CanvasTool) => void
  previousTool: CanvasTool
}

const CanvasToolContext = createContext<CanvasToolContextValue>({
  activeTool: 'select',
  setTool: () => {},
  previousTool: 'select',
})

export function CanvasToolProvider({ children }: { children: React.ReactNode }) {
  const [activeTool, setActiveTool] = useState<CanvasTool>('select')
  const [previousTool, setPreviousTool] = useState<CanvasTool>('select')

  const setTool = useCallback(
    (tool: CanvasTool) => {
      setPreviousTool(activeTool)
      setActiveTool(tool)
    },
    [activeTool]
  )

  // Global keyboard shortcuts for tool switching
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      const isEditing =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      if (isEditing) return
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
  }, [setTool])

  return (
    <CanvasToolContext.Provider value={{ activeTool, setTool, previousTool }}>
      {children}
    </CanvasToolContext.Provider>
  )
}

export function useCanvasTool() {
  return useContext(CanvasToolContext)
}
