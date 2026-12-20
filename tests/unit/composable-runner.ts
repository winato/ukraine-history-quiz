import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createApp, effectScope } from 'vue'

export interface ComposableRunner {
  readonly queryClient: QueryClient
  readonly runComposable: <ComposableResult>(useComposable: () => ComposableResult) => ComposableResult
}

/**
 * vue-query composables need `inject` (app context) and an effect scope, both provided here around one
 * shared QueryClient, so several composables can observe the same cache.
 */
export const createComposableRunner = (): ComposableRunner => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const app = createApp({}).use(VueQueryPlugin, { queryClient })
  const scope = effectScope()

  const runComposable = <ComposableResult>(useComposable: () => ComposableResult): ComposableResult => {
    const composableResult = scope.run(() => app.runWithContext(useComposable))
    if (composableResult === undefined) throw new Error('Composable did not run')
    return composableResult
  }

  return { queryClient, runComposable }
}

export const waitForQuery = async (queryResult: { readonly suspense: () => Promise<unknown> }): Promise<void> => {
  await queryResult.suspense()
}
