'use client'

import React, { useCallback } from 'react'
import {
  Square,
  Diamond,
  Circle,
  Pill,
  Database,
  Hexagon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Lock,
  Unlock,
  Minus,
  Copy,
  Trash2,
  ArrowUpToLine,
  ArrowUp,
  ArrowDown,
  ArrowDownToLine,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignHorizontalSpaceBetween,
  AlignVerticalSpaceBetween,
  ArrowLeftRight,
  Activity,
  Maximize2,
  BoxSelect,
} from 'lucide-react'
import { useReactFlow, useStore } from '@xyflow/react'
import { cn } from '@/lib/utils'
import {
  BorderStyle,
  CanvasEdge,
  CanvasEdgeData,
  CanvasNode,
  EdgeArrowType,
  EdgeLineStyle,
  EdgeLineType,
  EdgeRoundness,
  FillStyle,
  FontSize,
  NODE_COLORS,
  NodeShape,
  RoughnessLevel,
  TextAlign,
} from '@/lib/canvas/types'
import { useEditorRoom } from '@/features/editor/context/editor-room-context'
import { useCanvasTool } from '../context/canvas-tool-context'
import {
  alignSelectedNodes,
  AlignmentKind,
  cloneSelectionWithEdges,
  DistributeAxis,
  distributeSelectedNodes,
  findEnclosedNodeIds,
  fitFrameToEnclosedNodes,
  LayerOrderAction,
  reorderNodesLayer,
  reverseCanvasEdge,
} from '../lib/canvas-actions'

const SHAPE_ICONS: Record<string, React.ReactNode> = {
  rectangle: <Square className="h-3.5 w-3.5" />,
  diamond: <Diamond className="h-3.5 w-3.5" />,
  circle: <Circle className="h-3.5 w-3.5" />,
  pill: <Pill className="h-3.5 w-3.5" />,
  cylinder: <Database className="h-3.5 w-3.5" />,
  hexagon: <Hexagon className="h-3.5 w-3.5" />,
}

const SHAPE_KEYS = ['rectangle', 'diamond', 'circle', 'pill', 'cylinder', 'hexagon'] as const

const CREATION_TOOLS = new Set([
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'frame',
  'text',
  'freehand',
])

function SectionLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
      <span>{children}</span>
      {right}
    </div>
  )
}

