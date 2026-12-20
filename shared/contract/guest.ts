import { z } from 'zod'
import { isoDateTimeSchema } from './common'

export const guestSessionSchema = z
  .object({
    expiresAt: isoDateTimeSchema.meta({ description: 'When the guest cookie expires' }),
  })
  .meta({ id: 'GuestSession' })

export type GuestSession = z.infer<typeof guestSessionSchema>
