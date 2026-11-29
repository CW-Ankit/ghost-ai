import { v } from 'convex/values'

export const templateComplexityValidator = v.union(
  v.literal('starter'),
  v.literal('intermediate'),
  v.literal('advanced')
)

export const templateNodeValidator = v.object({
  id: v.string(),
  type: v.string(),
  position: v.object({
    x: v.number(),
    y: v.number(),
  }),
  data: v.object({
    label: v.string(),
    shape: v.string(),
    color: v.string(),
    fontSize: v.optional(v.string()),
    textAlign: v.optional(v.string()),
    borderStyle: v.optional(v.string()),
    opacity: v.optional(v.number()),
    strokeColor: v.optional(v.string()),
  }),
  style: v.optional(
    v.object({
      width: v.optional(v.number()),
      height: v.optional(v.number()),
    })
  ),
})

export const templateEdgeValidator = v.object({
  id: v.string(),
  source: v.string(),
  target: v.string(),
  sourceHandle: v.optional(v.string()),
  targetHandle: v.optional(v.string()),
  type: v.optional(v.string()),
  markerEnd: v.optional(
    v.object({
      type: v.string(),
    })
  ),
  data: v.optional(
    v.object({
      label: v.optional(v.string()),
      lineStyle: v.optional(v.string()),
      lineType: v.optional(v.string()),
      arrowType: v.optional(v.string()),
      strokeColor: v.optional(v.string()),
    })
  ),
})

export const templatePayloadValidator = v.object({
  slug: v.string(),
  name: v.string(),
  category: v.string(),
  description: v.string(),
  useCase: v.string(),
  tags: v.array(v.string()),
  complexity: templateComplexityValidator,
  featured: v.optional(v.boolean()),
  order: v.optional(v.number()),
  nodes: v.array(templateNodeValidator),
  edges: v.array(templateEdgeValidator),
})
