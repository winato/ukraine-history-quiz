<template>
  <nav class="quiz-track" aria-label="Навігація по питаннях">
    <button
      v-for="segment in segments"
      :key="segment.questionId"
      type="button"
      :class="[
        'quiz-track__segment',
        segment.isAnswered ? 'quiz-track__segment--answered' : 'quiz-track__segment--unanswered',
        { 'quiz-track__segment--active': segment.isActive },
      ]"
      :aria-label="segment.ariaLabel"
      :aria-current="segment.isActive ? 'step' : undefined"
      :disabled="props.isDisabled"
      @click="emit('select', segment.questionIndex)"
    />
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { QuizTrackSegment } from './QuizTrack.types'

interface QuizTrackProps {
  readonly questionIds: ReadonlyArray<string>
  readonly answeredQuestionIds: ReadonlySet<string>
  readonly currentIndex: number
  readonly isDisabled?: boolean
}

const props = defineProps<QuizTrackProps>()
const emit = defineEmits<{
  select: [questionIndex: number]
}>()

const segments = computed((): Array<QuizTrackSegment> =>
  props.questionIds.map((questionId, questionIndex) => {
    const isAnswered = props.answeredQuestionIds.has(questionId)
    const answerStatus = isAnswered ? 'відповідь надано' : 'без відповіді'
    return {
      questionId,
      questionIndex,
      isAnswered,
      isActive: questionIndex === props.currentIndex,
      ariaLabel: `Питання ${questionIndex + 1}, ${answerStatus}`,
    }
  }),
)
</script>

<style lang="scss" scoped>
.quiz-track {
  display: flex;
  gap: 0.25rem;
  margin-bottom: 1rem;

  &__segment {
    // The button is taller than the bar to enlarge the hit area; the visible bar is ::before
    flex: 1;
    padding: 0.5rem 0;
    background: none;
    border: none;
    border-radius: 999px;
    cursor: pointer;

    &::before {
      display: block;
      height: 0.35rem;
      background: #e5e7eb;
      border-radius: 999px;
      transition: background 0.2s, box-shadow 0.2s;
      content: '';
    }

    &--answered::before {
      background: #1d4ed8;
    }

    &--active::before {
      box-shadow: 0 0 0 2px #fff, 0 0 0 4px #93c5fd;
    }

    &:hover:not(:disabled)::before {
      background: #93c5fd;
    }

    &--answered:hover:not(:disabled)::before {
      background: #1e40af;
    }

    &:disabled {
      cursor: not-allowed;
    }

    &:focus-visible {
      outline: 2px solid #1d4ed8;
      outline-offset: 2px;
    }
  }
}
</style>
