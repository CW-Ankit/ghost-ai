// @vitest-environment edge-runtime
import { convexTest } from 'convex-test'
import { describe, expect, it, vi } from 'vitest'
import { api, internal } from './_generated/api'
import schema from './schema'

type GlobMeta = {
  glob: (patterns: string[]) => Record<string, () => Promise<unknown>>
}

const modules = (import.meta as unknown as GlobMeta).glob(['./**/*.ts', '!./**/*.test.ts'])

const OWNER_IDENTITY = {
  tokenIdentifier: 'clerk|owner-1',
  subject: 'owner-1',
  email: 'owner@example.com',
  name: 'Owner User',
}

const COLLAB_IDENTITY = {
  tokenIdentifier: 'clerk|collab-2',
  subject: 'collab-2',
  email: 'Collab@Example.com',
  name: 'Collaborator User',
}

const STRANGER_IDENTITY = {
  tokenIdentifier: 'clerk|stranger-3',
  subject: 'stranger-3',
  email: 'stranger@example.com',
  name: 'Stranger User',
}

describe('Convex Backend Architecture', () => {
  it('enforces auth and CRUD lifecycle for projects', async () => {
    const t = convexTest(schema, modules)

    // Unauthenticated list returns null, unauthenticated create throws
    expect(await t.query(api.projects.list, {})).toBeNull()
    await expect(t.mutation(api.projects.create, { roomId: 'room-unauth' })).rejects.toThrow(
      /Unauthenticated/
    )

    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const projectId = await asOwner.mutation(api.projects.create, {
      roomId: 'room-alpha',
      description: 'Core architecture',
    })

    // Duplicate roomId is rejected to preserve unique room lookups
    await expect(asOwner.mutation(api.projects.create, { roomId: 'room-alpha' })).rejects.toThrow(
      /already exists/
    )

    const listed = await asOwner.query(api.projects.list, {})
    expect(listed).not.toBeNull()
    expect(listed!.owned).toHaveLength(1)
    expect(listed!.owned[0].name).toBe('Untitled Project')
    expect(listed!.owned[0].publicAccess).toBe('PRIVATE')
    expect(listed!.shared).toHaveLength(0)

    await asOwner.mutation(api.projects.rename, {
      projectId,
      name: '  Payments Architecture  ',
    })
    await asOwner.mutation(api.projects.updateStatus, {
      projectId,
      status: 'REVIEW',
    })
    await asOwner.mutation(api.projects.updateTags, {
      projectId,
      tags: ['payments', ' kafka ', 'payments', ''],
    })

    const loaded = await asOwner.query(api.projects.getById, { projectId })
    expect(loaded).not.toBeNull()
    expect(loaded!.name).toBe('Payments Architecture')
    expect(loaded!.status).toBe('REVIEW')
    expect(loaded!.tags).toEqual(['payments', 'kafka'])
    expect(loaded!.role).toBe('owner')
    expect(loaded!.isReadOnly).toBe(false)
  })

  it('normalizes collaborator emails and enforces owner vs editor vs stranger boundaries', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const asCollab = t.withIdentity(COLLAB_IDENTITY)
    const asStranger = t.withIdentity(STRANGER_IDENTITY)

    const projectId = await asOwner.mutation(api.projects.create, {
      name: 'Shared Workspace',
      roomId: 'room-shared',
    })

    // Validation checks
    await expect(
      asOwner.mutation(api.projects.addCollaborator, {
        projectId,
        email: 'not-an-email',
      })
    ).rejects.toThrow(/Invalid email/)

    await expect(
      asOwner.mutation(api.projects.addCollaborator, {
        projectId,
        email: 'OWNER@example.com',
      })
    ).rejects.toThrow(/Cannot invite the project owner/)

    // Invite collaborator with mixed case
    await asOwner.mutation(api.projects.addCollaborator, {
      projectId,
      email: '  collab@EXAMPLE.com ',
    })

    await expect(
      asOwner.mutation(api.projects.addCollaborator, {
        projectId,
        email: 'collab@example.com',
      })
    ).rejects.toThrow(/already invited/)

    // Collaborator sees project in shared list and has editor role
    const collabList = await asCollab.query(api.projects.list, {})
    expect(collabList!.shared).toHaveLength(1)
    expect(collabList!.shared[0]._id).toBe(projectId)

    const collabRoom = await asCollab.query(api.projects.getByRoomId, {
      roomId: 'room-shared',
    })
    expect(collabRoom?.role).toBe('editor')
    expect(collabRoom?.isReadOnly).toBe(false)

    // Collaborator can save canvas, but cannot rename/delete/invite
    await asCollab.mutation(api.projects.saveCanvas, {
      projectId,
      canvasJsonPath: 'data:application/json;charset=utf-8,%7B%7D',
      nodeCount: 2,
      edgeCount: 1,
    })

    await expect(
      asCollab.mutation(api.projects.rename, { projectId, name: 'Hijacked' })
    ).rejects.toThrow(/Only the project owner/)

    await expect(asCollab.mutation(api.projects.remove, { projectId })).rejects.toThrow(
      /Only the project owner/
    )

    // Stranger cannot read project, collaborators, or canvas URL
    expect(await asStranger.query(api.projects.getById, { projectId })).toBeNull()
    expect(await asStranger.query(api.projects.getCollaborators, { projectId })).toBeNull()
    expect(await asStranger.query(api.projects.getCanvasUrl, { projectId })).toBeNull()
    await expect(
      asStranger.mutation(api.projects.saveCanvas, {
        projectId,
        canvasJsonPath: 'https://evil.test/x.json',
      })
    ).rejects.toThrow(/Unauthorized/)
  })

  it('supports VIEW_ONLY public access for guests while blocking mutations', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const asStranger = t.withIdentity(STRANGER_IDENTITY)

    const projectId = await asOwner.mutation(api.projects.create, {
      name: 'Public Demo',
      roomId: 'room-public',
    })
    await asOwner.mutation(api.projects.saveCanvas, {
      projectId,
      canvasJsonPath: 'data:application/json;charset=utf-8,%7B%22nodes%22%3A%5B%5D%7D',
    })

    // Private initially
    expect(await t.query(api.projects.getByRoomId, { roomId: 'room-public' })).toBeNull()

    await asOwner.mutation(api.projects.setPublicAccess, {
      projectId,
      publicAccess: 'VIEW_ONLY',
    })

    const guestView = await t.query(api.projects.getByRoomId, { roomId: 'room-public' })
    expect(guestView?.role).toBe('viewer')
    expect(guestView?.isReadOnly).toBe(true)
    expect(await t.query(api.projects.getCanvasUrl, { projectId })).toContain(
      'data:application/json'
    )

    // Guest presence is a safe no-op, not an unhandled crash
    expect(await t.mutation(api.presence.setPresence, { projectId })).toBeNull()

    // Stranger with account still gets viewer read-only and cannot mutate
    const strangerView = await asStranger.query(api.projects.getByRoomId, {
      roomId: 'room-public',
    })
    expect(strangerView?.isReadOnly).toBe(true)
    await expect(
      asStranger.mutation(api.projects.saveCanvas, {
        projectId,
        canvasJsonPath: 'data:application/json,x',
      })
    ).rejects.toThrow(/Unauthorized/)
  })

  it('enforces authorization on AI actions, taskRuns, and specs, and runs offline pipelines', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const asCollab = t.withIdentity(COLLAB_IDENTITY)
    const asStranger = t.withIdentity(STRANGER_IDENTITY)

    const projectId = await asOwner.mutation(api.projects.create, {
      name: 'AI Pipeline Project',
      roomId: 'room-ai',
    })
    await asOwner.mutation(api.projects.addCollaborator, {
      projectId,
      email: 'collab@example.com',
    })

    // Unauthenticated & stranger AI calls are rejected before inserting taskRuns
    await expect(
      t.action(api.ai.generateDesign, { projectId, prompt: 'Build an API gateway' })
    ).rejects.toThrow(/Unauthenticated/)
    await expect(
      asStranger.action(api.ai.generateDesign, { projectId, prompt: 'Build an API gateway' })
    ).rejects.toThrow(/Unauthorized/)
    await expect(
      asOwner.action(api.ai.generateDesign, { projectId, prompt: '   ' })
    ).rejects.toThrow(/empty/)

    // Authorized design generation (offline fallback when Cloudflare env vars are unset)
    const design = await asOwner.action(api.ai.generateDesign, {
      projectId,
      prompt: 'Design an e-commerce microservices backend',
    })
    // generateDesign returns nodes/edges for canvas generations; they are only
    // absent for chat-only replies (B10 contract).
    expect(design.nodes!.length).toBeGreaterThan(3)
    expect(design.edges!.length).toBeGreaterThan(2)
    expect(design.edges![0].sourceHandle).toMatch(/-(source)$/)
    expect(design.edges![0].targetHandle).toMatch(/-(target)$/)

    // Task run visibility is enforced per project member
    expect(
      await asStranger.query(api.taskRuns.getTaskRun, { taskRunId: design.taskRunId })
    ).toBeNull()
    expect(await asStranger.query(api.taskRuns.getTaskRunsByProject, { projectId })).toBeNull()

    const ownerTaskRun = await asOwner.query(api.taskRuns.getTaskRun, {
      taskRunId: design.taskRunId,
    })
    expect(ownerTaskRun?.status).toBe('completed')

    const latestDesign = await asCollab.query(api.taskRuns.getLatestTaskRun, {
      projectId,
      type: 'design',
    })
    expect(latestDesign?._id).toBe(design.taskRunId)

    // Authorized spec generation
    const specResult = await asCollab.action(api.ai.generateSpec, {
      projectId,
      nodes: design.nodes!,
      edges: design.edges!,
      siteUrl: 'http://localhost:3000',
    })
    expect(specResult.markdown).toContain('Executive Overview')
    expect(specResult.filePath.startsWith('data:text/markdown;charset=utf-8,')).toBe(true)

    const specs = await asOwner.query(api.specs.listByProject, { projectId })
    expect(specs).toHaveLength(1)
    expect(await asStranger.query(api.specs.listByProject, { projectId })).toEqual([])

    // Only owner can delete spec
    await expect(
      asCollab.mutation(api.specs.remove, { specId: specResult.specId })
    ).rejects.toThrow(/Only the project owner/)
    await asOwner.mutation(api.specs.remove, { specId: specResult.specId })
    expect(await asOwner.query(api.specs.listByProject, { projectId })).toHaveLength(0)
  })

  it('cascade-deletes all dependent tables on remove and bulkDelete and prunes stale presence', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const asStranger = t.withIdentity(STRANGER_IDENTITY)

    const p1 = await asOwner.mutation(api.projects.create, { name: 'P1', roomId: 'room-1' })
    const p2 = await asOwner.mutation(api.projects.create, { name: 'P2', roomId: 'room-2' })

    await asOwner.mutation(api.projects.addCollaborator, {
      projectId: p1,
      email: 'collab@example.com',
    })
    await asOwner.mutation(api.projects.togglePin, { projectId: p1 })
    await asOwner.mutation(api.presence.setPresence, { projectId: p1 })
    await asOwner.action(api.ai.generateDesign, { projectId: p1, prompt: 'Serverless SaaS' })

    // Bulk delete reports per-project outcomes: strangers cannot delete projects they cannot manage
    const strangerResult = await asStranger.mutation(api.projects.bulkDelete, {
      projectIds: [p1],
    })
    expect(strangerResult).toEqual({ processed: 0, skipped: 1 })

    const bulkDeleteResult = await asOwner.mutation(api.projects.bulkDelete, {
      projectIds: [p1, p2],
    })
    expect(bulkDeleteResult).toEqual({ processed: 2, skipped: 0 })

    const counts = await t.run(async (ctx) => {
      return {
        projects: (await ctx.db.query('projects').collect()).length,
        collabs: (await ctx.db.query('projectCollaborators').collect()).length,
        favorites: (await ctx.db.query('favorites').collect()).length,
        presence: (await ctx.db.query('presence').collect()).length,
        taskRuns: (await ctx.db.query('taskRuns').collect()).length,
        specs: (await ctx.db.query('specs').collect()).length,
      }
    })
    expect(counts).toEqual({
      projects: 0,
      collabs: 0,
      favorites: 0,
      presence: 0,
      taskRuns: 0,
      specs: 0,
    })

    // Test stale presence pruning cron
    const p3 = await asOwner.mutation(api.projects.create, { name: 'P3', roomId: 'room-3' })
    await t.run(async (ctx) => {
      await ctx.db.insert('presence', {
        projectId: p3,
        userId: OWNER_IDENTITY.tokenIdentifier,
        lastActive: Date.now() - 10 * 60 * 1000,
      })
    })
    const pruned = await t.mutation(internal.crons.prunePresence, {})
    expect(pruned).toBe(1)
  })

  it('supports optional Clerk organizations alongside personal workspaces', async () => {
    const t = convexTest(schema, modules)

    const personalOwner = t.withIdentity(OWNER_IDENTITY)
    const orgAdmin = t.withIdentity({
      ...OWNER_IDENTITY,
      org_id: 'org_acme',
      org_role: 'org:admin',
    })
    const orgMember = t.withIdentity({
      ...COLLAB_IDENTITY,
      org_id: 'org_acme',
      org_role: 'org:member',
    })
    // Also support Clerk session token v2 compact `o` claim
    const orgMemberCompact = t.withIdentity({
      ...STRANGER_IDENTITY,
      o: { id: 'org_acme', rol: 'member' },
    })
    const otherOrgUser = t.withIdentity({
      ...STRANGER_IDENTITY,
      org_id: 'org_other',
      org_role: 'org:admin',
    })

    // 1. Personal project has no orgId and stays isolated from org list
    const personalId = await personalOwner.mutation(api.projects.create, {
      name: 'Personal Blueprint',
      roomId: 'room-personal-1',
    })

    // 2. Org member creates an organization project
    const orgProjectId = await orgMember.mutation(api.projects.create, {
      name: 'Acme Core Platform',
      roomId: 'room-acme-1',
    })

    // Personal workspace sees only personal projects; org workspace sees only org projects
    const personalList = await personalOwner.query(api.projects.list, {})
    expect(personalList?.activeOrgId).toBeNull()
    expect(personalList?.owned.map((p) => p._id)).toEqual([personalId])

    const acmeList = await orgAdmin.query(api.projects.list, {})
    expect(acmeList?.activeOrgId).toBe('org_acme')
    expect(acmeList?.owned.map((p) => p._id)).toEqual([orgProjectId])

    const otherList = await otherOrgUser.query(api.projects.list, {})
    expect(otherList?.activeOrgId).toBe('org_other')
    expect(otherList?.owned).toHaveLength(0)

    // 3. Another org member (compact v2 claims) gets editor access, not owner/admin
    const compactRoom = await orgMemberCompact.query(api.projects.getByRoomId, {
      roomId: 'room-acme-1',
    })
    expect(compactRoom?.role).toBe('editor')
    expect(compactRoom?.isReadOnly).toBe(false)
    expect(compactRoom?.canManage).toBe(false)

    // Non-creator org:member can save canvas and run AI, but cannot rename/delete org project
    await orgMemberCompact.mutation(api.projects.saveCanvas, {
      projectId: orgProjectId,
      canvasJsonPath: 'data:application/json;charset=utf-8,%7B%7D',
    })
    await expect(
      orgMemberCompact.mutation(api.projects.rename, { projectId: orgProjectId, name: 'Hijacked' })
    ).rejects.toThrow(/Only the project owner/)

    const orgSpec = await orgMemberCompact.action(api.ai.generateSpec, {
      projectId: orgProjectId,
      nodes: [{ id: 'n1', data: { label: 'Gateway', shape: 'diamond', color: 'blue' } }],
      edges: [],
      siteUrl: 'http://localhost:3000',
    })
    await expect(
      orgMemberCompact.mutation(api.specs.remove, { specId: orgSpec.specId })
    ).rejects.toThrow(/Only the project owner/)

    // 4. Org admin can manage (rename, delete specs, delete project) created by another member
    await orgAdmin.mutation(api.projects.rename, {
      projectId: orgProjectId,
      name: 'Acme Renamed Platform',
    })
    await orgAdmin.mutation(api.specs.remove, { specId: orgSpec.specId })
    expect(await orgAdmin.query(api.specs.listByProject, { projectId: orgProjectId })).toHaveLength(
      0
    )

    // 5. User outside org_acme cannot access org project
    expect(await otherOrgUser.query(api.projects.getById, { projectId: orgProjectId })).toBeNull()
    expect(await personalOwner.query(api.projects.getById, { projectId: orgProjectId })).toBeNull()

    await orgAdmin.mutation(api.projects.remove, { projectId: orgProjectId })
    expect(await orgAdmin.query(api.projects.getById, { projectId: orgProjectId })).toBeNull()
  })

  it('stores, queries, prunes, and instantiates database templates into new projects', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)

    const sampleTemplates = [
      {
        slug: 'rag-ai-agent-platform',
        name: 'RAG & Agentic AI Platform',
        category: 'AI & ML',
        description: 'Production RAG stack with guardrails and vector retrieval.',
        useCase: 'Conversational AI assistant over enterprise documents.',
        tags: ['ai', 'rag', 'vector-db'],
        complexity: 'advanced' as const,
        featured: true,
        order: 1,
        nodes: [
          {
            id: 'n1',
            type: 'canvasNode',
            position: { x: 0, y: 0 },
            data: { label: 'AI Gateway', shape: 'rectangle', color: 'blue' },
            style: { width: 180, height: 64 },
          },
          {
            id: 'n2',
            type: 'canvasNode',
            position: { x: 240, y: 0 },
            data: { label: 'Vector DB', shape: 'cylinder', color: 'green' },
            style: { width: 180, height: 70 },
          },
        ],
        edges: [
          {
            id: 'e1',
            source: 'n1',
            target: 'n2',
            sourceHandle: 'right-source',
            targetHandle: 'left-target',
            type: 'canvasEdge',
            markerEnd: { type: 'arrowclosed' },
            data: { label: 'Query' },
          },
        ],
      },
      {
        slug: 'serverless-web-app',
        name: 'Serverless Global Web App',
        category: 'Cloud Native',
        description: 'Global CDN, API Gateway, and serverless compute functions.',
        useCase: 'Zero-ops web application.',
        tags: ['serverless', 'cdn'],
        complexity: 'starter' as const,
        featured: false,
        order: 2,
        nodes: [
          {
            id: 'u1',
            type: 'canvasNode',
            position: { x: 0, y: 0 },
            data: { label: 'Edge CDN', shape: 'hexagon', color: 'teal' },
          },
        ],
        edges: [],
      },
    ]

    const syncResult = await t.mutation(internal.templates.upsertBatch, {
      templates: sampleTemplates,
      pruneMissing: true,
    })
    expect(syncResult).toEqual({ inserted: 2, updated: 0, deleted: 0, total: 2 })

    const all = await t.query(api.templates.list, {})
    expect(all.map((tpl) => tpl.slug)).toEqual(['rag-ai-agent-platform', 'serverless-web-app'])
    expect(all[0].id).toBe('rag-ai-agent-platform')

    const aiOnly = await t.query(api.templates.list, { category: 'AI & ML' })
    expect(aiOnly).toHaveLength(1)
    expect(aiOnly[0].slug).toBe('rag-ai-agent-platform')

    const single = await t.query(api.templates.getBySlug, { slug: 'rag-ai-agent-platform' })
    expect(single?.name).toBe('RAG & Agentic AI Platform')

    // Creating a project with templateSlug hydrates project metadata & snapshot
    const projectId = await asOwner.mutation(api.projects.create, {
      roomId: 'room-from-tpl',
      templateSlug: 'rag-ai-agent-platform',
    })
    const created = await asOwner.query(api.projects.getById, { projectId })
    expect(created?.name).toBe('RAG & Agentic AI Platform')
    expect(created?.templateSlug).toBe('rag-ai-agent-platform')
    expect(created?.nodeCount).toBe(2)
    expect(created?.edgeCount).toBe(1)
    expect(created?.tags).toEqual(['ai', 'rag', 'vector-db'])
    expect(created?.canvasSnapshot?.nodes).toHaveLength(2)

    // Unknown templateSlug is rejected cleanly
    await expect(
      asOwner.mutation(api.projects.create, {
        roomId: 'room-bad-tpl',
        templateSlug: 'does-not-exist',
      })
    ).rejects.toThrow(/not found/)

    // Upsert update + prune removes omitted templates
    const pruneResult = await t.mutation(internal.templates.upsertBatch, {
      templates: [sampleTemplates[0]],
      pruneMissing: true,
    })
    expect(pruneResult).toEqual({ inserted: 0, updated: 1, deleted: 1, total: 1 })
    expect(await t.query(api.templates.list, {})).toHaveLength(1)
  })

  it('counts unread notifications over the full history and markAllRead drains beyond one page', async () => {
    const t = convexTest(schema, modules)
    const asCollab = t.withIdentity(COLLAB_IDENTITY)

    // Seed 620 unread notifications: more than the 100-item panel page and
    // more than one 500-row markAllRead page, so both the accurate unread
    // count and the scheduled continuation are exercised
    await t.run(async (ctx) => {
      for (let i = 0; i < 620; i++) {
        await ctx.db.insert('notifications', {
          recipientEmail: 'collab@example.com',
          type: 'collaborator_invited',
          title: `Invite ${i}`,
          message: 'Message',
          createdAt: Date.now() + i,
        })
      }
    })

    const listed = await asCollab.query(api.notifications.listMine, {})
    expect(listed.notifications).toHaveLength(100)
    expect(listed.unreadCount).toBe(620)

    // markAllRead must drain all 620, continuing via scheduled pages
    vi.useFakeTimers()
    try {
      await asCollab.mutation(api.notifications.markAllRead, {})
      await t.finishAllScheduledFunctions(vi.runAllTimers)
    } finally {
      vi.useRealTimers()
    }

    const afterMark = await asCollab.query(api.notifications.listMine, {})
    expect(afterMark.unreadCount).toBe(0)
    expect(afterMark.notifications.every((n) => n.readAt !== undefined)).toBe(true)
  })

  it('cascade delete removes dependent rows beyond the old single-pass cap', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)

    const projectId = await asOwner.mutation(api.projects.create, { roomId: 'room-cascade' })

    // Seed 600 taskRuns: more than the old take(500) single pass could remove
    await t.run(async (ctx) => {
      for (let i = 0; i < 600; i++) {
        await ctx.db.insert('taskRuns', {
          projectId,
          type: 'design',
          status: 'completed',
          startedAt: Date.now(),
        })
      }
    })

    const result = await asOwner.mutation(api.projects.bulkDelete, { projectIds: [projectId] })
    expect(result).toEqual({ processed: 1, skipped: 0 })

    const remaining = await t.run(async (ctx) => ({
      projects: (await ctx.db.query('projects').collect()).length,
      taskRuns: (await ctx.db.query('taskRuns').collect()).length,
    }))
    expect(remaining).toEqual({ projects: 0, taskRuns: 0 })
  })

  it('projects.list reports hasMore instead of silently truncating the dashboard', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    await t.mutation(internal.usageQuotas.setAccountPlan, {
      scopeKey: `user:${OWNER_IDENTITY.tokenIdentifier}`,
      plan: 'pro',
    })

    for (let i = 0; i < 310; i++) {
      await asOwner.mutation(api.projects.create, { roomId: `room-cap-${i}` })
    }

    const listed = await asOwner.query(api.projects.list, {})
    if (!listed) throw new Error('projects.list returned null for an authenticated user')
    expect(listed.owned).toHaveLength(300)
    expect(listed.hasMore).toBe(true)
  })

  it('stores and lists active verified Cloudflare Workers AI models and preserves fallback on failed syncs', async () => {
    const t = convexTest(schema, modules)

    // Before first daily sync, listActiveModels serves curated fallback defaults
    const initial = await t.query(api.aiModels.listActiveModels, {})
    expect(initial.length).toBeGreaterThan(0)
    expect(
      initial.some((m) => m.modelId === '@cf/meta/llama-4-scout-17b-16e-instruct')
    ).toBe(true)

    // Upsert verified sync catalog with one active and one inactive endpoint
    await t.mutation(internal.aiModels.upsertCatalog, {
      syncedAt: 1000,
      models: [
        {
          modelId: '@cf/mistralai/mistral-small-3.1-24b-instruct',
          name: 'Mistral Small 3.1',
          tag: 'Smart',
          tier: 'smart',
          supportsTools: true,
          supportsThinking: false,
          isDefault: true,
          active: true,
          priority: 35,
          lastVerifiedAt: 1000,
        },
        {
          modelId: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
          name: 'Llama 3.3 70B',
          tag: 'Spec',
          tier: 'spec',
          supportsTools: true,
          supportsThinking: false,
          active: false,
          priority: 50,
          lastVerifiedAt: 1000,
          lastError: 'HTTP 429',
        },
      ],
    })

    const activeAfterSync = await t.query(api.aiModels.listActiveModels, {})
    expect(activeAfterSync).toHaveLength(1)
    expect(activeAfterSync[0].modelId).toBe('@cf/mistralai/mistral-small-3.1-24b-instruct')

    // Subsequent sync retiring mistral in favor of granite deactivates mistral
    await t.mutation(internal.aiModels.upsertCatalog, {
      syncedAt: 2000,
      models: [
        {
          modelId: '@cf/ibm-granite/granite-4.0-h-micro',
          name: 'Granite 4.0 Micro',
          tag: 'Fast',
          tier: 'fast',
          supportsTools: true,
          supportsThinking: false,
          active: true,
          priority: 10,
          lastVerifiedAt: 2000,
        },
      ],
    })

    const activeAfterRotation = await t.query(api.aiModels.listActiveModels, {})
    expect(activeAfterRotation.map((m) => m.modelId)).toEqual(['@cf/ibm-granite/granite-4.0-h-micro'])
  })

  it('supports Trash 7-day retention, restore, duplicate, and expired trash cron purge', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)

    const projectId = await asOwner.mutation(api.projects.create, {
      name: 'Lifecycle Board',
      roomId: 'room-lifecycle',
    })
    await asOwner.mutation(api.projects.updateStatus, { projectId, status: 'REVIEW' })
    await asOwner.mutation(api.projects.updateTags, { projectId, tags: ['core', 'infra'] })

    const copyId = await asOwner.mutation(api.projects.duplicate, {
      projectId,
      roomId: 'room-lifecycle-copy',
    })
    expect(copyId).not.toBe(projectId)

    await asOwner.mutation(api.projects.moveToTrash, { projectId })

    let listed = await asOwner.query(api.projects.list, {})
    expect(listed!.owned.map((p) => p._id)).toEqual([copyId])
    expect(listed!.trashed).toHaveLength(1)
    expect(listed!.trashed[0]._id).toBe(projectId)
    expect(listed!.trashed[0].trashExpiresAt).toBeGreaterThan(Date.now())

    // Restore brings it back with previous REVIEW status
    await asOwner.mutation(api.projects.restoreFromTrash, { projectId })
    listed = await asOwner.query(api.projects.list, {})
    expect(listed!.trashed).toHaveLength(0)
    expect(listed!.owned.find((p) => p._id === projectId)?.status).toBe('REVIEW')

    // Move back to trash and force expiration in DB so purgeExpiredTrash deletes it
    await asOwner.mutation(api.projects.moveToTrash, { projectId })
    await t.run(async (ctx) => {
      await ctx.db.patch(projectId, { trashExpiresAt: Date.now() - 1000 })
    })

    const purged = await t.mutation(internal.crons.purgeExpiredTrash, {})
    expect(purged).toBe(1)
    expect(await asOwner.query(api.projects.getById, { projectId })).toBeNull()
  })

  it('delivers collaborator and organization invite notifications even when JWT omits email', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const asCollabNoEmailJwt = t.withIdentity({
      tokenIdentifier: 'clerk|collab-2',
      subject: 'collab-2',
      name: 'Collab No Email Claim',
    })

    const projectId = await asOwner.mutation(api.projects.create, {
      name: 'Invite Inbox Check',
      roomId: 'room-invite-inbox',
    })

    await asOwner.mutation(api.projects.addCollaborator, {
      projectId,
      email: 'collab@example.com',
      recipientUserId: 'collab-2',
      inviterName: 'Owner User',
    })

    // Org invite notification from org:admin
    const asOrgAdmin = t.withIdentity({
      ...OWNER_IDENTITY,
      org_id: 'org_abc',
      org_role: 'org:admin',
    })
    await asOrgAdmin.mutation(api.notifications.notifyOrgInvite, {
      email: 'collab@example.com',
      orgId: 'org_abc',
      orgName: 'Core Team',
      recipientUserId: 'collab-2',
      inviterName: 'Owner User',
      role: 'org:member',
    })

    const inbox = await asCollabNoEmailJwt.query(api.notifications.listMine, {})
    expect(inbox.unreadCount).toBe(2)
    expect(inbox.notifications.map((n) => n.type)).toEqual([
      'organization_invited',
      'collaborator_invited',
    ])

    // Collaborator without email claim in JWT still sees shared project via userId
    const sharedList = await asCollabNoEmailJwt.query(api.projects.list, {})
    expect(sharedList!.shared.map((p) => p._id)).toEqual([projectId])

    await asCollabNoEmailJwt.mutation(api.notifications.markAllRead, {})
    const afterRead = await asCollabNoEmailJwt.query(api.notifications.listMine, {})
    expect(afterRead.unreadCount).toBe(0)
  })

  it('creates, lists, revokes, and accepts custom orgInvites with admin authorization', async () => {
    const t = convexTest(schema, modules)
    const asOrgAdmin = t.withIdentity({
      ...OWNER_IDENTITY,
      org_id: 'org_custom_1',
      org_role: 'org:admin',
    })
    const asOrgMember = t.withIdentity({
      ...COLLAB_IDENTITY,
      org_id: 'org_custom_1',
      org_role: 'org:member',
    })
    const asInvitee = t.withIdentity({
      tokenIdentifier: 'clerk|invitee-99',
      subject: 'invitee-99',
      name: 'Invitee User',
      email: 'invitee@example.com',
    })

    await expect(
      asOrgMember.mutation(api.orgInvites.createInvite, {
        orgId: 'org_custom_1',
        orgName: 'Custom Org',
        email: 'invitee@example.com',
        role: 'org:member',
        token: 'tok-1234567890abcdef',
      })
    ).rejects.toThrow()

    const created = await asOrgAdmin.mutation(api.orgInvites.createInvite, {
      orgId: 'org_custom_1',
      orgName: 'Custom Org',
      email: 'Invitee@Example.com',
      role: 'org:member',
      token: 'tok-1234567890abcdef',
      recipientUserId: 'invitee-99',
      invitedByName: 'Owner User',
    })

    const orgList = await asOrgAdmin.query(api.orgInvites.listForOrg, { orgId: 'org_custom_1' })
    expect(orgList).toHaveLength(1)
    expect(orgList[0].email).toBe('invitee@example.com')

    const minePending = await asInvitee.query(api.orgInvites.listMinePending, {})
    expect(minePending).toHaveLength(1)
    expect(minePending[0].orgName).toBe('Custom Org')

    const byToken = await t.query(api.orgInvites.getByToken, { token: created.token })
    expect(byToken?.status).toBe('pending')

    await asInvitee.mutation(api.orgInvites.markAccepted, { inviteId: created.inviteId })
    const afterAccept = await asOrgAdmin.query(api.orgInvites.listForOrg, {
      orgId: 'org_custom_1',
    })
    expect(afterAccept).toHaveLength(0)

    const second = await asOrgAdmin.mutation(api.orgInvites.createInvite, {
      orgId: 'org_custom_1',
      orgName: 'Custom Org',
      email: 'second@example.com',
      role: 'org:admin',
      token: 'tok-abcdef1234567890',
    })
    await asOrgAdmin.mutation(api.orgInvites.revokeInvite, { inviteId: second.inviteId })
    const revokedToken = await t.query(api.orgInvites.getByToken, { token: second.token })
    expect(revokedToken?.status).toBe('revoked')
  })

  it('listSummary omits canvasSnapshot while preserving presence, pin, and ownership metadata', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)

    expect(await t.query(api.projects.listSummary, {})).toBeNull()

    const projectId = await asOwner.mutation(api.projects.create, {
      name: 'Snapshot Heavy Project',
      roomId: 'room-summary-test',
    })
    await asOwner.mutation(api.projects.saveCanvas, {
      projectId,
      canvasJsonPath: 'https://blob.example.com/canvas.json',
      nodeCount: 1,
      edgeCount: 0,
      snapshot: {
        nodes: [{ id: 'n1', label: 'API', x: 0, y: 0, shape: 'rectangle', color: 'default' }],
        edges: [],
      },
    })
    await asOwner.mutation(api.projects.togglePin, { projectId })
    await asOwner.mutation(api.presence.setPresence, { projectId })

    const fullList = await asOwner.query(api.projects.list, {})
    expect(fullList?.owned[0].canvasSnapshot?.nodes).toHaveLength(1)
    expect(fullList?.owned[0].isPinned).toBe(true)
    expect(fullList?.owned[0].activeUsers).toBe(1)

    const summary = await asOwner.query(api.projects.listSummary, {})
    expect(summary?.owned).toHaveLength(1)
    expect('canvasSnapshot' in summary!.owned[0]).toBe(false)
    expect(summary?.owned[0].isPinned).toBe(true)
    expect(summary?.owned[0].activeUsers).toBe(1)
    expect(summary?.owned[0].canManage).toBe(true)
  })

  it('enforces strict Starter plan limits, cooldown, global free Neuron circuit breaker, and refunds', async () => {
    const t = convexTest(schema, modules)
    const asOwner = t.withIdentity(OWNER_IDENTITY)
    const scopeKey = `user:${OWNER_IDENTITY.tokenIdentifier}`

    // Default plan is Starter
    const initialQuota = await asOwner.query(api.usageQuotas.getMyQuota, {})
    expect(initialQuota?.plan).toBe('starter')
    expect(initialQuota?.limits.maxProjects).toBe(3)
    expect(initialQuota?.limits.maxDesignRunsPerDay).toBe(3)
    expect(initialQuota?.limits.maxSpecRunsPerDay).toBe(1)
    expect(initialQuota?.limits.allowedTiers).toEqual(['fast'])

    // Max 3 active projects on Starter
    const p1 = await asOwner.mutation(api.projects.create, { roomId: 'room-lim-1' })
    await asOwner.mutation(api.projects.create, { roomId: 'room-lim-2' })
    await asOwner.mutation(api.projects.create, { roomId: 'room-lim-3' })
    await expect(asOwner.mutation(api.projects.create, { roomId: 'room-lim-4' })).rejects.toThrow(
      /Project limit reached/
    )

    // Trashing one frees an active slot (7-day retention on Starter)
    await asOwner.mutation(api.projects.moveToTrash, { projectId: p1 })
    const trashedDoc = await t.run(async (ctx) => ctx.db.get(p1))
    expect(trashedDoc!.trashExpiresAt! - trashedDoc!.trashedAt!).toBe(7 * 24 * 60 * 60 * 1000)
    await asOwner.mutation(api.projects.create, { roomId: 'room-lim-4' })

    // Prompt length and canvas node count guards on Starter
    const longPrompt = await t.mutation(internal.usageQuotas.reserveAiRun, {
      scopeKey,
      kind: 'design',
      promptLength: 1001,
      canvasNodeCount: 5,
    })
    expect(longPrompt.ok).toBe(false)
    if (!longPrompt.ok) expect(longPrompt.reason).toBe('prompt_too_long')

    const largeGraph = await t.mutation(internal.usageQuotas.reserveAiRun, {
      scopeKey,
      kind: 'design',
      promptLength: 100,
      canvasNodeCount: 26,
    })
    expect(largeGraph.ok).toBe(false)
    if (!largeGraph.ok) expect(largeGraph.reason).toBe('canvas_too_large')

    // Reserve first design run succeeds, immediate second hits 30s cooldown
    const first = await t.mutation(internal.usageQuotas.reserveAiRun, {
      scopeKey,
      kind: 'design',
      promptLength: 50,
      canvasNodeCount: 5,
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return

    const cooldownHit = await t.mutation(internal.usageQuotas.reserveAiRun, {
      scopeKey,
      kind: 'design',
      promptLength: 50,
      canvasNodeCount: 5,
    })
    expect(cooldownHit.ok).toBe(false)
    if (!cooldownHit.ok) expect(cooldownHit.reason).toBe('cooldown')

    // Failed run refunds reserved slot and Neurons
    await t.mutation(internal.usageQuotas.finalizeAiRun, {
      scopeKey,
      dayKey: first.dayKey,
      kind: 'design',
      reservedNeurons: first.reservedNeurons,
      actualTokens: 0,
      actualNeurons: 0,
      bypassGlobalFreeBudget: false,
      succeeded: false,
    })
    const afterRefund = await asOwner.query(api.usageQuotas.getMyQuota, { dayKey: first.dayKey })
    expect(afterRefund?.usage.designRuns).toBe(0)

    // Exhaust global free-tier Neuron circuit breaker (8,500) -> blocks Starter, allows Pro
    await t.run(async (ctx) => {
      const existingGlobal = await ctx.db
        .query('usageQuotas')
        .withIndex('by_scopeKey_and_dayKey', (q) =>
          q.eq('scopeKey', 'global:free').eq('dayKey', first.dayKey)
        )
        .unique()
      if (existingGlobal) {
        await ctx.db.patch(existingGlobal._id, { neuronsEstimated: 8_450 })
      } else {
        await ctx.db.insert('usageQuotas', {
          scopeKey: 'global:free',
          dayKey: first.dayKey,
          designRuns: 50,
          specRuns: 10,
          tokensUsed: 500_000,
          neuronsEstimated: 8_450,
          lastRequestAt: 0,
        })
      }
    })
    // Wait out cooldown in DB for clean assertion
    await t.run(async (ctx) => {
      const row = await ctx.db
        .query('usageQuotas')
        .withIndex('by_scopeKey_and_dayKey', (q) =>
          q.eq('scopeKey', scopeKey).eq('dayKey', first.dayKey)
        )
        .unique()
      if (row) await ctx.db.patch(row._id, { lastRequestAt: 0 })
    })

    const blockedGlobal = await t.mutation(internal.usageQuotas.reserveAiRun, {
      scopeKey,
      kind: 'design',
      promptLength: 50,
      canvasNodeCount: 5,
    })
    expect(blockedGlobal.ok).toBe(false)
    if (!blockedGlobal.ok) expect(blockedGlobal.reason).toBe('global_free_budget_exhausted')

    // Upgrading to Pro bypasses the free global circuit breaker and allows smart/spec tiers
    await t.mutation(internal.usageQuotas.setAccountPlan, { scopeKey, plan: 'pro' })
    const proRun = await t.mutation(internal.usageQuotas.reserveAiRun, {
      scopeKey,
      kind: 'design',
      promptLength: 50,
      canvasNodeCount: 5,
    })
    expect(proRun.ok).toBe(true)
    if (proRun.ok) {
      expect(proRun.allowedTiers).toEqual(['fast', 'smart', 'spec'])
      expect(proRun.maxToolRounds).toBe(3)
    }
  })
})
