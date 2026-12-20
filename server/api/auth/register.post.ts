import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { connectToDatabase } from '~~/server/utils/db'
import { User } from '~~/server/models/User'

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = registerSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({ statusCode: 400, message: parsed.error.issues[0]?.message ?? 'Invalid request body' })
  }

  const { email, password } = parsed.data

  await connectToDatabase()

  const existingUser = await User.findOne({ email })

  if (existingUser) {
    throw createError({ statusCode: 409, message: 'Email already registered' })
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const newUser = await User.create({ email, passwordHash })

  return { id: newUser._id.toString(), email: newUser.email }
})
