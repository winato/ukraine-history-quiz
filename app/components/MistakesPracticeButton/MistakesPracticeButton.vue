<template>
  <div class="mistakes-practice">
    <AppButton
      variant="secondary"
      :to="MISTAKES_ATTEMPT_PATH"
      :is-disabled="!hasMistakes"
      :aria-describedby="hint ? hintId : undefined"
    >
      {{ label }}
    </AppButton>
    <p v-if="hint" :id="hintId" class="mistakes-practice__hint">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { MistakesPracticeButtonProps } from './MistakesPracticeButton.types'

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

  &__hint {
    max-width: 16rem;
    margin: 0;
    font-size: 0.75rem;
    text-align: right;
    color: $color-text-secondary;
  }
}
</style>
