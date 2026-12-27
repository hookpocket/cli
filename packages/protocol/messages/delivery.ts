import { transport } from '../limits/transport.ts'
import { z } from 'zod'
export const frame = 196608
const id = z.string().uuid(),
  base = { version: z.literal(1), deliveryId: id, requestId: id }

const bytes = (maxBytes: number) =>
  z
    .string()
    .base64()
    .refine((encoded) => atob(encoded).length <= maxBytes)
export const job = z
  .object({
    ...base,
    type: z.literal('deliver'),
    inboxId: id,
    method: z.string().regex(/^[A-Z]{1,24}$/),
    pathSuffix: z.string().max(16384),
    queryString: z.string().max(16384),
    headers: z.array(z.tuple([z.string(), z.string()])),
    bodyBase64: bytes(transport.maxCaptureBytes),
  })
  .strict()
export type Job = z.infer<typeof job>
export const reply = z.union([
  z.object({ ...base, type: z.literal('delivery_received') }).strict(),
  z
    .object({
      ...base,
      type: z.literal('delivery_result'),
      duration: z.number().int().min(0).max(600000),
      status: z.number().int().min(100).max(599),
      response: bytes(transport.maxResponseBytes),
      truncated: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...base,
      type: z.literal('delivery_result'),
      duration: z.number().int().min(0).max(600000),
      error: z.enum(['busy', 'timeout', 'unsafe path', 'local error']),
    })
    .strict(),
])
