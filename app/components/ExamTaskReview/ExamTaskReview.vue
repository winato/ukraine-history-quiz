<template>
  <article :class="['exam-task-review', `exam-task-review--${scoreLevel}`]" :aria-labelledby="headingId">
    <header class="exam-task-review__header">
      <h3 :id="headingId" class="exam-task-review__title">Завдання {{ props.review.number }}</h3>
      <span class="exam-task-review__points">{{ props.review.points }} / {{ formatPoints(props.review.maxPoints) }}</span>
    </header>

    <ExamTaskStem :blocks="props.review.stem" />

    <ul v-if="optionViews" class="exam-task-review__options">
      <li
        v-for="option in optionViews"
        :key="option.marker"
        :class="[
          'exam-task-review__option',
          { 'exam-task-review__option--correct': option.isCorrect, 'exam-task-review__option--wrong': option.isPicked && !option.isCorrect },
        ]"
      >
        <span class="exam-task-review__marker">{{ option.marker }}</span>
        <span class="exam-task-review__choice">
          <ExamImage v-if="option.choice.image" :image="option.choice.image" is-compact />
          <span v-if="option.choice.text">{{ option.choice.text }}</span>
        </span>
        <span v-if="option.isPicked" class="exam-task-review__tag">ваша відповідь</span>
        <span v-if="option.isCorrect" class="exam-task-review__tag exam-task-review__tag--correct">правильна</span>
      </li>
    </ul>

    <template v-if="slotsView">
      <ol class="exam-task-review__options" :aria-label="slotsView.listLabel">
        <li v-for="entry in slotsView.entries" :key="entry.marker" class="exam-task-review__option">
          <span class="exam-task-review__marker">{{ entry.marker }}</span>
          <span class="exam-task-review__choice">
            <ExamImage v-if="entry.choice.image" :image="entry.choice.image" is-compact />
            <span v-if="entry.choice.text">{{ entry.choice.text }}</span>
          </span>
        </li>
      </ol>
      <dl class="exam-task-review__pairs">
        <dt>Ваша відповідь</dt>
        <dd>{{ slotsView.picked }}</dd>
        <dt>Правильна відповідь</dt>
        <dd>{{ slotsView.correct }}</dd>
      </dl>
    </template>
  </article>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { ExamTaskReview } from '~/api/generated/model'
import { formatPoints, formatSlotLetters, toOptionLetter } from '~/utils/exam'
import type { ExamReviewScoreLevel, ReviewOptionView, ReviewSlotsView } from './ExamTaskReview.types'

interface ExamTaskReviewProps {
  readonly review: ExamTaskReview
}

const props = defineProps<ExamTaskReviewProps>()

const headingId = useId()

const scoreLevel = computed((): ExamReviewScoreLevel => {
  if (props.review.points === 0) return 'none'
  return props.review.points >= props.review.maxPoints ? 'full' : 'partial'
})

const optionViews = computed((): Array<ReviewOptionView> | null => {
  const { review } = props
  if (review.type === 'single') {
    return review.options.map((choice, optionIndex) => ({
      marker: toOptionLetter(optionIndex),
      choice,
      isPicked: review.selectedOptionIndex === optionIndex,
      isCorrect: review.correctOptionIndex === optionIndex,
    }))
  }
  if (review.type === 'multiple') {
    return review.options.map((optionText, optionIndex) => ({
      marker: String(optionIndex + 1),
      choice: { text: optionText },
      isPicked: review.markedOptionIndexes.includes(optionIndex),
      isCorrect: review.correctOptionIndexes.includes(optionIndex),
    }))
  }
  return null
})

const slotsView = computed((): ReviewSlotsView | null => {
  const { review } = props
  if (review.type === 'matching') {
    return {
      listLabel: 'Варіанти',
      entries: [
        ...review.items.map((item, itemIndex) => ({ marker: String(itemIndex + 1), choice: { text: item } })),
        ...review.options.map((option, optionIndex) => ({ marker: toOptionLetter(optionIndex), choice: { text: option } })),
      ],
      picked: formatSlotLetters(review.selectedOptionIndexes),
      correct: formatSlotLetters(review.correctOptionIndexes),
    }
  }
  if (review.type === 'ordering') {
    return {
      listLabel: 'Події',
      entries: review.events.map((choice, eventIndex) => ({ marker: toOptionLetter(eventIndex), choice })),
      picked: formatSlotLetters(review.selectedEventIndexes),
      correct: formatSlotLetters(review.correctEventIndexes),
    }
  }
  return null
})
</script>

<style lang="scss" scoped>
.exam-task-review {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.5rem;
  background: $color-surface;
  border-left: 4px solid $color-border;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;

  &--full {
    border-left-color: $color-success;
  }

  &--partial {
    border-left-color: $color-warning;
  }

  &--none {
    border-left-color: $color-error;
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
  }

  &__title {
    margin: 0;
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: $color-text-secondary;
  }

  &__points {
    padding: 0.2rem 0.7rem;
    font-size: 0.8rem;
    font-weight: 700;
    border-radius: $radius-full;
  }

  &--full &__points {
    color: $color-success-text;
    background: $color-success-bg;
  }

  &--partial &__points {
    color: $color-warning-text;
    background: $color-warning-bg;
  }

  &--none &__points {
    color: $color-error-text;
    background: $color-error-bg;
  }

  &__options {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__option {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.6rem;
    padding: 0.5rem 0.75rem;
    font-size: 0.875rem;
    line-height: 1.5;
    color: $color-text-body;
    border: 1.5px solid transparent;
    border-radius: $radius-sm;

    &--correct {
      background: $color-success-bg;
      border-color: $color-success-border;
    }

    &--wrong {
      background: $color-error-bg;
      border-color: $color-error-border;
    }
  }

  &__marker {
    flex-shrink: 0;
    width: 1.25rem;
    font-weight: 700;
  }

  &__choice {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.35rem;
    min-width: 0;
  }

  &__tag {
    font-size: 0.75rem;
    font-weight: 500;
    color: $color-text-secondary;

    &--correct {
      color: $color-success-text;
    }
  }

  &__pairs {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.35rem 1rem;
    margin: 0;
    font-size: 0.875rem;

    dt {
      font-weight: 500;
      color: $color-text-secondary;
    }

    dd {
      margin: 0;
      font-weight: 500;
      color: $color-text-primary;
    }
  }
}
</style>
