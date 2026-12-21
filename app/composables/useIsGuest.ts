import { computed } from 'vue'
import type { ComputedRef } from 'vue'

/** Whether nobody is signed in. A session that is still loading doesn't count as a guest. */
export const useIsGuest = (): ComputedRef<boolean> => {
  const { status } = useAuth()
  return computed((): boolean => status.value === 'unauthenticated')
}
