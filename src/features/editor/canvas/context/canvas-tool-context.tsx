'use client'

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import { CanvasTool, CanvasToolDefaults, DEFAULT_TOOL_STYLE, NodeColorKey } from '@/lib/canvas/types'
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
      if (settings.defaultShapeColor !== '#7ecbd4' && mapped) {
        queueMicrotask(() => setToolDefaults((prev) => ({ ...prev, color: mapped })))
      }
      return
    }
    if (prevShapeColorRef.current !== settings.defaultShapeColor) {
      prevShapeColorRef.current = settings.defaultShapeColor
      if (mapped) {
        queueMicrotask(() => setToolDefaults((prev) => ({ ...prev, color: mapped })))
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
