import bcrypt from 'bcryptjs'
import { registerPayloadSchema, type RegisteredUser } from '#shared/contract/auth'
import { connectToDatabase } from '~~/server/utils/db'
import { isDuplicateKeyError } from '~~/server/utils/db-errors'
import { parseRequestBody } from '~~/server/utils/contract'
import { claimGuestSession } from '~~/server/utils/attempt-owner'
import { User, type UserDocument } from '~~/server/models/User'

const BCRYPT_COST = 12

// `message`, not `statusMessage`: the registration form shows it to the user
const emailTaken = (): Error => createError({ statusCode: 409, message: 'Email already registered' })

const createUser = async (email: string, passwordHash: string): Promise<UserDocument> => {
  try {
    return await User.create({ email, passwordHash })
  } catch (error) {
    if (isDuplicateKeyError(error)) throw emailTaken()
    throw error
  }
}

export default defineEventHandler(async (event): Promise<RegisteredUser> => {
  const { email, password } = await parseRequestBody(event, registerPayloadSchema)

  await connectToDatabase()

  // Checked before hashing so a taken email answers fast; the unique index still settles a race below
  if (await User.exists({ email })) throw emailTaken()

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST)

  const newUser = await createUser(email, passwordHash)
  // A guest who registers keeps the quiz taken as a guest
  await claimGuestSession(event, newUser._id)
  return { id: newUser._id.toString(), email: newUser.email }
})
