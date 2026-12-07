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
    currentNodes?: unknown
    currentEdges?: unknown
    history?: unknown
  }>(req)
  if (!bodyResult.ok) return bodyResult.response

  const { projectId, roomId, prompt, currentNodes, currentEdges, history } = bodyResult.data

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
  if (history !== undefined && !Array.isArray(history)) {
    return NextResponse.json({ error: 'history must be an array' }, { status: 400 })
  }

  try {
    const { convex } = authResult.ctx

    const resolved = await resolveWritableRoomProject(convex, { projectId, roomId })
    if (!resolved.ok) return resolved.response

    const result = await convex.action(api.ai.generateDesign, {
      projectId: resolved.projectId,
      prompt: prompt.trim(),
      currentNodes: currentNodes as Record<string, unknown>[] | undefined,
      currentEdges: currentEdges as Record<string, unknown>[] | undefined,
      history: history as Array<{ role: 'user' | 'assistant'; content: string }> | undefined,
    })

    return NextResponse.json(result, { status: 200 })
  } catch (error) {
    return handleApiError(error, 'Failed to generate architecture design')
  }
}
