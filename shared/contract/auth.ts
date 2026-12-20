import { z } from 'zod'
import { objectIdSchema } from './common'

export const registerPayloadSchema = z
  .object({
    email: z.email(),
    password: z.string().min(8),
  })
  .meta({ id: 'RegisterPayload' })

export const registeredUserSchema = z
  .object({
    id: objectIdSchema,
    email: z.email(),
  })
  .meta({ id: 'RegisteredUser' })

export type RegisterPayload = z.infer<typeof registerPayloadSchema>
export type RegisteredUser = z.infer<typeof registeredUserSchema>
