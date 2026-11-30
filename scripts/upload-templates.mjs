import fs from 'node:fs'
import path from 'node:path'

const ROOT_DIR = process.cwd()
const TEMPLATES_DIR = path.join(ROOT_DIR, 'templates')

const VALID_SHAPES = new Set([
  'rectangle',
  'diamond',
  'circle',
  'pill',
  'cylinder',
  'hexagon',
  'text',
  'freehand',
])

const VALID_COLORS = new Set([
  'default',
  'blue',
  'purple',
  'orange',
  'red',
  'pink',
  'green',
  'teal',
])

const VALID_COMPLEXITIES = new Set(['starter', 'intermediate', 'advanced'])

const VALID_SOURCE_HANDLES = new Set(['top-source', 'right-source', 'bottom-source', 'left-source'])

const VALID_TARGET_HANDLES = new Set(['top-target', 'right-target', 'bottom-target', 'left-target'])

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return
  const content = fs.readFileSync(filePath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx <= 0) continue
    const key = line.slice(0, eqIdx).trim()
    let value = line.slice(eqIdx + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!process.env[key]) {
      process.env[key] = value
    }
  }
}

function validateAndNormalizeTemplate(raw, fileName) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`${fileName}: must contain a JSON object`)
  }

  const slug = typeof raw.slug === 'string' ? raw.slug.trim() : ''
  const name = typeof raw.name === 'string' ? raw.name.trim() : ''
  const category = typeof raw.category === 'string' ? raw.category.trim() : ''
  const description = typeof raw.description === 'string' ? raw.description.trim() : ''
  const useCase = typeof raw.useCase === 'string' ? raw.useCase.trim() : description
  const complexity = typeof raw.complexity === 'string' ? raw.complexity.trim() : 'intermediate'

  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    throw new Error(`${fileName}: invalid slug "${slug}"`)
  }
  if (!name) throw new Error(`${fileName}: missing name`)
  if (!category) throw new Error(`${fileName}: missing category`)
  if (!description) throw new Error(`${fileName}: missing description`)
  if (!VALID_COMPLEXITIES.has(complexity)) {
    throw new Error(`${fileName}: invalid complexity "${complexity}"`)
  }

  const tags = Array.isArray(raw.tags)
    ? Array.from(
        new Set(
          raw.tags
            .filter((t) => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim().toLowerCase())
        )
      )
    : []

  if (tags.length === 0) {
    throw new Error(`${fileName}: must include at least one tag`)
  }

  if (!Array.isArray(raw.nodes) || raw.nodes.length === 0) {
    throw new Error(`${fileName}: must include at least one node`)
  }
  if (!Array.isArray(raw.edges) || raw.edges.length === 0) {
    throw new Error(`${fileName}: must include at least one edge`)
  }

  const nodeIds = new Set()
  const boxes = []

  const nodes = raw.nodes.map((node, index) => {
    const id = typeof node.id === 'string' ? node.id.trim() : ''
    if (!id) throw new Error(`${fileName}: node[${index}] missing id`)
    if (nodeIds.has(id)) throw new Error(`${fileName}: duplicate node id "${id}"`)
    nodeIds.add(id)

    const x = node.position?.x
    const y = node.position?.y
    if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      throw new Error(`${fileName}: node "${id}" invalid position`)
    }

    const label = typeof node.data?.label === 'string' ? node.data.label.trim() : ''
    const shape = typeof node.data?.shape === 'string' ? node.data.shape : ''
    const color = typeof node.data?.color === 'string' ? node.data.color : ''

    if (!label) throw new Error(`${fileName}: node "${id}" missing label`)
    if (!VALID_SHAPES.has(shape))
      throw new Error(`${fileName}: node "${id}" invalid shape "${shape}"`)
    if (!VALID_COLORS.has(color))
      throw new Error(`${fileName}: node "${id}" invalid color "${color}"`)

    const width = typeof node.style?.width === 'number' ? node.style.width : 160
    const height = typeof node.style?.height === 'number' ? node.style.height : 64
    boxes.push({ id, x1: x, y1: y, x2: x + width, y2: y + height })

    return {
      id,
      type: typeof node.type === 'string' && node.type.trim() ? node.type : 'canvasNode',
      position: { x, y },
      data: {
        label,
        shape,
        color,
      },
      ...(node.style?.width && node.style?.height
        ? { style: { width: node.style.width, height: node.style.height } }
        : {}),
    }
  })

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]
      const b = boxes[j]
      if (a.x1 < b.x2 + 12 && a.x2 + 12 > b.x1 && a.y1 < b.y2 + 12 && a.y2 + 12 > b.y1) {
        throw new Error(`${fileName}: node "${a.id}" overlaps "${b.id}"`)
      }
    }
  }

  const edgeIds = new Set()
  const edges = raw.edges.map((edge, index) => {
    const id = typeof edge.id === 'string' ? edge.id.trim() : ''
    if (!id) throw new Error(`${fileName}: edge[${index}] missing id`)
    if (edgeIds.has(id)) throw new Error(`${fileName}: duplicate edge id "${id}"`)
    edgeIds.add(id)

    if (!nodeIds.has(edge.source)) {
      throw new Error(`${fileName}: edge "${id}" unknown source "${edge.source}"`)
    }
    if (!nodeIds.has(edge.target)) {
      throw new Error(`${fileName}: edge "${id}" unknown target "${edge.target}"`)
    }

    const sourceHandle = edge.sourceHandle || 'bottom-source'
    const targetHandle = edge.targetHandle || 'top-target'
    if (!VALID_SOURCE_HANDLES.has(sourceHandle)) {
      throw new Error(`${fileName}: edge "${id}" invalid sourceHandle "${sourceHandle}"`)
    }
    if (!VALID_TARGET_HANDLES.has(targetHandle)) {
      throw new Error(`${fileName}: edge "${id}" invalid targetHandle "${targetHandle}"`)
    }

    return {
      id,
      source: edge.source,
      target: edge.target,
      sourceHandle,
      targetHandle,
      type: edge.type || 'canvasEdge',
      markerEnd: { type: edge.markerEnd?.type || 'arrowclosed' },
      data: {
        label: typeof edge.data?.label === 'string' ? edge.data.label : '',
      },
    }
  })

  return {
    slug,
    name,
    category,
    description,
    useCase,
    tags,
    complexity,
    featured: Boolean(raw.featured),
    order: typeof raw.order === 'number' ? raw.order : 999,
    nodes,
    edges,
  }
}

