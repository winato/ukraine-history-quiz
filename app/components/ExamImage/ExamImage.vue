<template>
  <button
    type="button"
    :class="['exam-image', { 'exam-image--compact': props.isCompact }]"
    :aria-label="`Збільшити: ${props.image.alt}`"
    @click="isZoomed = true"
  >
    <img class="exam-image__img" :src="imageUrl" :alt="props.image.alt" loading="lazy">
  </button>

  <Teleport to="body">
    <div
      v-if="isZoomed"
      ref="overlayRef"
      class="exam-image__overlay"
      role="dialog"
      aria-modal="true"
      :aria-label="props.image.alt"
      tabindex="-1"
      @click="isZoomed = false"
      @keydown.esc="isZoomed = false"
    >
      <img class="exam-image__zoomed" :src="imageUrl" :alt="props.image.alt">
      <button type="button" class="exam-image__close" @click="isZoomed = false">Закрити</button>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { toExamImageUrl } from '~/utils/exam'

interface ExamImageProps {
  readonly image: { readonly src: string; readonly alt: string }
  readonly isCompact?: boolean
}

const props = defineProps<ExamImageProps>()

const isZoomed = ref(false)
const overlayRef = ref<HTMLElement | null>(null)

const imageUrl = computed((): string => toExamImageUrl(useRuntimeConfig().app.baseURL, props.image.src))

// Focus moves into the overlay so Esc reaches it and screen readers stay with the enlarged image
watch(isZoomed, async (isOpen: boolean): Promise<void> => {
  if (!isOpen) return
  await nextTick()
  overlayRef.value?.focus()
})
</script>

<style lang="scss" scoped>
.exam-image {
  display: block;
  max-width: 100%;
  padding: 0;
  background: $color-surface;
  border: 1.5px solid $color-border;
  border-radius: $radius-md;
  overflow: hidden;
  cursor: zoom-in;
  transition: border-color 0.15s;

  &:hover,
  &:focus-visible {
    border-color: $color-primary-focus;
  }

  &:focus-visible {
    outline: 2px solid $color-primary;
    outline-offset: 2px;
  }

  &__img {
    display: block;
    max-width: 100%;
    max-height: 22rem;
    margin: 0 auto;
    object-fit: contain;
  }

  &--compact &__img {
    max-height: 9rem;
  }

  &__overlay {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 1rem;
    padding: 1.5rem;
    background: rgba(17, 24, 39, 0.8);
    outline: none;
    cursor: zoom-out;
  }

  &__zoomed {
    max-width: 100%;
    max-height: calc(100vh - 6rem);
    background: $color-surface;
    border-radius: $radius-md;
    object-fit: contain;
  }

  &__close {
    padding: 0.5rem 1.2rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    color: $color-text-primary;
    background: $color-surface;
    border: none;
    border-radius: $radius-sm;
    cursor: pointer;
  }
}
</style>
