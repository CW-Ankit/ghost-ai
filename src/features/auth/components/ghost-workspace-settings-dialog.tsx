'use client'

import React, { useEffect, useId, useState } from 'react'
import { Bot, Check, Download, Palette, RotateCcw, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { EditorButton } from '@/components/ui/editor-button'
import {
  type AiDetailLevel,
  type AiModelPreference,
  type ArrowheadStyle,
  type CanvasTheme,
  type ConnectorStyle,
  type ExportBackground,
  type ExportScale,
  type GridStyle,
  useAppSettings,
} from '@/hooks/use-app-settings'
import { SETTINGS_ACCENT_COLORS } from '@/lib/canvas/types'
import { cn } from '@/lib/utils'
import {
  SettingsGroup,
  SettingsModalShell,
  type SettingsNavItem,
  SettingsSectionHeader,
  SettingsSegmentedRow,
  SettingsToggleRow,
} from './settings-shell'

export type WorkspaceSettingsTabId = 'canvas' | 'collaboration' | 'ai' | 'exports'

export interface GhostWorkspaceSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: WorkspaceSettingsTabId
}

const WORKSPACE_NAV_ITEMS: ReadonlyArray<SettingsNavItem<WorkspaceSettingsTabId>> = [
  { id: 'canvas', label: 'Canvas', icon: Palette },
  { id: 'collaboration', label: 'Collaboration', icon: Users },
  { id: 'ai', label: 'AI Architect', icon: Bot },
  { id: 'exports', label: 'Exports & data', icon: Download },
]

const CANVAS_THEME_OPTIONS: ReadonlyArray<{
  id: CanvasTheme
  label: string
  swatchClass: string
}> = [
  { id: 'obsidian', label: 'Obsidian', swatchClass: 'bg-bg-base' },
  { id: 'blueprint', label: 'Blueprint', swatchClass: 'bg-bg-shell' },
  { id: 'midnight', label: 'Midnight', swatchClass: 'bg-bg-shell-deep' },
]

