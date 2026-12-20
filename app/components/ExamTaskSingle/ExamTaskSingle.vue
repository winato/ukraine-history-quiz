<template>
  <fieldset :class="['exam-task-single', { 'exam-task-single--images': hasImageOptions }]" :disabled="props.isDisabled">
    <legend class="exam-task-single__legend">Оберіть одну відповідь</legend>
    <label
      v-for="option in options"
      :key="option.optionIndex"
      :class="['exam-task-single__option', { 'exam-task-single__option--selected': option.isSelected }]"
    >
      <input
        class="exam-task-single__input"
        type="radio"
        :name="groupName"
        :value="option.optionIndex"
        :checked="option.isSelected"
        @change="emit('select', option.optionIndex)"
      >
      <span class="exam-task-single__letter" aria-hidden="true">{{ option.letter }}</span>
      <span class="exam-task-single__content">
        <span class="exam-task-single__sr-letter">Варіант {{ option.letter }}</span>
        <ExamImage v-if="option.image" :image="option.image" is-compact />
        <span v-if="option.text" class="exam-task-single__text">{{ option.text }}</span>
      </span>
    </label>
  </fieldset>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ExamChoice, ExamImage } from '~/api/generated/model'
import { toOptionLetter } from '~/utils/exam'

interface ExamTaskSingleProps {
  readonly taskNumber: number
  readonly options: ReadonlyArray<ExamChoice>
  readonly selectedOptionIndex: number | null
  readonly isDisabled: boolean
}

interface SingleOptionView {
  readonly optionIndex: number
  readonly letter: string
  readonly text?: string
  readonly image?: ExamImage
  readonly isSelected: boolean
}

const props = defineProps<ExamTaskSingleProps>()
const emit = defineEmits<{
  select: [optionIndex: number]
}>()

const groupName = computed((): string => `exam-task-${props.taskNumber}`)
const hasImageOptions = computed((): boolean => props.options.some((option) => option.image !== undefined))

const options = computed((): Array<SingleOptionView> =>
  props.options.map((option, optionIndex) => ({
    ...option,
    optionIndex,
    letter: toOptionLetter(optionIndex),
    isSelected: props.selectedOptionIndex === optionIndex,
  })),
)
</script>

<style lang="scss" scoped>
.exam-task-single {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin: 0;
  padding: 0;
  border: none;

  &--images {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  }

  &__legend {
    margin-bottom: 0.6rem;
    padding: 0;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__option {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    font-size: 0.9rem;
    color: $color-text-body;
    background: $color-surface-hover;
    border: 1.5px solid $color-border;
    border-radius: 0.75rem;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;

    &:hover {
      background: $color-primary-subtle;
      border-color: $color-primary-focus;
    }

    &:has(:focus-visible) {
      outline: 2px solid $color-primary;
      outline-offset: 2px;
    }

    &--selected {
      font-weight: 500;
      color: $color-primary-dark;
      background: $color-primary-subtle;
      border-color: $color-primary;

      .exam-task-single__letter {
        color: $color-surface;
        background: $color-primary;
      }
    }
  }

  &:disabled &__option {
    cursor: not-allowed;
  }

  &__input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  &__letter {
    display: flex;
    flex-shrink: 0;
    justify-content: center;
    align-items: center;
    width: 1.6rem;
    height: 1.6rem;
    font-size: 0.75rem;
    font-weight: 700;
    color: $color-text-body;
    background: $color-border;
    border-radius: 50%;
  }

  &__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.4rem;
    min-width: 0;
  }

  &__sr-letter {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  &__text {
    line-height: 1.5;
  }
}
</style>
