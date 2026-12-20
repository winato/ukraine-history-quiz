import bcrypt from 'bcryptjs'
import { registerPayloadSchema, type RegisteredUser } from '#shared/contract/auth'
import { connectToDatabase } from '~~/server/utils/db'
import { parseRequestBody } from '~~/server/utils/contract'
import { User } from '~~/server/models/User'

export default defineEventHandler(async (event): Promise<RegisteredUser> => {
  const { email, password } = await parseRequestBody(event, registerPayloadSchema)

  await connectToDatabase()

  const existingUser = await User.findOne({ email })

  if (existingUser) {
    throw createError({ statusCode: 409, message: 'Email already registered' })
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const newUser = await User.create({ email, passwordHash })

  return { id: newUser._id.toString(), email: newUser.email }
})
