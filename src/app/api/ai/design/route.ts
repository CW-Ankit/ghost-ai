import { NextRequest, NextResponse } from 'next/server'
import { api } from '@/convex/_generated/api'
import { getAuthenticatedConvex, handleApiError, parseJsonBody } from '@/lib/server/api-auth'
import { resolveWritableRoomProject } from '@/lib/server/project-access'

export async function POST(req: NextRequest) {
  const authResult = await getAuthenticatedConvex()
  if (!authResult.ok) return authResult.response

  const bodyResult = await parseJsonBody<{
    projectId?: unknown
    roomId?: unknown
    prompt?: unknown
    model?: unknown
    effort?: unknown
    currentNodes?: unknown
    currentEdges?: unknown
    selectedNodeIds?: unknown
    selectedEdgeIds?: unknown
    viewportCenter?: unknown
    history?: unknown
  }>(req)
  if (!bodyResult.ok) return bodyResult.response

  const {
    projectId,
    roomId,
    prompt,
    model,
    effort,
    currentNodes,
    currentEdges,
    selectedNodeIds,
    selectedEdgeIds,
    viewportCenter,
    history,
  } = bodyResult.data

  if (typeof prompt !== 'string' || !prompt.trim()) {
    return NextResponse.json(
      { error: 'prompt is required and must be a non-empty string' },
      { status: 400 }
    )
  }
  if (currentNodes !== undefined && !Array.isArray(currentNodes)) {
    return NextResponse.json({ error: 'currentNodes must be an array' }, { status: 400 })
  }
  if (currentEdges !== undefined && !Array.isArray(currentEdges)) {
    return NextResponse.json({ error: 'currentEdges must be an array' }, { status: 400 })
  }
  if (
    selectedNodeIds !== undefined &&
    (!Array.isArray(selectedNodeIds) || !selectedNodeIds.every((id) => typeof id === 'string'))
  ) {
    return NextResponse.json(
      { error: 'selectedNodeIds must be an array of strings' },
      { status: 400 }
    )
  }
  if (
    selectedEdgeIds !== undefined &&
    (!Array.isArray(selectedEdgeIds) || !selectedEdgeIds.every((id) => typeof id === 'string'))
  ) {
    return NextResponse.json(
      { error: 'selectedEdgeIds must be an array of strings' },
      { status: 400 }
    )
  }
  if (history !== undefined && !Array.isArray(history)) {
    return NextResponse.json({ error: 'history must be an array' }, { status: 400 })
  }

  const parsedViewportCenter =
    viewportCenter !== null &&
    typeof viewportCenter === 'object' &&
    !Array.isArray(viewportCenter) &&
    typeof (viewportCenter as { x?: unknown }).x === 'number' &&
    Number.isFinite((viewportCenter as { x: number }).x) &&
    typeof (viewportCenter as { y?: unknown }).y === 'number' &&
    Number.isFinite((viewportCenter as { y: number }).y)
      ? {
          x: (viewportCenter as { x: number }).x,
          y: (viewportCenter as { y: number }).y,
        }
      : undefined

  try {
    const { convex } = authResult.ctx

    const resolved = await resolveWritableRoomProject(convex, { projectId, roomId })
    if (!resolved.ok) return resolved.response

    const result = await convex.action(api.ai.generateDesign, {
      projectId: resolved.projectId,
      prompt: prompt.trim(),
      ...(typeof model === 'string' ? { model } : {}),
      ...(typeof effort === 'string' ? { effort } : {}),
      currentNodes: currentNodes as Record<string, unknown>[] | undefined,
      currentEdges: currentEdges as Record<string, unknown>[] | undefined,
      selectedNodeIds: selectedNodeIds as string[] | undefined,
      selectedEdgeIds: selectedEdgeIds as string[] | undefined,
      viewportCenter: parsedViewportCenter,
      history: history as Array<{ role: 'user' | 'assistant'; content: string }> | undefined,
    })

    return NextResponse.json(result, { status: 200 })
  } catch (error) {
    return handleApiError(error, 'Failed to generate architecture design')
  }
}
