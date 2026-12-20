import { NuxtAuthHandler } from '#auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { connectToDatabase } from '~~/server/utils/db'
import { User } from '~~/server/models/User'

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

export default NuxtAuthHandler({
  secret: useRuntimeConfig().nextauthSecret,

  providers: [
    // @ts-expect-error — next-auth CJS/ESM interop issue in Nuxt context
    CredentialsProvider.default({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (rawCredentials: unknown) => {
        const parsed = credentialsSchema.safeParse(rawCredentials)

        if (!parsed.success) {
          throw new Error('Invalid credentials format')
        }

        const { email, password } = parsed.data

        await connectToDatabase()

        const user = await User.findOne({ email }).select(['email', 'passwordHash']).lean()

        if (!user) {
          throw new Error('No account found with this email')
        }

        const isPasswordValid = await bcrypt.compare(password, user.passwordHash)

        if (!isPasswordValid) {
          throw new Error('Incorrect password')
        }

        return {
          id: user._id.toString(),
          email: user.email,
        }
      },
    }),
  ],

  session: {
    strategy: 'jwt',
  },

  callbacks: {
    redirect: ({ url, baseUrl }) => {
      // sidebase serializes undefined callbackUrl as the string "undefined" via URLSearchParams
      try {
        if (url.startsWith('/')) return `${baseUrl}${url}`
        if (new URL(url).origin === baseUrl) return url
      } catch {
        // url was not a valid absolute URL (e.g. the string "undefined")
      }
      return baseUrl
    },
    jwt: async ({ token, user }) => {
      if (user) {
        return { ...token, id: user.id }
      }
      return token
    },
    session: async ({ session, token }) => {
      return {
        ...session,
        user: {
          ...session.user,
          id: token.id as string,
        },
      }
    },
  },

  pages: {
    signIn: '/login',
  },
})
