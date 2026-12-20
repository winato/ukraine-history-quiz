import type { H3Event } from 'h3'

/**
 * `#auth` is a Nuxt virtual module that only exists inside a Nuxt build, so Vitest resolves it
 * here instead. Specs replace it with `vi.mock('#auth', ...)`; reaching this body means a spec forgot to.
 */
export const getServerSession = async (_event: H3Event): Promise<never> => {
  throw new Error('getServerSession is not mocked in this spec')
}
