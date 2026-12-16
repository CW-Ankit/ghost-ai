'use client'

import React, { createContext, useContext, useMemo } from 'react'
import {
  computeGraphEdgeRoutingPlans,
  type EdgeRoutePlan,
  type RoutedEdgeInput,
} from '../lib/edge-routing'
import type { GraphNodeLike } from '@/convex/lib/canvasGraph'

const EMPTY_PLANS = new Map<string, EdgeRoutePlan>()

const EdgeRoutingContext = createContext<Map<string, EdgeRoutePlan>>(EMPTY_PLANS)

interface EdgeRoutingProviderProps {
  nodes: readonly GraphNodeLike[]
  edges: readonly RoutedEdgeInput[]
  children: React.ReactNode
}

export function EdgeRoutingProvider({ nodes, edges, children }: EdgeRoutingProviderProps) {
  const plans = useMemo(() => computeGraphEdgeRoutingPlans(nodes, edges), [nodes, edges])
  return <EdgeRoutingContext.Provider value={plans}>{children}</EdgeRoutingContext.Provider>
}

export function useEdgeRoutePlan(edgeId: string): EdgeRoutePlan | undefined {
  const plans = useContext(EdgeRoutingContext)
  return plans.get(edgeId)
}
