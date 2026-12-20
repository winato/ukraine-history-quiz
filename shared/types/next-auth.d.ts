import type { DefaultSession } from 'next-auth'

// The JWT and session callbacks in `server/api/auth/[...].ts` copy the user id into the token and the session
declare module 'next-auth' {
  interface Session {
    user: NonNullable<DefaultSession['user']> & { id: string }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string
  }
}

export {}
