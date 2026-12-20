import { onBeforeUnmount, ref, watch } from 'vue'
import type { Ref, ShallowRef } from 'vue'

/**
 * Whether the element is in (or within `rootMargin` of) the viewport. Client-only: stays `false`
 * during SSR and where IntersectionObserver is missing.
 */
export const useElementVisibility = (
  targetElement: Readonly<ShallowRef<HTMLElement | null>>,
  rootMargin: string,
): Readonly<Ref<boolean>> => {
  const isVisible = ref(false)
  const observer =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries: Array<IntersectionObserverEntry>): void => {
            isVisible.value = entries.some((entry) => entry.isIntersecting)
          },
          { rootMargin },
        )

  watch(
    targetElement,
    (currentElement, previousElement): void => {
      if (previousElement) observer?.unobserve(previousElement)
      if (currentElement) observer?.observe(currentElement)
      if (!currentElement) isVisible.value = false
    },
    { immediate: true, flush: 'post' },
  )

  onBeforeUnmount(() => observer?.disconnect())

  return isVisible
}
