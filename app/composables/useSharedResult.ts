import { computed, type ComputedRef, type Ref } from 'vue'
import { getSharedResult } from '~/api/generated/endpoints'
import type { SharedResult } from '~/api/generated/model'
import { isApiError } from '~/utils/api-error'

export type SharedResultState = 'loading' | 'notFound' | 'error' | 'ready'

export interface UseSharedResult {
  readonly sharedResult: Ref<SharedResult | null | undefined>
  readonly state: ComputedRef<SharedResultState>
}

/**
 * A result shared by its public token. `useAsyncData`, not vue-query: link previews need the score in the server's
 * HTML, and our vue-query setup doesn't pass server data on to the browser. Await it before using the state.
 */
export const useSharedResult = async (shareToken: string): Promise<UseSharedResult> => {
  // Before the `await`: the Nuxt context is gone after it
  const requestEvent = useRequestEvent()
  const { data: sharedResult, error } = await useAsyncData(`shared-result:${shareToken}`, () => getSharedResult(shareToken))

  const state = computed((): SharedResultState => {
    if (sharedResult.value) return 'ready'
    if (!error.value) return 'loading'
    return isApiError(error.value, 'SHARED_RESULT_NOT_FOUND') ? 'notFound' : 'error'
  })

  // `requestEvent` exists only on the server. The page renders its own error states; without this the server would send them with a 200
  if (requestEvent && error.value) setResponseStatus(requestEvent, state.value === 'notFound' ? 404 : 500)

  return { sharedResult, state }
}
