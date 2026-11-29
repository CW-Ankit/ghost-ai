import { describe, it, expect, beforeEach } from 'vitest'
import {
  DEFAULT_APP_SETTINGS,
  getStoredSettings,
  AppSettings,
} from '@/hooks/use-app-settings'

class MockLocalStorage {
  private store = new Map<string, string>()

  getItem(key: string): string | null {
    return this.store.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value))
  }

  removeItem(key: string): void {
    this.store.delete(key)
  }

  clear(): void {
    this.store.clear()
  }

  get length(): number {
    return this.store.size
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys())
    return keys[index] ?? null
  }
}

describe('App Settings and Customizations', () => {
  const mockStorage = new MockLocalStorage()

  beforeEach(() => {
    mockStorage.clear()
    Object.defineProperty(globalThis, 'window', {
      value: globalThis,
      writable: true,
      configurable: true,
    })
    Object.defineProperty(globalThis, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
    })
  })

  it('provides default settings with cursor avatars and minimap enabled', () => {
    const settings = getStoredSettings()
    expect(settings.showCursorAvatars).toBe(true)
    expect(settings.showCursorLabels).toBe(true)
    expect(settings.showPresenceAvatars).toBe(true)
    expect(settings.showMinimap).toBe(true)
    expect(settings.snapToGrid).toBe(false)
    expect(settings.gridStyle).toBe('dots')
    expect(settings.canvasTheme).toBe('obsidian')
    expect(settings.aiModel).toBe('mistral-large')
    expect(settings.aiAutoFormat).toBe(true)
    expect(settings.exportScale).toBe(2)
  })

  it('persists customized settings to localStorage', () => {
    const customSettings: Partial<AppSettings> = {
      showCursorAvatars: false,
      snapToGrid: true,
      gridStyle: 'lines',
      canvasTheme: 'blueprint',
      aiModel: 'gemini-flash',
      exportScale: 3,
    }

    mockStorage.setItem(
      'ghost_ai_app_settings',
      JSON.stringify({ ...DEFAULT_APP_SETTINGS, ...customSettings })
    )

    const stored = getStoredSettings()
    expect(stored.showCursorAvatars).toBe(false)
    expect(stored.snapToGrid).toBe(true)
    expect(stored.gridStyle).toBe('lines')
    expect(stored.canvasTheme).toBe('blueprint')
    expect(stored.aiModel).toBe('gemini-flash')
    expect(stored.exportScale).toBe(3)
  })

  it('recovers gracefully from corrupted localStorage json', () => {
    mockStorage.setItem('ghost_ai_app_settings', 'INVALID_JSON_CORRUPTED{{{')
    const stored = getStoredSettings()
    expect(stored).toEqual(DEFAULT_APP_SETTINGS)
  })
})
