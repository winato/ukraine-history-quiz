import bcrypt from 'bcryptjs'
import { registerPayloadSchema, type RegisteredUser } from '#shared/contract/auth'
import { connectToDatabase } from '~~/server/utils/db'
import { isDuplicateKeyError } from '~~/server/utils/db-errors'
import { parseRequestBody } from '~~/server/utils/contract'
import { apiError } from '~~/server/utils/api-errors'
import { claimGuestSession } from '~~/server/utils/attempt-owner'
import { User, type UserDocument } from '~~/server/models/User'

const BCRYPT_COST = 12

const createUser = async (email: string, passwordHash: string): Promise<UserDocument> => {
  try {
    return await User.create({ email, passwordHash })
  } catch (error) {
    if (isDuplicateKeyError(error)) throw apiError('EMAIL_TAKEN')
    throw error
  }
}

export default defineEventHandler(async (event): Promise<RegisteredUser> => {
  const { email, password } = await parseRequestBody(event, registerPayloadSchema)

  await connectToDatabase()

  // Checked before hashing so a taken email answers fast; the unique index still settles a race below
  if (await User.exists({ email })) throw apiError('EMAIL_TAKEN')

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST)

  const newUser = await createUser(email, passwordHash)
  // A guest who registers keeps the quiz taken as a guest
  await claimGuestSession(event, newUser._id)
  return { id: newUser._id.toString(), email: newUser.email }
})
