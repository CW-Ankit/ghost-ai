'use client'

import React, { useState } from 'react'
import {
  Check,
  Download,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { SETTINGS_ACCENT_COLORS } from '@/lib/canvas/types'
import {
  SettingsDialogShell,
  SettingsOptionRow,
  SettingsSection,
  SettingsToggleRow,
  type SettingsNavItem,
} from './settings-shell'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

export type WorkspaceSettingsTabId = 'canvas' | 'collaboration' | 'exports'

export interface GhostWorkspaceSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: WorkspaceSettingsTabId
}

const WORKSPACE_NAV_ITEMS: ReadonlyArray<SettingsNavItem<WorkspaceSettingsTabId>> = [
  { id: 'canvas', label: 'Canvas', icon: SlidersHorizontal },
  { id: 'collaboration', label: 'Collaboration & AI', icon: Sparkles },
  { id: 'exports', label: 'Exports & Data', icon: Download },
]

export function GhostWorkspaceSettingsDialog({
  open,
  onOpenChange,
  initialTab = 'canvas',
}: GhostWorkspaceSettingsDialogProps) {
  const { settings, updateSetting, resetSettings, clearLocalCache } = useAppSettings()
  const [activeTab, setActiveTab] = useState<WorkspaceSettingsTabId>(initialTab)
  const [clearingCache, setClearingCache] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setActiveTab(initialTab)
    }
    onOpenChange(nextOpen)
  }

  const handleReset = () => {
    resetSettings()
    toast.success('Settings reset to defaults')
  }

  const handleClearCache = () => {
    setClearingCache(true)
    try {
      clearLocalCache()
      toast.success('Cached drafts cleared')
    } finally {
      setClearingCache(false)
    }
  }

  return (
    <SettingsDialogShell
      open={open}
      onOpenChange={handleOpenChange}
      title="Settings"
      subtitle="Ghost AI preferences"
      navItems={WORKSPACE_NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      sidebarFooter={
        <button
          type="button"
          onClick={handleReset}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] px-3 py-2 text-xs font-medium text-text-muted hover:bg-white/[0.07] hover:text-text-primary transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset defaults</span>
        </button>
      }
    >
      {activeTab === 'canvas' && (
        <>
          <SettingsSection title="Surface">
            <SettingsOptionRow
              label="Theme"
              value={settings.canvasTheme}
              onChange={(val) => updateSetting('canvasTheme', val)}
              options={[
                { value: 'obsidian', label: 'Obsidian' },
                { value: 'blueprint', label: 'Blueprint' },
                { value: 'midnight', label: 'Midnight' },
              ]}
            />
            <SettingsOptionRow
              label="Grid"
              value={settings.gridStyle}
              columns={4}
              onChange={(val) => updateSetting('gridStyle', val)}
              options={[
                { value: 'dots', label: 'Dots' },
                { value: 'lines', label: 'Lines' },
                { value: 'crosses', label: 'Crosses' },
                { value: 'none', label: 'None' },
              ]}
            />
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-[13px] font-medium text-text-primary">
                Default shape color
              </span>
              <div className="flex items-center gap-2">
                {SETTINGS_ACCENT_COLORS.map((swatch) => {
                  const selected = settings.defaultShapeColor === swatch.value
                  return (
                    <button
                      key={swatch.value}
                      type="button"
                      title={swatch.name}
                      aria-label={`Set default shape color to ${swatch.name}`}
                      onClick={() => updateSetting('defaultShapeColor', swatch.value)}
                      className={cn(
                        'h-6 w-6 rounded-lg flex items-center justify-center transition-transform cursor-pointer',
                        selected
                          ? 'ring-2 ring-white/85 ring-offset-2 ring-offset-[#121821] scale-105'
                          : 'opacity-80 hover:opacity-100 hover:scale-105'
                      )}
                      style={{ backgroundColor: swatch.value }}
                    >
                      {selected && <Check className="h-3 w-3 text-[#061015] stroke-[3]" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </SettingsSection>

          <SettingsSection title="Behavior & toolbar">
            <SettingsToggleRow
              label="Snap to grid"
              checked={settings.snapToGrid}
              onCheckedChange={(val) => updateSetting('snapToGrid', val)}
            />
            <SettingsToggleRow
              label="Minimap"
              checked={settings.showMinimap}
              onCheckedChange={(val) => updateSetting('showMinimap', val)}
            />
            <SettingsToggleRow
              label="Center on select"
              checked={settings.autoPanOnSelect}
              onCheckedChange={(val) => updateSetting('autoPanOnSelect', val)}
            />
            <SettingsToggleRow
              label="Shortcut hints"
              checked={settings.showTooltips}
              onCheckedChange={(val) => updateSetting('showTooltips', val)}
            />
            <SettingsToggleRow
              label="Compact toolbar"
              checked={settings.compactToolbar}
              onCheckedChange={(val) => updateSetting('compactToolbar', val)}
            />
          </SettingsSection>

          <SettingsSection title="Default connectors">
            <SettingsOptionRow
              label="Path"
              value={settings.defaultConnectorStyle}
              onChange={(val) => updateSetting('defaultConnectorStyle', val)}
              options={[
                { value: 'bezier', label: 'Smooth' },
                { value: 'straight', label: 'Straight' },
                { value: 'step', label: 'Step' },
              ]}
            />
            <SettingsOptionRow
              label="Arrowhead"
              value={settings.defaultArrowhead}
              columns={4}
              onChange={(val) => updateSetting('defaultArrowhead', val)}
              options={[
                { value: 'arrow', label: 'Standard' },
                { value: 'open', label: 'Open' },
                { value: 'both', label: 'Both' },
                { value: 'none', label: 'None' },
              ]}
            />
          </SettingsSection>
        </>
      )}

      {activeTab === 'collaboration' && (
        <>
          <SettingsSection title="Live presence">
            <SettingsToggleRow
              label="Collaborator dock"
              checked={settings.showPresenceAvatars}
              onCheckedChange={(val) => updateSetting('showPresenceAvatars', val)}
            />
            <SettingsToggleRow
              label="Cursor avatars"
              checked={settings.showCursorAvatars}
              onCheckedChange={(val) => updateSetting('showCursorAvatars', val)}
            />
            <SettingsToggleRow
              label="Cursor names"
              checked={settings.showCursorLabels}
              onCheckedChange={(val) => updateSetting('showCursorLabels', val)}
            />
          </SettingsSection>

          <SettingsSection title="AI Architect">
            <SettingsOptionRow
              label="Default model"
              value={settings.aiModel}
              onChange={(val) => updateSetting('aiModel', val)}
              options={[
                { value: 'nim-smart', label: 'Smart' },
                { value: 'nim-fast', label: 'Fast' },
                { value: 'nim-spec', label: 'Spec' },
              ]}
            />
            <SettingsOptionRow
              label="Architecture detail"
              value={settings.aiDetailLevel}
              onChange={(val) => updateSetting('aiDetailLevel', val)}
              options={[
                { value: 'concise', label: 'Concise' },
                { value: 'balanced', label: 'Balanced' },
                { value: 'comprehensive', label: 'In-depth' },
              ]}
            />
          </SettingsSection>
        </>
      )}

      {activeTab === 'exports' && (
        <>
          <SettingsSection title="Image exports">
            <SettingsOptionRow
              label="Resolution"
              value={settings.exportScale}
              onChange={(val) => updateSetting('exportScale', val)}
              options={[
                { value: 1, label: '1x' },
                { value: 2, label: '2x' },
                { value: 3, label: '3x' },
              ]}
            />
            <SettingsOptionRow
              label="Background"
              columns={2}
              value={settings.exportBackground}
              onChange={(val) => updateSetting('exportBackground', val)}
              options={[
                { value: 'dark', label: 'Canvas dark' },
                { value: 'transparent', label: 'Transparent' },
              ]}
            />
            <SettingsToggleRow
              label="Watermark"
              checked={settings.exportIncludeWatermark}
              onCheckedChange={(val) => updateSetting('exportIncludeWatermark', val)}
            />
          </SettingsSection>

          <SettingsSection title="Local data">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="text-[13px] font-medium text-text-primary">
                Browser drafts
              </span>
              <button
                type="button"
                disabled={clearingCache}
                onClick={handleClearCache}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-white/[0.1] hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear cache</span>
              </button>
            </div>
          </SettingsSection>
        </>
      )}
    </SettingsDialogShell>
  )
}
