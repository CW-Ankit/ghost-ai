'use client'

import { useState, useEffect, useCallback } from 'react'

export type GridStyle = 'dots' | 'lines' | 'crosses' | 'none'
export type CanvasTheme = 'obsidian' | 'blueprint' | 'midnight'
export type ConnectorStyle = 'bezier' | 'straight' | 'step'
export type ArrowheadStyle = 'arrow' | 'open' | 'both' | 'none'
export type AiModelPreference = 'mistral-small' | 'magistral-small' | 'gemini-flash'
export type AiDetailLevel = 'concise' | 'balanced' | 'comprehensive'
export type ExportScale = 1 | 2 | 3
export type ExportBackground = 'dark' | 'transparent'

export interface AppSettings {
  // Collaboration & Cursors
  showCursorAvatars: boolean
  showCursorLabels: boolean
  showPresenceAvatars: boolean

  // Canvas & Editing
  showMinimap: boolean
  snapToGrid: boolean
  gridStyle: GridStyle
  canvasTheme: CanvasTheme
  defaultConnectorStyle: ConnectorStyle
  defaultArrowhead: ArrowheadStyle
  defaultShapeColor: string
  autoPanOnSelect: boolean

  // AI Architect Preferences
  aiModel: AiModelPreference
  aiDetailLevel: AiDetailLevel
  aiAutoFormat: boolean
  aiStreamResponse: boolean

  // Export & Assets
  exportScale: ExportScale
  exportBackground: ExportBackground
  exportIncludeWatermark: boolean
  highDpiExport: boolean // Backward compatibility

  // Interface & Audio
  soundEffects: boolean
  showTooltips: boolean
  compactToolbar: boolean
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  // Collaboration & Cursors
  showCursorAvatars: true,
  showCursorLabels: true,
  showPresenceAvatars: true,

  // Canvas & Editing
  showMinimap: true,
  snapToGrid: false,
  gridStyle: 'dots',
  canvasTheme: 'obsidian',
  defaultConnectorStyle: 'bezier',
  defaultArrowhead: 'arrow',
  defaultShapeColor: '#7ecbd4',
  autoPanOnSelect: false,

  // AI Architect Preferences
  aiModel: 'mistral-small',
  aiDetailLevel: 'balanced',
  aiAutoFormat: true,
  aiStreamResponse: true,

  // Export & Assets
  exportScale: 2,
  exportBackground: 'dark',
  exportIncludeWatermark: false,
  highDpiExport: true,

  // Interface & Audio
  soundEffects: false,
  showTooltips: true,
  compactToolbar: false,
}

const SETTINGS_STORAGE_KEY = 'ghost_ai_app_settings'
const SETTINGS_CHANGE_EVENT = 'ghost_ai_settings_change'

export function getStoredSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_APP_SETTINGS
    return { ...DEFAULT_APP_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_APP_SETTINGS
  }
}

export function useAppSettings() {
  const [settings, setSettingsState] = useState<AppSettings>(DEFAULT_APP_SETTINGS)

  useEffect(() => {
    setSettingsState(getStoredSettings())

    const handleStorage = (event: StorageEvent | CustomEvent<AppSettings>) => {
      if ('detail' in event && event.detail) {
        setSettingsState(event.detail)
      } else if ('key' in event && event.key === SETTINGS_STORAGE_KEY) {
        setSettingsState(getStoredSettings())
      }
    }

    window.addEventListener('storage', handleStorage as EventListener)
    window.addEventListener(SETTINGS_CHANGE_EVENT, handleStorage as EventListener)

    return () => {
      window.removeEventListener('storage', handleStorage as EventListener)
      window.removeEventListener(SETTINGS_CHANGE_EVENT, handleStorage as EventListener)
    }
  }, [])

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
      setSettingsState((prev) => {
        const next = { ...prev, [key]: value }
        if (key === 'exportScale') {
          next.highDpiExport = (value as number) >= 2
        }
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
          window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT, { detail: next }))
        } catch (err) {
          console.error('Failed to save settings:', err)
        }
        return next
      })
    },
    []
  )

  const batchUpdateSettings = useCallback((updates: Partial<AppSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...updates }
      if (updates.exportScale !== undefined) {
        next.highDpiExport = updates.exportScale >= 2
      }
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
        window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT, { detail: next }))
      } catch (err) {
        console.error('Failed to batch save settings:', err)
      }
      return next
    })
  }, [])

  const resetSettings = useCallback(() => {
    setSettingsState(DEFAULT_APP_SETTINGS)
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_APP_SETTINGS))
      window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT, { detail: DEFAULT_APP_SETTINGS }))
    } catch (err) {
      console.error('Failed to reset settings:', err)
    }
  }, [])

  const clearLocalCache = useCallback(() => {
    try {
      // Clear canvas autosave and temporary drafts in localStorage
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (key && (key.startsWith('ghost_ai_') || key.startsWith('ghost-autosave-'))) {
          if (key !== SETTINGS_STORAGE_KEY) {
            keysToRemove.push(key)
          }
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k))
    } catch (err) {
      console.error('Failed to clear local cache:', err)
    }
  }, [])

  return {
    settings,
    updateSetting,
    batchUpdateSettings,
    resetSettings,
    clearLocalCache,
  }
}
