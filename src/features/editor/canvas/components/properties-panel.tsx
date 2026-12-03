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
} from 'lucide-react'
import { useReactFlow, useStore } from '@xyflow/react'
import { cn } from '@/lib/utils'
import { NODE_COLORS, NodeShape, FontSize, TextAlign, BorderStyle } from '@/lib/canvas/types'
import { useCanvasContext } from '../context/canvas-context'

const SHAPE_ICONS: Record<string, React.ReactNode> = {
  rectangle: <Square className="h-3.5 w-3.5" />,
  diamond: <Diamond className="h-3.5 w-3.5" />,
  circle: <Circle className="h-3.5 w-3.5" />,
  pill: <Pill className="h-3.5 w-3.5" />,
  cylinder: <Database className="h-3.5 w-3.5" />,
  hexagon: <Hexagon className="h-3.5 w-3.5" />,
}

const SHAPE_KEYS = ['rectangle', 'diamond', 'circle', 'pill', 'cylinder', 'hexagon'] as const

export function PropertiesPanel() {
  const { isReadOnly } = useCanvasContext()
  const { setNodes, setEdges } = useReactFlow()

  // Get selected nodes and edges
  const selectedNodes = useStore(useCallback((s) => s.nodes.filter((n) => n.selected), []))
  const selectedEdges = useStore(useCallback((s) => s.edges.filter((e) => e.selected), []))

  const hasSelection = selectedNodes.length > 0 || selectedEdges.length > 0
  const isMulti = selectedNodes.length + selectedEdges.length > 1
  const singleNode = selectedNodes.length === 1 ? selectedNodes[0] : null
  const singleEdge = selectedEdges.length === 1 ? selectedEdges[0] : null

  if (!hasSelection || isReadOnly) return null

  // Current values (from first selected node if multiple)
  const nodeData = singleNode?.data as any
  const edgeData = singleEdge?.data as any

  const currentColor = nodeData?.color || 'default'
  const currentShape: NodeShape = nodeData?.shape || 'rectangle'
  const currentFontSize: FontSize = nodeData?.fontSize || 'md'
  const currentTextAlign: TextAlign = nodeData?.textAlign || 'center'
  const currentBorderStyle: BorderStyle = nodeData?.borderStyle || 'solid'
  const currentOpacity: number = nodeData?.opacity !== undefined ? nodeData.opacity : 100
  const currentLocked: boolean = nodeData?.locked || false

  // Edge-specific
  const currentEdgeLineStyle = edgeData?.lineStyle || 'solid'
  const currentEdgeArrow = edgeData?.arrowType || 'arrow'

  // ——— Mutators ———
  const patchNodes = (patch: Record<string, any>) => {
    setNodes((nds) =>
      nds.map((n) => {
        if (!n.selected) return n
        return { ...n, data: { ...n.data, ...patch } }
      })
    )
  }

  const patchEdges = (patch: Record<string, any>) => {
    setEdges((eds) =>
      eds.map((e) => {
        if (!e.selected) return e
        return { ...e, data: { ...(e.data || {}), ...patch } }
      })
    )
  }

  const setColor = (color: string) => patchNodes({ color })
  const setShape = (shape: NodeShape) => patchNodes({ shape })
  const setFontSize = (fontSize: FontSize) => patchNodes({ fontSize })
  const setTextAlign = (textAlign: TextAlign) => patchNodes({ textAlign })
  const setBorderStyle = (borderStyle: BorderStyle) => patchNodes({ borderStyle })
  const setOpacity = (opacity: number) => patchNodes({ opacity })
  const toggleLock = () => patchNodes({ locked: !currentLocked })

  const setEdgeLineStyle = (lineStyle: string) => patchEdges({ lineStyle })
  const setEdgeArrow = (arrowType: string) => patchEdges({ arrowType })

  return (
    <div data-canvas-chrome="true" className="absolute right-4 top-1/2 -translate-y-1/2 z-40 w-52">
      <div className="flex flex-col gap-3 p-3 bg-bg-surface/90 backdrop-blur-xl border border-border-default rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            {isMulti
              ? `${selectedNodes.length + selectedEdges.length} selected`
              : singleNode
                ? singleNode.data?.shape === 'text' || singleNode.data?.shape === 'freehand'
                  ? singleNode.data.shape.charAt(0).toUpperCase() + singleNode.data.shape.slice(1)
                  : 'Shape'
                : 'Edge'}
          </span>
          {selectedNodes.length > 0 && (
            <button
              onClick={toggleLock}
              title={currentLocked ? 'Unlock' : 'Lock'}
              className="text-text-muted hover:text-text-primary transition-colors"
            >
              {currentLocked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Unlock className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {/* NODE PROPERTIES */}
        {selectedNodes.length > 0 && (
          <>
            {/* Color */}
            {singleNode?.data?.shape !== 'freehand' && (
              <div>
                <label className="text-[10px] text-text-muted uppercase tracking-wider mb-1.5 block">
                  Color
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(NODE_COLORS).map(([key, value]) => (
                    <button
                      key={key}
                      onClick={() => setColor(key)}
                      className={cn(
                        'w-5 h-5 rounded-full border-2 transition-all relative group',
                        currentColor === key
                          ? 'border-accent-primary scale-110 shadow-[0_0_0_2px_var(--bg-surface),0_0_0_4px_var(--accent-primary)]'
                          : 'border-border-default hover:scale-110'
                      )}
                      style={{ backgroundColor: value.fill }}
                      title={key}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Shape picker (not for text/freehand) */}
            {singleNode?.data?.shape !== 'text' && singleNode?.data?.shape !== 'freehand' && (
              <div>
                <label className="text-[10px] text-text-muted uppercase tracking-wider mb-1.5 block">
                  Shape
                </label>
                <div className="flex flex-wrap gap-1">
                  {SHAPE_KEYS.map((shape) => (
                    <button
                      key={shape}
                      onClick={() => setShape(shape)}
                      title={shape}
                      className={cn(
                        'w-7 h-7 flex items-center justify-center rounded-lg border transition-all',
                        currentShape === shape
                          ? 'bg-accent-primary/15 border-accent-primary text-accent-primary'
                          : 'border-border-default text-text-secondary hover:border-border-subtle hover:text-text-primary'
                      )}
                    >
                      {SHAPE_ICONS[shape]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Border style (not for text/freehand) */}
            {singleNode?.data?.shape !== 'text' && singleNode?.data?.shape !== 'freehand' && (
              <div>
                <label className="text-[10px] text-text-muted uppercase tracking-wider mb-1.5 block">
                  Border
                </label>
                <div className="flex gap-1">
                  {(['solid', 'dashed', 'dotted', 'none'] as BorderStyle[]).map((style) => (
                    <button
                      key={style}
                      onClick={() => setBorderStyle(style)}
                      title={style}
                      className={cn(
                        'flex-1 h-7 flex items-center justify-center rounded-lg border text-[10px] transition-all capitalize',
                        currentBorderStyle === style
                          ? 'bg-accent-primary/15 border-accent-primary text-accent-primary'
                          : 'border-border-default text-text-secondary hover:border-border-subtle hover:text-text-primary'
                      )}
                    >
                      {style === 'none' ? (
                        <Minus className="h-3 w-3" />
                      ) : (
                        <svg width="16" height="4" viewBox="0 0 16 4">
                          <line
                            x1="0"
                            y1="2"
                            x2="16"
                            y2="2"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeDasharray={
                              style === 'dashed' ? '4 2' : style === 'dotted' ? '1 2' : undefined
                            }
                          />
                        </svg>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Font size + align (for text, or all nodes) */}
            <div>
              <label className="text-[10px] text-text-muted uppercase tracking-wider mb-1.5 block">
                Text
              </label>
              <div className="flex gap-1 mb-1.5">
                {(['sm', 'md', 'lg'] as FontSize[]).map((size) => (
                  <button
                    key={size}
                    onClick={() => setFontSize(size)}
                    className={cn(
                      'flex-1 h-7 flex items-center justify-center rounded-lg border text-xs transition-all',
                      currentFontSize === size
                        ? 'bg-accent-primary/15 border-accent-primary text-accent-primary font-semibold'
                        : 'border-border-default text-text-secondary hover:border-border-subtle hover:text-text-primary'
                    )}
                  >
                    {size === 'sm' ? 'S' : size === 'md' ? 'M' : 'L'}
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
                    onClick={() => setTextAlign(align)}
                    className={cn(
                      'flex-1 h-7 flex items-center justify-center rounded-lg border transition-all',
                      currentTextAlign === align
                        ? 'bg-accent-primary/15 border-accent-primary text-accent-primary'
                        : 'border-border-default text-text-secondary hover:border-border-subtle hover:text-text-primary'
                    )}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>

            {/* Opacity */}
            <div>
              <label className="text-[10px] text-text-muted uppercase tracking-wider mb-1.5 flex items-center justify-between">
                Opacity
                <span className="text-text-secondary font-mono">{currentOpacity}%</span>
              </label>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={currentOpacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full h-1 rounded-full accent-accent-primary cursor-pointer"
              />
            </div>
          </>
        )}

        {/* EDGE PROPERTIES */}
        {singleEdge && selectedNodes.length === 0 && (
          <>
            <div>
              <label className="text-[10px] text-text-muted uppercase tracking-wider mb-1.5 block">
                Line
              </label>
              <div className="flex gap-1">
                {(['solid', 'dashed', 'dotted'] as const).map((style) => (
                  <button
                    key={style}
                    onClick={() => setEdgeLineStyle(style)}
                    title={style}
                    className={cn(
                      'flex-1 h-7 flex items-center justify-center rounded-lg border transition-all',
                      currentEdgeLineStyle === style
                        ? 'bg-accent-primary/15 border-accent-primary text-accent-primary'
                        : 'border-border-default text-text-secondary hover:border-border-subtle hover:text-text-primary'
                    )}
                  >
                    <svg width="18" height="4" viewBox="0 0 18 4">
                      <line
                        x1="0"
                        y1="2"
                        x2="18"
                        y2="2"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray={
                          style === 'dashed' ? '5 2' : style === 'dotted' ? '1 2' : undefined
                        }
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] text-text-muted uppercase tracking-wider mb-1.5 block">
                Arrow
              </label>
              <div className="flex gap-1">
                {(['arrow', 'open', 'none', 'both'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setEdgeArrow(type)}
                    title={type}
                    className={cn(
                      'flex-1 h-7 flex items-center justify-center rounded-lg border text-[10px] capitalize transition-all',
                      currentEdgeArrow === type
                        ? 'bg-accent-primary/15 border-accent-primary text-accent-primary'
                        : 'border-border-default text-text-secondary hover:border-border-subtle hover:text-text-primary'
                    )}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
