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
    nodes?: unknown
    edges?: unknown
    instructions?: unknown
    template?: unknown
    model?: unknown
    effort?: unknown
  }>(req)
  if (!bodyResult.ok) return bodyResult.response

  const { projectId, roomId, nodes, edges, instructions, template, model, effort } =
    bodyResult.data

  if (!Array.isArray(nodes) || nodes.length === 0) {
    return NextResponse.json({ error: 'nodes must be a non-empty array' }, { status: 400 })
  }
  if (edges !== undefined && !Array.isArray(edges)) {
    return NextResponse.json({ error: 'edges must be an array' }, { status: 400 })
  }

  try {
    const { convex } = authResult.ctx

    const resolved = await resolveWritableRoomProject(convex, { projectId, roomId })
    if (!resolved.ok) return resolved.response

    // Never forward a client-provided siteUrl: the Convex action resolves the
    // upload base server-side from its own configured app URL (B1).
    const result = await convex.action(api.ai.generateSpec, {
      projectId: resolved.projectId,
      nodes,
      edges: Array.isArray(edges) ? edges : [],
      ...(typeof instructions === 'string' && instructions.trim()
        ? { instructions: instructions.trim() }
        : {}),
      ...(typeof template === 'string' && template.trim() ? { template: template.trim() } : {}),
      ...(typeof model === 'string' ? { model } : {}),
      ...(typeof effort === 'string' ? { effort } : {}),
    })

    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    return handleApiError(error, 'Failed to generate technical specification')
  }
}
