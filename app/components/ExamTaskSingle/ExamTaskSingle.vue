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
      <OptionLetter :letter="option.letter" :state="option.isSelected ? 'selected' : 'neutral'" aria-hidden="true" />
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
import { toOptionLetter } from '~/utils/exam'
import type { ExamTaskSingleEmits, ExamTaskSingleProps, SingleOptionView } from './ExamTaskSingle.types'

const props = defineProps<ExamTaskSingleProps>()
const emit = defineEmits<ExamTaskSingleEmits>()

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

    @include option-tile;

    &:has(:focus-visible) {
      @include focus-ring;
    }

    &--selected {
      @include option-tile-selected;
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

  &__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.4rem;
    min-width: 0;
  }

  &__sr-letter {
    @include visually-hidden;
  }

  &__text {
    line-height: 1.5;
  }
}
</style>
