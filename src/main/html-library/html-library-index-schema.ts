import { z } from 'zod'
import type { Index } from './html-library-index'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'

const hash = lazyZodSchema(() => z.string().regex(/^[a-f0-9]{64}$/))
const source = lazyZodSchema(() =>
  z.looseObject({
    host: z.string(),
    path: z.string(),
    kind: z.enum(['visual', 'attachment', 'session', 'manual', 'directory']),
    workspaceId: z.string().optional(),
    sessionId: z.string().optional(),
    sessionName: z.string().optional(),
    messageId: z.string().optional(),
    delivery: z.boolean().optional(),
    botId: z.string().optional(),
    observedAt: z.number()
  })
)
const revision = lazyZodSchema(() =>
  z.object({
    hash,
    category: z.enum(['html', 'image', 'document', 'other']).default('html'),
    filename: z.string().optional(),
    normalizedHash: hash,
    size: z.number().int().nonnegative(),
    title: z.string(),
    summary: z.string(),
    suggestedTitle: z.string().optional(),
    suggestedSummary: z.string().optional(),
    suggestedTags: z.array(z.string()).optional(),
    sources: z.array(source).min(1),
    createdAt: z.number()
  })
)
const entry = lazyZodSchema(() =>
  z.looseObject({
    id: z.string(),
    revisions: z.array(revision).min(1),
    title: z.string().optional(),
    summary: z.string().optional(),
    tags: z.array(z.string()).default([]),
    tagsEdited: z.boolean().optional(),
    group: z.string(),
    pinned: z.boolean(),
    favorite: z.boolean(),
    hidden: z.boolean(),
    updatedAt: z.number()
  })
)
export const organizationSchema = lazyZodSchema(() =>
  z.object({
    title: z.string(),
    summary: z.string(),
    tags: z.array(z.string())
  })
)

export const htmlLibraryIndexSchema = lazyZodSchema(() =>
  z.object({
    entries: z.array(entry),
    ignored: z.array(z.string()),
    directories: z.array(z.string()),
    cursors: z.record(
      z.string(),
      z.object({ epoch: z.string(), sequence: z.number().int().nonnegative() })
    ),
    artifactCursors: z
      .record(z.string(), z.object({ epoch: z.string(), sequence: z.number().int().nonnegative() }))
      .optional(),
    organized: z.record(z.string(), organizationSchema).optional(),
    autoOrganize: z.boolean().optional()
  })
) satisfies z.ZodType<Index>