export function PropertiesPanel() {
  const { isReadOnly } = useEditorRoom()
  const { activeTool, toolDefaults, updateToolDefaults } = useCanvasTool()
  const { setNodes, setEdges, getEdges, deleteElements } = useReactFlow<CanvasNode, CanvasEdge>()

  const selectedNodes = useStore(
    useCallback((s) => s.nodes.filter((n) => n.selected) as CanvasNode[], [])
  )
  const selectedEdges = useStore(useCallback((s) => s.edges.filter((e) => e.selected), []))

  const hasSelection = selectedNodes.length > 0 || selectedEdges.length > 0
  const isDrawingTool = CREATION_TOOLS.has(activeTool)

  if (isReadOnly || (!hasSelection && !isDrawingTool)) return null

  const isMulti = selectedNodes.length + selectedEdges.length > 1
  const singleNode = selectedNodes.length === 1 ? selectedNodes[0] : null
  const onlyEdgesSelected = selectedNodes.length === 0 && selectedEdges.length > 0
  const singleEdge = selectedEdges.length === 1 && selectedNodes.length === 0 ? selectedEdges[0] : null
  const nodeData = selectedNodes[0]?.data
  const edgeData = selectedEdges[0]?.data as CanvasEdgeData | undefined

  const currentColor = nodeData?.color ?? toolDefaults.color
  const currentShape: NodeShape = nodeData?.shape ?? 'rectangle'
  const currentFontSize: FontSize = nodeData?.fontSize ?? toolDefaults.fontSize
  const currentTextAlign: TextAlign = nodeData?.textAlign ?? toolDefaults.textAlign
  const currentBorderStyle: BorderStyle = nodeData?.borderStyle ?? toolDefaults.borderStyle
  const currentFillStyle: FillStyle = nodeData?.fillStyle ?? toolDefaults.fillStyle
  const currentStrokeWidth: number = nodeData?.strokeWidth ?? toolDefaults.strokeWidth
  const currentRoughness: RoughnessLevel = nodeData?.roughness ?? toolDefaults.roughness
  const currentRoundness: EdgeRoundness = nodeData?.roundness ?? toolDefaults.roundness
  const currentOpacity: number = nodeData?.opacity !== undefined ? nodeData.opacity : toolDefaults.opacity
  const currentLocked = Boolean(nodeData?.locked)

  const currentEdgeLineStyle: EdgeLineStyle = edgeData?.lineStyle || 'solid'
  const currentEdgeLineType: EdgeLineType = edgeData?.lineType || 'smooth'
  const currentEdgeArrow: EdgeArrowType = edgeData?.arrowType || 'arrow'
  const currentEdgeColor: string = edgeData?.strokeColor || 'var(--border-subtle)'
  const currentEdgeWidth: number = edgeData?.strokeWidth || 1.5
  const currentEdgeAnimated = Boolean(edgeData?.animated)
  const currentEdgeLabel: string = edgeData?.label || ''

  const patchColor = (colorKey: string) => {
    const palette = NODE_COLORS[colorKey] || NODE_COLORS.default
    updateToolDefaults({ color: colorKey })
    if (selectedNodes.length === 0) return
    setNodes((nds) =>
      nds.map((n) => {
        if (!n.selected) return n
        const isText = n.data?.shape === 'text'
        const strokeColor = isText
          ? colorKey === 'default'
            ? 'var(--text-primary)'
            : palette.text
          : palette.stroke
        return { ...n, data: { ...n.data, color: colorKey, strokeColor } }
      })
    )
  }

  const patchNodesOrDefaults = (patch: Partial<CanvasNode['data']>) => {
    updateToolDefaults(patch as Partial<typeof toolDefaults>)
    if (selectedNodes.length === 0) return
    setNodes((nds) =>
      nds.map((n) => (n.selected ? { ...n, data: { ...n.data, ...patch } } : n))
    )
  }

  const patchEdges = (patch: Partial<CanvasEdgeData>) => {
    setEdges((eds) =>
      eds.map((e) => (e.selected ? { ...e, data: { ...(e.data || {}), ...patch } } : e))
    )
  }

  const handleReverseEdges = () => {
    setEdges((eds) => eds.map((e) => (e.selected ? reverseCanvasEdge(e) : e)))
  }

  const handleAlign = (alignment: AlignmentKind) => {
    const selectedIds = new Set(selectedNodes.map((n) => n.id))
    setNodes((nds) => alignSelectedNodes(nds, selectedIds, alignment))
  }

  const handleDistribute = (axis: DistributeAxis) => {
    const selectedIds = new Set(selectedNodes.map((n) => n.id))
    setNodes((nds) => distributeSelectedNodes(nds, selectedIds, axis))
  }

  const handleReorder = (action: LayerOrderAction) => {
    const selectedIds = new Set(selectedNodes.map((n) => n.id))
    setNodes((nds) => reorderNodesLayer(nds, selectedIds, action))
  }

  const handleDuplicate = () => {
    if (selectedNodes.length === 0) return
    const { clonedNodes, clonedEdges } = cloneSelectionWithEdges(
      selectedNodes,
      getEdges(),
      { x: 24, y: 24 }
    )
    setNodes((nds) => [...nds.map((n) => ({ ...n, selected: false })), ...clonedNodes])
    if (clonedEdges.length > 0) {
      setEdges((eds) => [...eds, ...clonedEdges])
    }
  }

  const handleFitFrame = () => {
    if (!singleNode || singleNode.data?.shape !== 'frame') return
    setNodes((nds) => fitFrameToEnclosedNodes(singleNode.id, nds))
  }

  const handleSelectFrameContents = () => {
    if (!singleNode || singleNode.data?.shape !== 'frame') return
    setNodes((nds) => {
      const enclosed = new Set(findEnclosedNodeIds(singleNode, nds))
      if (enclosed.size === 0) return nds
      return nds.map((n) => ({ ...n, selected: enclosed.has(n.id) }))
    })
  }

  const handleDelete = () => {
    deleteElements({
      nodes: selectedNodes.map((n) => ({ id: n.id })),
      edges: selectedEdges.map((e) => ({ id: e.id })),
    })
  }

  const isFreehandOnly =
    (selectedNodes.length > 0 && selectedNodes.every((n) => n.data?.shape === 'freehand')) ||
    (selectedNodes.length === 0 && activeTool === 'freehand')

  const isTextOnly =
    (selectedNodes.length > 0 && selectedNodes.every((n) => n.data?.shape === 'text')) ||
    (selectedNodes.length === 0 && activeTool === 'text')

  const isFrameOnly =
    (selectedNodes.length > 0 && selectedNodes.every((n) => n.data?.shape === 'frame')) ||
    (selectedNodes.length === 0 && activeTool === 'frame')

  const isBasicShapesSelection =
    selectedNodes.length > 0 &&
    selectedNodes.every((n) =>
      (SHAPE_KEYS as readonly string[]).includes(n.data?.shape || 'rectangle')
    )

  const showShapeControls = !onlyEdgesSelected && !isTextOnly && !isFreehandOnly
  const showStrokeWidth = !onlyEdgesSelected && !isTextOnly
  const showTextControls = !onlyEdgesSelected && !isFreehandOnly

  return (
    <div
      data-canvas-chrome="true"
      className="absolute left-4 top-4 z-40 w-[228px] max-h-[calc(100vh-170px)] overflow-y-auto no-scrollbar"
    >
      <div className="flex flex-col gap-3 p-3 bg-[#0d1117]/92 backdrop-blur-xl border border-white/[0.09] rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.55)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
          <span className="text-[11px] font-semibold text-text-secondary tracking-wide">
            {isMulti
              ? `${selectedNodes.length + selectedEdges.length} selected`
              : singleNode
                ? `${(singleNode.data?.shape || 'shape').toString().replace(/^\w/, (c) => c.toUpperCase())}`
                : onlyEdgesSelected
                  ? 'Connector'
                  : `New ${activeTool}`}
          </span>
          {selectedNodes.length > 0 && (
            <button
              type="button"
              onClick={() => patchNodesOrDefaults({ locked: !currentLocked })}
              title={currentLocked ? 'Unlock' : 'Lock'}
              className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-white/[0.06] transition-colors"
            >
              {currentLocked ? (
                <Lock className="h-3.5 w-3.5 text-accent-primary" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {/* NODE / TOOL INSPECTOR */}
        {!onlyEdgesSelected && (
          <>
            {/* Inline Label for single selected node */}
            {singleNode && singleNode.data?.shape !== 'freehand' && (
              <div>
                <SectionLabel>Label</SectionLabel>
                <input
                  type="text"
                  value={singleNode.data?.label || ''}
                  placeholder={singleNode.data?.shape === 'frame' ? 'Container name...' : 'Component label...'}
                  onChange={(e) => patchNodesOrDefaults({ label: e.target.value })}
                  className="w-full h-7 px-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-text-primary placeholder:text-text-faint outline-none focus:border-accent-primary/60"
                />
              </div>
            )}

            {/* Palette */}
            <div>
              <SectionLabel>Color</SectionLabel>
              <div className="grid grid-cols-8 gap-1">
                {Object.entries(NODE_COLORS).map(([key, value]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => patchColor(key)}
                    title={key}
                    className={cn(
                      'w-5 h-5 rounded-md border transition-transform',
                      currentColor === key
                        ? 'scale-110 ring-2 ring-accent-primary ring-offset-1 ring-offset-[#0d1117]'
                        : 'hover:scale-110 border-white/15'
                    )}
                    style={{
                      backgroundColor: value.fill,
                      borderColor: value.stroke,
                    }}
                  />
                ))}
              </div>
            </div>

            {showStrokeWidth && !showShapeControls && (
              <div>
                <SectionLabel>Stroke Width</SectionLabel>
                <div className="flex gap-1">
                  {[1.5, 2.5, 4].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => patchNodesOrDefaults({ strokeWidth: w })}
                      title={`${w}px`}
                      className={cn(
                        'flex-1 h-7 flex items-center justify-center rounded-lg border transition-colors',
                        currentStrokeWidth === w
                          ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                          : 'border-white/[0.08] text-text-secondary hover:bg-white/[0.04]'
                      )}
                    >
                      <span
                        className="block w-4 rounded-full bg-current"
                        style={{ height: Math.max(1.5, w * 0.85) }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showShapeControls && (
              <>
                {/* Fill Pattern */}
                <div>
                  <SectionLabel>Fill</SectionLabel>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        { id: 'solid', label: 'Solid' },
                        { id: 'hachure', label: 'Hatch' },
                        { id: 'cross-hatch', label: 'Cross' },
                        { id: 'none', label: 'Clear' },
                      ] as { id: FillStyle; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => patchNodesOrDefaults({ fillStyle: opt.id })}
                        className={cn(
                          'h-7 rounded-lg border text-[10px] font-medium transition-colors',
                          currentFillStyle === opt.id
                            ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                            : 'border-white/[0.08] text-text-muted hover:text-text-primary hover:bg-white/[0.04]'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stroke Width + Style */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <SectionLabel>Stroke</SectionLabel>
                    <div className="flex gap-1">
                      {[1.5, 2.5, 4].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => patchNodesOrDefaults({ strokeWidth: w })}
                          title={`${w}px`}
                          className={cn(
                            'flex-1 h-7 flex items-center justify-center rounded-lg border transition-colors',
                            currentStrokeWidth === w
                              ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                              : 'border-white/[0.08] text-text-secondary hover:bg-white/[0.04]'
                          )}
                        >
                          <span
                            className="block w-3.5 rounded-full bg-current"
                            style={{ height: Math.max(1.5, w * 0.85) }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <SectionLabel>Border</SectionLabel>
                    <div className="flex gap-1">
                      {(['solid', 'dashed', 'dotted', 'none'] as BorderStyle[]).map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() => patchNodesOrDefaults({ borderStyle: style })}
                          title={style}
                          className={cn(
                            'flex-1 h-7 flex items-center justify-center rounded-lg border transition-colors',
                            currentBorderStyle === style
                              ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                              : 'border-white/[0.08] text-text-secondary hover:bg-white/[0.04]'
                          )}
                        >
                          {style === 'none' ? (
                            <Minus className="h-3 w-3" />
                          ) : (
                            <svg width="12" height="4" viewBox="0 0 12 4">
                              <line
                                x1="0"
                                y1="2"
                                x2="12"
                                y2="2"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeDasharray={
                                  style === 'dashed' ? '3 2' : style === 'dotted' ? '1 2' : undefined
                                }
                              />
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Sloppiness + Roundness */}
                <div className={cn('grid gap-2', isFrameOnly ? 'grid-cols-1' : 'grid-cols-2')}>
                  <div>
                    <SectionLabel>Sloppiness</SectionLabel>
                    <div className="flex gap-1">
                      {(
                        [
                          { level: 0, label: 'Clean' },
                          { level: 1, label: 'Sketch' },
                          { level: 2, label: 'Rough' },
                        ] as { level: RoughnessLevel; label: string }[]
                      ).map((r) => (
                        <button
                          key={r.level}
                          type="button"
                          onClick={() => patchNodesOrDefaults({ roughness: r.level })}
                          title={r.label}
                          className={cn(
                            'flex-1 h-7 rounded-lg border text-[10px] transition-colors',
                            currentRoughness === r.level
                              ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary font-medium'
                              : 'border-white/[0.08] text-text-muted hover:text-text-primary hover:bg-white/[0.04]'
                          )}
                        >
                          {isFrameOnly ? r.label : r.label.slice(0, 3)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {!isFrameOnly && (
                    <div>
                      <SectionLabel>Edges</SectionLabel>
                      <div className="flex gap-1">
                        {(['sharp', 'round'] as EdgeRoundness[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => patchNodesOrDefaults({ roundness: r })}
                            className={cn(
                              'flex-1 h-7 rounded-lg border text-[10px] capitalize transition-colors',
                              currentRoundness === r
                                ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary font-medium'
                                : 'border-white/[0.08] text-text-muted hover:text-text-primary hover:bg-white/[0.04]'
                            )}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Frame container quick actions */}
            {singleNode?.data?.shape === 'frame' && (
              <div>
                <SectionLabel>Container</SectionLabel>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectFrameContents}
                    title="Select all nodes inside this frame"
                    className="h-7 flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] text-[10px] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <BoxSelect className="h-3 w-3" />
                    <span>Select Inside</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFitFrame}
                    title="Resize frame tightly around contents"
                    className="h-7 flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] text-[10px] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Fit Contents</span>
                  </button>
                </div>
              </div>
            )}

            {/* Shape switcher when editing existing basic shape(s) */}
            {isBasicShapesSelection && (
                <div>
                  <SectionLabel>Shape</SectionLabel>
                  <div className="grid grid-cols-6 gap-1">
                    {SHAPE_KEYS.map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() => patchNodesOrDefaults({ shape })}
                        title={shape}
                        className={cn(
                          'h-7 flex items-center justify-center rounded-lg border transition-colors',
                          currentShape === shape
                            ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                            : 'border-white/[0.08] text-text-secondary hover:bg-white/[0.04]'
                        )}
                      >
                        {SHAPE_ICONS[shape]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {/* Text controls */}
            {showTextControls && (
              <div>
                <SectionLabel>Typography</SectionLabel>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex gap-1">
                    {(['sm', 'md', 'lg'] as FontSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => patchNodesOrDefaults({ fontSize: size })}
                        className={cn(
                          'flex-1 h-7 rounded-lg border text-[11px] uppercase transition-colors',
                          currentFontSize === size
                            ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary font-semibold'
                            : 'border-white/[0.08] text-text-muted hover:text-text-primary'
                        )}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    {(
                      [
                        { align: 'left', icon: <AlignLeft className="h-3.5 w-3.5" /> },
                        { align: 'center', icon: <AlignCenter className="h-3.5 w-3.5" /> },
                        { align: 'right', icon: <AlignRight className="h-3.5 w-3.5" /> },
                      ] as { align: TextAlign; icon: React.ReactNode }[]
                    ).map(({ align, icon }) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => patchNodesOrDefaults({ textAlign: align })}
                        className={cn(
                          'flex-1 h-7 flex items-center justify-center rounded-lg border transition-colors',
                          currentTextAlign === align
                            ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                            : 'border-white/[0.08] text-text-muted hover:text-text-primary'
                        )}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Opacity */}
            <div>
              <SectionLabel right={<span className="font-mono text-text-secondary">{currentOpacity}%</span>}>
                Opacity
              </SectionLabel>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={currentOpacity}
                onChange={(e) => patchNodesOrDefaults({ opacity: Number(e.target.value) })}
                className="w-full h-1 rounded-full accent-accent-primary cursor-pointer"
              />
            </div>

            {/* Align & Distribute (multi-select) */}
            {selectedNodes.length >= 2 && (
              <div>
                <SectionLabel>Align &amp; Distribute</SectionLabel>
                <div className="grid grid-cols-6 gap-1">
                  <button
                    type="button"
                    onClick={() => handleAlign('left')}
                    title="Align left"
                    className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <AlignHorizontalJustifyStart className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('center')}
                    title="Align horizontal center"
                    className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('right')}
                    title="Align right"
                    className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <AlignHorizontalJustifyEnd className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('top')}
                    title="Align top"
                    className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <AlignVerticalJustifyStart className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('middle')}
                    title="Align vertical middle"
                    className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <AlignVerticalJustifyCenter className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlign('bottom')}
                    title="Align bottom"
                    className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <AlignVerticalJustifyEnd className="h-3.5 w-3.5" />
                  </button>
                </div>
                {selectedNodes.length >= 3 && (
                  <div className="grid grid-cols-2 gap-1 mt-1">
                    <button
                      type="button"
                      onClick={() => handleDistribute('horizontal')}
                      className="h-7 flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] text-[10px] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                    >
                      <AlignHorizontalSpaceBetween className="h-3 w-3" />
                      <span>Dist H</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDistribute('vertical')}
                      className="h-7 flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] text-[10px] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                    >
                      <AlignVerticalSpaceBetween className="h-3 w-3" />
                      <span>Dist V</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Layer Order + Quick Actions */}
            {selectedNodes.length > 0 && (
              <div className="pt-1 border-t border-white/[0.06] space-y-2">
                <div>
                  <SectionLabel>Layers</SectionLabel>
                  <div className="grid grid-cols-4 gap-1">
                    <button
                      type="button"
                      onClick={() => handleReorder('back')}
                      title="Send to back"
                      className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                    >
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorder('backward')}
                      title="Send backward"
                      className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorder('forward')}
                      title="Bring forward"
                      className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorder('front')}
                      title="Bring to front"
                      className="h-7 flex items-center justify-center rounded-lg border border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                    >
                      <ArrowUpToLine className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    title="Duplicate (Ctrl+D)"
                    className="h-7 flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] text-[11px] text-text-secondary hover:text-text-primary hover:bg-white/[0.05]"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    title="Delete selected (Del)"
                    className="h-7 flex items-center justify-center gap-1.5 rounded-lg border border-state-error/30 text-[11px] text-state-error hover:bg-state-error/10"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* EDGE PROPERTIES (supports single and multi-edge selection) */}
        {onlyEdgesSelected && (
          <div className="space-y-2.5">
            {singleEdge && (
              <div>
                <SectionLabel>Label</SectionLabel>
                <input
                  type="text"
                  value={currentEdgeLabel}
                  placeholder="Protocol / Event..."
                  onChange={(e) => patchEdges({ label: e.target.value })}
                  className="w-full h-7 px-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-text-primary placeholder:text-text-faint outline-none focus:border-accent-primary/60"
                />
              </div>
            )}

            <div>
              <SectionLabel>Color</SectionLabel>
              <div className="grid grid-cols-8 gap-1">
                {Object.entries(NODE_COLORS).map(([key, value]) => {
                  const swatchColor = key === 'default' ? 'var(--border-subtle)' : value.stroke
                  const isActive = currentEdgeColor === swatchColor
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => patchEdges({ strokeColor: swatchColor })}
                      title={key}
                      className={cn(
                        'w-5 h-5 rounded-md border transition-transform',
                        isActive
                          ? 'scale-110 ring-2 ring-accent-primary ring-offset-1 ring-offset-[#0d1117]'
                          : 'hover:scale-110 border-white/15'
                      )}
                      style={{
                        backgroundColor: key === 'default' ? '#4b5565' : value.stroke,
                        borderColor: 'rgba(255,255,255,0.2)',
                      }}
                    />
                  )
                })}
              </div>
            </div>

            <div>
              <SectionLabel>Routing</SectionLabel>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'smooth', label: 'Smooth' },
                    { id: 'bezier', label: 'Curve' },
                    { id: 'straight', label: 'Line' },
                    { id: 'step', label: 'Step' },
                  ] as { id: EdgeLineType; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patchEdges({ lineType: opt.id })}
                    className={cn(
                      'h-7 rounded-lg border text-[10px] transition-colors',
                      currentEdgeLineType === opt.id
                        ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary font-medium'
                        : 'border-white/[0.08] text-text-muted hover:text-text-primary hover:bg-white/[0.04]'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <SectionLabel>Stroke</SectionLabel>
                <div className="flex gap-1">
                  {[1.5, 2.5, 4].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => patchEdges({ strokeWidth: w })}
                      title={`${w}px`}
                      className={cn(
                        'flex-1 h-7 flex items-center justify-center rounded-lg border transition-colors',
                        currentEdgeWidth === w
                          ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                          : 'border-white/[0.08] text-text-secondary hover:bg-white/[0.04]'
                      )}
                    >
                      <span
                        className="block w-3.5 rounded-full bg-current"
                        style={{ height: Math.max(1.5, w * 0.85) }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <SectionLabel>Pattern</SectionLabel>
                <div className="flex gap-1">
                  {(['solid', 'dashed', 'dotted'] as EdgeLineStyle[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => patchEdges({ lineStyle: style })}
                      title={style}
                      className={cn(
                        'flex-1 h-7 flex items-center justify-center rounded-lg border transition-colors',
                        currentEdgeLineStyle === style
                          ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary'
                          : 'border-white/[0.08] text-text-secondary hover:bg-white/[0.04]'
                      )}
                    >
                      <svg width="14" height="4" viewBox="0 0 14 4">
                        <line
                          x1="0"
                          y1="2"
                          x2="14"
                          y2="2"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeDasharray={
                            style === 'dashed' ? '4 2' : style === 'dotted' ? '1.5 2' : undefined
                          }
                        />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <SectionLabel>Arrowhead</SectionLabel>
              <div className="grid grid-cols-5 gap-1">
                {(['arrow', 'open', 'dot', 'both', 'none'] as EdgeArrowType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => patchEdges({ arrowType: type })}
                    className={cn(
                      'h-7 rounded-lg border text-[10px] capitalize transition-colors',
                      currentEdgeArrow === type
                        ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary font-medium'
                        : 'border-white/[0.08] text-text-muted hover:text-text-primary hover:bg-white/[0.04]'
                    )}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => patchEdges({ animated: !currentEdgeAnimated })}
                className={cn(
                  'h-7 flex items-center justify-center gap-1 rounded-lg border text-[10px] transition-colors',
                  currentEdgeAnimated
                    ? 'bg-accent-primary/15 border-accent-primary/70 text-accent-primary font-medium'
                    : 'border-white/[0.08] text-text-secondary hover:text-text-primary hover:bg-white/[0.04]'
                )}
              >
                <Activity className="h-3 w-3" />
                <span>Flow</span>
              </button>
              <button
                type="button"
                onClick={handleReverseEdges}
                title="Swap source and target direction"
                className="h-7 flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] text-[10px] text-text-secondary hover:text-text-primary hover:bg-white/[0.04]"
              >
                <ArrowLeftRight className="h-3 w-3" />
                <span>Reverse</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleDelete}
              className="w-full h-7 flex items-center justify-center gap-1.5 rounded-lg border border-state-error/30 text-[11px] text-state-error hover:bg-state-error/10"
            >
              <Trash2 className="h-3 w-3" />
              <span>{selectedEdges.length > 1 ? `Delete ${selectedEdges.length} Connectors` : 'Delete Connector'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
