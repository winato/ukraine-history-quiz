<template>
  <fieldset class="exam-task-multiple" :disabled="props.isDisabled">
    <legend class="exam-task-multiple__legend">
      Оберіть три відповіді · позначено {{ props.markedOptionIndexes.length }} з {{ EXAM_MULTIPLE_MARK_COUNT }}
    </legend>
    <label
      v-for="option in options"
      :key="option.optionIndex"
      :class="[
        'exam-task-multiple__option',
        { 'exam-task-multiple__option--marked': option.isMarked, 'exam-task-multiple__option--locked': option.isLocked },
      ]"
    >
      <input
        class="exam-task-multiple__input"
        type="checkbox"
        :checked="option.isMarked"
        :disabled="option.isLocked"
        @change="toggleOption(option.optionIndex)"
      >
      <span class="exam-task-multiple__number">{{ option.optionIndex + 1 }}</span>
      <span class="exam-task-multiple__text">{{ option.text }}</span>
    </label>
  </fieldset>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { EXAM_MULTIPLE_MARK_COUNT } from '~/utils/exam'

interface ExamTaskMultipleProps {
  readonly options: ReadonlyArray<string>
  readonly markedOptionIndexes: ReadonlyArray<number>
  readonly isDisabled: boolean
}

interface MultipleOptionView {
  readonly optionIndex: number
  readonly text: string
  readonly isMarked: boolean
  /** Three are already marked: the rest can't be, like on the answer sheet. */
  readonly isLocked: boolean
}

const props = defineProps<ExamTaskMultipleProps>()
const emit = defineEmits<{
  change: [markedOptionIndexes: Array<number>]
}>()

const hasMarkedAll = computed((): boolean => props.markedOptionIndexes.length >= EXAM_MULTIPLE_MARK_COUNT)

const options = computed((): Array<MultipleOptionView> =>
  props.options.map((optionText, optionIndex) => {
    const isMarked = props.markedOptionIndexes.includes(optionIndex)
    return { optionIndex, text: optionText, isMarked, isLocked: hasMarkedAll.value && !isMarked }
  }),
)

const toggleOption = (optionIndex: number): void => {
  const isMarked = props.markedOptionIndexes.includes(optionIndex)
  const markedOptionIndexes = isMarked
    ? props.markedOptionIndexes.filter((markedIndex) => markedIndex !== optionIndex)
    : [...props.markedOptionIndexes, optionIndex]
  emit('change', markedOptionIndexes.toSorted((first, second) => first - second))
}
</script>

<style lang="scss" scoped>
.exam-task-multiple {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  border: none;

  &__legend {
    margin-bottom: 0.6rem;
    padding: 0;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__option {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.65rem 1rem;
    font-size: 0.9rem;
    color: $color-text-body;
    background: $color-surface-hover;
    border: 1.5px solid $color-border;
    border-radius: 0.75rem;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;

    &:hover:not(&--locked) {
      background: $color-primary-subtle;
      border-color: $color-primary-focus;
    }

    &--marked {
      font-weight: 500;
      color: $color-primary-dark;
      background: $color-primary-subtle;
      border-color: $color-primary;
    }

    &--locked {
      color: $color-text-muted;
      cursor: not-allowed;
    }
  }

  &__input {
    flex-shrink: 0;
    width: 1.1rem;
    height: 1.1rem;
    margin: 0;
    accent-color: $color-primary;
  }

  &__number {
    flex-shrink: 0;
    width: 1rem;
    font-weight: 700;
  }

  &__text {
    line-height: 1.5;
  }
}
</style>