export function GhostWorkspaceSettingsDialog({
  open,
  onOpenChange,
  initialTab = 'canvas',
}: GhostWorkspaceSettingsDialogProps) {
  const { settings, updateSetting, resetSettings, clearLocalCache } = useAppSettings()
  const [activeTab, setActiveTab] = useState<WorkspaceSettingsTabId>(initialTab)

  const snapId = useId()
  const minimapId = useId()
  const autoPanId = useId()
  const presenceId = useId()
  const cursorAvatarsId = useId()
  const cursorLabelsId = useId()
  const watermarkId = useId()
  const tooltipsId = useId()
  const compactToolbarId = useId()

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      setActiveTab(initialTab)
    })
    return () => cancelAnimationFrame(frame)
  }, [open, initialTab])

  const handleReset = () => {
    resetSettings()
    toast.success('Workspace preferences reset')
  }

  const handleClearCache = () => {
    clearLocalCache()
    toast.success('Local canvas drafts cleared')
  }

  return (
    <SettingsModalShell
      open={open}
      onOpenChange={onOpenChange}
      title="Ghost AI"
      subtitle="Canvas, AI & export defaults"
      navLabel="Ghost AI preferences"
      navItems={WORKSPACE_NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      sidebarFooter={
        <EditorButton
          type="button"
          tone="ghost3d"
          size="xs"
          onClick={handleReset}
          className="w-full justify-start text-text-muted hover:text-text-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset defaults</span>
        </EditorButton>
      }
    >
      {activeTab === 'canvas' && (
        <>
          <SettingsSectionHeader
            title="Canvas"
            description="Appearance, grid snapping, and default connectors."
          />

          <SettingsGroup title="Surface">
            <div className="space-y-2.5 p-4">
              <div className="text-xs font-medium text-text-primary">Canvas theme</div>
              <div className="grid grid-cols-3 gap-2">
                {CANVAS_THEME_OPTIONS.map((theme) => {
                  const active = settings.canvasTheme === theme.id
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateSetting('canvasTheme', theme.id)}
                      className={cn(
                        'flex flex-col gap-2 rounded-xl border p-2.5 text-left text-xs font-medium transition-colors cursor-pointer',
                        active
                          ? 'border-accent-primary/45 bg-accent-primary-dim text-accent-primary'
                          : 'border-transparent bg-bg-elevated/80 text-text-secondary hover:bg-bg-subtle hover:text-text-primary'
                      )}
                    >
                      <div
                        className={cn(
                          'h-5 w-full rounded-lg border border-border-default',
                          theme.swatchClass
                        )}
                      />
                      <span className="truncate">{theme.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <SettingsSegmentedRow<GridStyle>
              label="Grid pattern"
              value={settings.gridStyle}
              onChange={(val) => updateSetting('gridStyle', val)}
              columnsClassName="grid-cols-2 sm:grid-cols-4"
              options={[
                { value: 'dots', label: 'Dots' },
                { value: 'lines', label: 'Lines' },
                { value: 'crosses', label: 'Crosses' },
                { value: 'none', label: 'None' },
              ]}
            />

            <div className="space-y-2.5 p-4">
              <div className="text-xs font-medium text-text-primary">Default shape accent</div>
              <div className="flex flex-wrap items-center gap-2.5">
                {SETTINGS_ACCENT_COLORS.map((color) => {
                  const active = settings.defaultShapeColor === color.value
                  return (
                    <button
                      key={color.value}
                      type="button"
                      aria-label={color.name}
                      aria-pressed={active}
                      title={color.name}
                      onClick={() => updateSetting('defaultShapeColor', color.value)}
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-xl border transition-transform cursor-pointer hover:scale-105',
                        active
                          ? 'border-text-primary ring-2 ring-accent-primary/35'
                          : 'border-border-default/60'
                      )}
                      style={{ backgroundColor: color.value }}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-bg-base stroke-[2.5]" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </SettingsGroup>

          <SettingsGroup title="Navigation & snapping">
            <SettingsToggleRow
              id={snapId}
              label="Snap to grid"
              description="Align moved nodes to a 15px grid."
              checked={settings.snapToGrid}
              onCheckedChange={(val) => updateSetting('snapToGrid', val)}
            />
            <SettingsToggleRow
              id={minimapId}
              label="Minimap"
              description="Show an interactive overview in the bottom-right corner."
              checked={settings.showMinimap}
              onCheckedChange={(val) => updateSetting('showMinimap', val)}
            />
            <SettingsToggleRow
              id={autoPanId}
              label="Center on select"
              description="Pan the viewport when selecting a node."
              checked={settings.autoPanOnSelect}
              onCheckedChange={(val) => updateSetting('autoPanOnSelect', val)}
            />
          </SettingsGroup>

          <SettingsGroup title="Default connectors">
            <SettingsSegmentedRow<ConnectorStyle>
              label="Edge path"
              value={settings.defaultConnectorStyle}
              onChange={(val) => updateSetting('defaultConnectorStyle', val)}
              options={[
                { value: 'bezier', label: 'Bezier' },
                { value: 'straight', label: 'Straight' },
                { value: 'step', label: 'Step' },
              ]}
            />
            <SettingsSegmentedRow<ArrowheadStyle>
              label="Arrowhead"
              value={settings.defaultArrowhead}
              onChange={(val) => updateSetting('defaultArrowhead', val)}
              columnsClassName="grid-cols-2 sm:grid-cols-4"
              options={[
                { value: 'arrow', label: 'Standard' },
                { value: 'open', label: 'Open' },
                { value: 'both', label: 'Both' },
                { value: 'none', label: 'None' },
              ]}
            />
          </SettingsGroup>
        </>
      )}

      {activeTab === 'collaboration' && (
        <>
          <SettingsSectionHeader
            title="Collaboration"
            description="Control how teammates and live cursors appear on the canvas."
          />

          <SettingsGroup title="Live presence">
            <SettingsToggleRow
              id={presenceId}
              label="Collaborator dock"
              description="Show active teammates in the canvas corner."
              checked={settings.showPresenceAvatars}
              onCheckedChange={(val) => updateSetting('showPresenceAvatars', val)}
            />
            <SettingsToggleRow
              id={cursorAvatarsId}
              label="Cursor avatars"
              description="Show profile photos beside live cursors."
              checked={settings.showCursorAvatars}
              onCheckedChange={(val) => updateSetting('showCursorAvatars', val)}
            />
            <SettingsToggleRow
              id={cursorLabelsId}
              label="Cursor names"
              description="Display teammate names next to live cursors."
              checked={settings.showCursorLabels}
              onCheckedChange={(val) => updateSetting('showCursorLabels', val)}
            />
          </SettingsGroup>
        </>
      )}

      {activeTab === 'ai' && (
        <>
          <SettingsSectionHeader
            title="AI Architect"
            description="Default model tier and output depth for new sessions."
          />

          <SettingsGroup title="Generation defaults">
            <SettingsSegmentedRow<AiModelPreference>
              label="Default model"
              description="Override per prompt inside the AI sidebar."
              value={settings.aiModel}
              onChange={(val) => updateSetting('aiModel', val)}
              columnsClassName="grid-cols-1 sm:grid-cols-3"
              options={[
                { value: 'nim-smart', label: 'Smart', hint: 'Complex architectures' },
                { value: 'nim-fast', label: 'Fast', hint: 'Quick diagram edits' },
                { value: 'nim-spec', label: 'Spec', hint: 'Technical Markdown' },
              ]}
            />

            <SettingsSegmentedRow<AiDetailLevel>
              label="Architecture depth"
              description="Controls reasoning effort and component granularity."
              value={settings.aiDetailLevel}
              onChange={(val) => updateSetting('aiDetailLevel', val)}
              columnsClassName="grid-cols-1 sm:grid-cols-3"
              options={[
                { value: 'concise', label: 'Concise', hint: 'Core tiers only' },
                { value: 'balanced', label: 'Balanced', hint: 'Recommended' },
                { value: 'comprehensive', label: 'In-depth', hint: 'Services & stores' },
              ]}
            />
          </SettingsGroup>
        </>
      )}

      {activeTab === 'exports' && (
        <>
          <SettingsSectionHeader
            title="Exports & data"
            description="Image export quality, toolbar density, and local browser drafts."
          />

          <SettingsGroup title="Image exports">
            <SettingsSegmentedRow<ExportScale>
              label="Resolution scale"
              value={settings.exportScale}
              onChange={(val) => updateSetting('exportScale', val)}
              columnsClassName="grid-cols-3"
              options={[
                { value: 1, label: '1x', hint: 'Standard' },
                { value: 2, label: '2x', hint: 'Retina' },
                { value: 3, label: '3x', hint: 'Print' },
              ]}
            />

            <SettingsSegmentedRow<ExportBackground>
              label="Background"
              value={settings.exportBackground}
              onChange={(val) => updateSetting('exportBackground', val)}
              columnsClassName="grid-cols-2"
              options={[
                { value: 'dark', label: 'Canvas dark' },
                { value: 'transparent', label: 'Transparent' },
              ]}
            />

            <SettingsToggleRow
              id={watermarkId}
              label="Export watermark"
              description="Stamp Ghost AI attribution in the corner of exported images."
              checked={settings.exportIncludeWatermark}
              onCheckedChange={(val) => updateSetting('exportIncludeWatermark', val)}
            />
          </SettingsGroup>

          <SettingsGroup title="Toolbar">
            <SettingsToggleRow
              id={tooltipsId}
              label="Shortcut hints"
              description="Show hotkey labels when hovering canvas tools."
              checked={settings.showTooltips}
              onCheckedChange={(val) => updateSetting('showTooltips', val)}
            />
            <SettingsToggleRow
              id={compactToolbarId}
              label="Compact toolbar"
              description="Use tighter spacing on the canvas tool dock."
              checked={settings.compactToolbar}
              onCheckedChange={(val) => updateSetting('compactToolbar', val)}
            />
          </SettingsGroup>

          <SettingsGroup title="Local browser data">
            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <div className="text-xs font-medium text-text-primary">Clear local drafts</div>
                <div className="mt-0.5 text-[11px] text-text-muted">
                  Remove cached canvas drafts stored in this browser.
                </div>
              </div>
              <EditorButton type="button" tone="socket" size="xs" onClick={handleClearCache}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear cache</span>
              </EditorButton>
            </div>

            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <div className="text-xs font-medium text-text-primary">Reset preferences</div>
                <div className="mt-0.5 text-[11px] text-text-muted">
                  Restore canvas, AI, and export defaults.
                </div>
              </div>
              <EditorButton type="button" tone="socket" size="xs" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset all</span>
              </EditorButton>
            </div>
          </SettingsGroup>
        </>
      )}
    </SettingsModalShell>
  )
}
