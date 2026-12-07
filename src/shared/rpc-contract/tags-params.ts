import { z } from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

export const TagsParams = lazyZodSchema(() =>
  z.object({
    target: z.string().min(1).max(256),
    delta: z
      .object({
        operation: z.enum(['add', 'remove']),
        tags: z.array(z.string().min(1).max(256)).min(1).max(20)
      })
      .optional(),
    expectedVersion: z.number().int().positive().optional()
  })
)

export const TagSearchParams = lazyZodSchema(() => z.object({ query: z.string().max(2048) }))
