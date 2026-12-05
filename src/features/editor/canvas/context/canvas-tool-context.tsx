'use client'

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import { CanvasTool, CanvasToolDefaults, DEFAULT_TOOL_STYLE, NodeColorKey } from '@/lib/canvas/types'
import { isEditableEventTarget } from '@/features/editor/canvas/lib/canvas-helpers'
import { useAppSettings } from '@/hooks/use-app-settings'

const SETTINGS_HEX_TO_COLOR_KEY: Record<string, NodeColorKey> = {
  '#7ecbd4': 'teal',
  '#a855f7': 'purple',
  '#10b981': 'green',
  '#f59e0b': 'orange',
  '#f43f5e': 'red',
  '#38bdf8': 'blue',
}

interface CanvasToolContextValue {
  activeTool: CanvasTool
  setTool: (tool: CanvasTool) => void
  toolLocked: boolean
  setToolLocked: React.Dispatch<React.SetStateAction<boolean>>
  toggleToolLocked: () => void
  toolDefaults: CanvasToolDefaults
  updateToolDefaults: (patch: Partial<CanvasToolDefaults>) => void
  showShortcuts: boolean
  setShowShortcuts: React.Dispatch<React.SetStateAction<boolean>>
}

const CanvasToolContext = createContext<CanvasToolContextValue>({
  activeTool: 'select',
  setTool: () => {},
  toolLocked: false,
  setToolLocked: () => {},
  toggleToolLocked: () => {},
  toolDefaults: DEFAULT_TOOL_STYLE,
  updateToolDefaults: () => {},
  showShortcuts: false,
  setShowShortcuts: () => {},
})

export function CanvasToolProvider({
  children,
  isReadOnly = false,
}: {
  children: React.ReactNode
  isReadOnly?: boolean
}) {
  const { settings } = useAppSettings()
  const [activeTool, setActiveTool] = useState<CanvasTool>('select')
  const [toolLocked, setToolLocked] = useState(false)
  const [toolDefaults, setToolDefaults] = useState<CanvasToolDefaults>(DEFAULT_TOOL_STYLE)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const prevShapeColorRef = useRef<string | null>(null)

  // Sync default shape color when user changes it in App Settings
  useEffect(() => {
    const mapped = SETTINGS_HEX_TO_COLOR_KEY[settings.defaultShapeColor]
    if (prevShapeColorRef.current === null) {
      prevShapeColorRef.current = settings.defaultShapeColor
      // Only override neutral default on mount if user explicitly picked a non-default swatch
      if (settings.defaultShapeColor !== '#7ecbd4' && mapped) {
        setToolDefaults((prev) => ({ ...prev, color: mapped }))
      }
      return
    }
    if (prevShapeColorRef.current !== settings.defaultShapeColor) {
      prevShapeColorRef.current = settings.defaultShapeColor
      if (mapped) {
        setToolDefaults((prev) => ({ ...prev, color: mapped }))
      }
    }
  }, [settings.defaultShapeColor])

  const setTool = useCallback((tool: CanvasTool) => {
    setActiveTool(tool)
  }, [])

  const toggleToolLocked = useCallback(() => {
    setToolLocked((prev) => !prev)
  }, [])

  const updateToolDefaults = useCallback((patch: Partial<CanvasToolDefaults>) => {
    setToolDefaults((prev) => ({ ...prev, ...patch }))
  }, [])

  // Global keyboard shortcuts for tool switching (letter + Excalidraw number keys).
  // Read-only viewers never switch editing tools.
  useEffect(() => {
    if (isReadOnly) {
      const handleReadOnlyKeys = (e: KeyboardEvent) => {
        if (isEditableEventTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
        if (e.key === '?') setShowShortcuts((prev) => !prev)
      }
      window.addEventListener('keydown', handleReadOnlyKeys)
      return () => window.removeEventListener('keydown', handleReadOnlyKeys)
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return

      if (e.key === '?') {
        e.preventDefault()
        setShowShortcuts((prev) => !prev)
        return
      }

      switch (e.key.toLowerCase()) {
        case 'q':
          setToolLocked((prev) => !prev)
          break
        case 'v':
        case '1':
          setTool('select')
          break
        case 'escape':
          setTool('select')
          setShowShortcuts(false)
          break
        case 'h':
        case '0':
          setTool('hand')
          break
        case 'r':
        case '2':
          setTool('rectangle')
          break
        case 'd':
        case '3':
          setTool('diamond')
          break
        case 'o':
        case '4':
          setTool('circle')
          break
        case 'p':
        case '5':
          setTool('pill')
          break
        case 'c':
        case '6':
          setTool('cylinder')
          break
        case 'x':
        case '7':
          setTool('hexagon')
          break
        case 'g':
        case '8':
          setTool('frame')
          break
        case 'a':
        case '9':
          setTool('arrow')
          break
        case 'f':
          setTool('freehand')
          break
        case 't':
          setTool('text')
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
    <CanvasToolContext.Provider
      value={{
        activeTool,
        setTool,
        toolLocked,
        setToolLocked,
        toggleToolLocked,
        toolDefaults,
        updateToolDefaults,
        showShortcuts,
        setShowShortcuts,
      }}
    >
      {children}
    </CanvasToolContext.Provider>
  )
}

export function useCanvasTool() {
  return useContext(CanvasToolContext)
}