async function main() {
  loadEnvFile(path.join(ROOT_DIR, '.env.local'))

  const convexSiteUrl =
    process.env.NEXT_PUBLIC_CONVEX_SITE_URL ||
    (process.env.NEXT_PUBLIC_CONVEX_URL
      ? process.env.NEXT_PUBLIC_CONVEX_URL.replace('.convex.cloud', '.convex.site')
      : '')

  const internalSecret = process.env.CONVEX_INTERNAL_SECRET

  if (!convexSiteUrl) {
    throw new Error('NEXT_PUBLIC_CONVEX_SITE_URL (or NEXT_PUBLIC_CONVEX_URL) is required')
  }
  if (!internalSecret) {
    throw new Error('CONVEX_INTERNAL_SECRET is required to sync templates')
  }
  if (!fs.existsSync(TEMPLATES_DIR)) {
    throw new Error(`Templates directory not found at ${TEMPLATES_DIR}`)
  }

  const files = fs
    .readdirSync(TEMPLATES_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()

  if (files.length === 0) {
    throw new Error('No .json template files found in templates/')
  }

  const seenSlugs = new Set()
  const templates = []

  for (const fileName of files) {
    const filePath = path.join(TEMPLATES_DIR, fileName)
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const validated = validateAndNormalizeTemplate(raw, fileName)

    if (seenSlugs.has(validated.slug)) {
      throw new Error(`Duplicate template slug "${validated.slug}" in ${fileName}`)
    }
    seenSlugs.add(validated.slug)
    templates.push(validated)
  }

  templates.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))

  const endpoint = `${convexSiteUrl.replace(/\/$/, '')}/api/templates/sync`
  console.log(`Uploading ${templates.length} templates to ${endpoint}...`)

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-secret': internalSecret,
    },
    body: JSON.stringify({
      templates,
      pruneMissing: true,
    }),
  })

  const bodyText = await response.text()
  if (!response.ok) {
    throw new Error(`Upload failed (${response.status}): ${bodyText}`)
  }

  const result = JSON.parse(bodyText)
  console.log(
    `Uploaded ${result.total} templates cleanly (inserted: ${result.inserted}, updated: ${result.updated}, deleted: ${result.deleted}).`
  )
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
