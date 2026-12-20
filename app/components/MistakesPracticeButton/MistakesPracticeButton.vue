<template>
  <div class="mistakes-practice">
    <NuxtLink v-if="hasMistakes" :to="MISTAKES_ATTEMPT_PATH" class="mistakes-practice__button">
      {{ label }}
    </NuxtLink>
    <button
      v-else
      type="button"
      class="mistakes-practice__button"
      disabled
      :aria-describedby="hint ? hintId : undefined"
    >
      {{ label }}
    </button>
    <p v-if="hint" :id="hintId" class="mistakes-practice__hint">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'

interface MistakesPracticeButtonProps {
  readonly mistakeCount?: number
  readonly hasLoadFailed: boolean
}

const props = defineProps<MistakesPracticeButtonProps>()

const MISTAKES_ATTEMPT_PATH = '/quiz/take?mode=mistakes'
const BASE_LABEL = 'Робота над помилками'

const hintId = useId()

const hasMistakes = computed((): boolean => (props.mistakeCount ?? 0) > 0)

// No count while loading: a "(0)" there would read as "nothing to practice" for a moment
const label = computed((): string =>
  props.mistakeCount === undefined ? BASE_LABEL : `${BASE_LABEL} (${props.mistakeCount})`,
)

const hint = computed((): string | null => {
  if (props.hasLoadFailed) return 'Не вдалося завантажити помилки'
  if (props.mistakeCount === 0) return "Тут з'являться питання, на які ви відповіли неправильно"
  return null
})
</script>

<style lang="scss" scoped>
.mistakes-practice {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;

  &__button {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    text-decoration: none;
    color: $color-primary;
    background: $color-surface;
    border: 1.5px solid $color-primary-border;
    border-radius: $radius-md;
    cursor: pointer;
    transition: background 0.15s, transform 0.15s;

    &:hover:not(:disabled) {
      background: $color-primary-subtle;
      transform: translateY(-1px);
    }

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  }

  &__hint {
    max-width: 16rem;
    margin: 0;
    font-size: 0.75rem;
    text-align: right;
    color: $color-text-secondary;
  }
}
</style>
