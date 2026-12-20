<template>
  <article class="exam-task-card" :aria-labelledby="headingId">
    <header class="exam-task-card__header">
      <h2 :id="headingId" class="exam-task-card__title">Завдання {{ props.task.number }}</h2>
      <span class="exam-task-card__points">{{ maxPointsLabel }}</span>
    </header>

    <ExamTaskStem :blocks="props.task.stem" />

    <div class="exam-task-card__answer">
      <ExamTaskSingle
        v-if="taskView?.type === 'single'"
        :task-number="taskView.task.number"
        :options="taskView.task.options"
        :selected-option-index="taskView.answer.optionIndex"
        :is-disabled="props.isDisabled"
        @select="emitAnswer({ ...taskView.answer, optionIndex: $event })"
      />

      <template v-else-if="taskView?.type === 'matching'">
        <div class="exam-task-card__lists">
          <ol class="exam-task-card__list" aria-label="Пункти">
            <li v-for="(item, itemIndex) in taskView.task.items" :key="itemIndex" class="exam-task-card__list-item">
              <span class="exam-task-card__marker">{{ itemIndex + 1 }}</span>
              <span>{{ item }}</span>
            </li>
          </ol>
          <ol class="exam-task-card__list" aria-label="Варіанти">
            <li v-for="(option, optionIndex) in taskView.task.options" :key="optionIndex" class="exam-task-card__list-item">
              <span class="exam-task-card__marker">{{ toOptionLetter(optionIndex) }}</span>
              <span>{{ option }}</span>
            </li>
          </ol>
        </div>
        <ExamAnswerGrid
          :grid-id="`exam-task-${taskView.task.number}`"
          caption="Бланк відповідей: до кожної цифри — буква"
          :row-labels="slotLabels"
          :column-labels="letterLabels(taskView.task.options.length)"
          :selected-columns="taskView.answer.optionIndexes"
          :is-disabled="props.isDisabled"
          @change="emitAnswer({ ...taskView.answer, optionIndexes: $event })"
        />
      </template>

      <template v-else-if="taskView?.type === 'ordering'">
        <ol class="exam-task-card__list" aria-label="Події">
          <li v-for="(event, eventIndex) in taskView.task.events" :key="eventIndex" class="exam-task-card__list-item">
            <span class="exam-task-card__marker">{{ toOptionLetter(eventIndex) }}</span>
            <span class="exam-task-card__choice">
              <ExamImage v-if="event.image" :image="event.image" is-compact />
              <span v-if="event.text">{{ event.text }}</span>
            </span>
          </li>
        </ol>
        <ExamAnswerGrid
          :grid-id="`exam-task-${taskView.task.number}`"
          caption="Бланк відповідей: місце в послідовності — подія"
          :row-labels="slotLabels"
          :column-labels="letterLabels(taskView.task.events.length)"
          :selected-columns="taskView.answer.eventIndexes"
          :is-disabled="props.isDisabled"
          @change="emitAnswer({ ...taskView.answer, eventIndexes: $event })"
        />
      </template>

      <ExamTaskMultiple
        v-else-if="taskView?.type === 'multiple'"
        :options="taskView.task.options"
        :marked-option-indexes="taskView.answer.markedOptionIndexes"
        :is-disabled="props.isDisabled"
        @change="emitAnswer({ ...taskView.answer, markedOptionIndexes: $event })"
      />
    </div>

    <button
      v-if="hasAnswer"
      type="button"
      class="exam-task-card__clear"
      :disabled="props.isDisabled"
      @click="emitAnswer(createEmptyExamAnswer(props.task))"
    >
      Очистити відповідь
    </button>

    <slot />
  </article>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { ExamAnswer, ExamTask } from '~/api/generated/model'
import {
  EXAM_SLOT_COUNT,
  createEmptyExamAnswer,
  formatPoints,
  getExamAnswerState,
  toOptionLetter,
} from '~/utils/exam'
import type { ExamTaskView } from './ExamTaskCard.types'

interface ExamTaskCardProps {
  readonly task: ExamTask
  readonly answer: ExamAnswer
  readonly isDisabled: boolean
}

const props = defineProps<ExamTaskCardProps>()
const emit = defineEmits<{
  answer: [answer: ExamAnswer]
}>()

const headingId = useId()
const slotLabels: ReadonlyArray<string> = Array.from({ length: EXAM_SLOT_COUNT }, (_unused, slotIndex) => String(slotIndex + 1))

const letterLabels = (letterCount: number): Array<string> =>
  Array.from({ length: letterCount }, (_unused, letterIndex) => toOptionLetter(letterIndex))

const maxPointsLabel = computed((): string => formatPoints(props.task.maxPoints))
const hasAnswer = computed((): boolean => getExamAnswerState(props.answer) !== 'empty')

const taskView = computed((): ExamTaskView | null => {
  const { task, answer } = props
  if (task.type === 'single' && answer.type === 'single') return { type: 'single', task, answer }
  if (task.type === 'matching' && answer.type === 'matching') return { type: 'matching', task, answer }
  if (task.type === 'ordering' && answer.type === 'ordering') return { type: 'ordering', task, answer }
  if (task.type === 'multiple' && answer.type === 'multiple') return { type: 'multiple', task, answer }
  return null
})

const emitAnswer = (answer: ExamAnswer): void => {
  if (!props.isDisabled) emit('answer', answer)
}
</script>

<style lang="scss" scoped>
.exam-task-card {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 2rem;
  background: $color-surface;
  border-radius: $radius-xl;
  box-shadow: $shadow-card;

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
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-text-muted;
  }

  &__answer {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  &__lists {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
    gap: 1rem;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__list-item {
    display: flex;
    align-items: flex-start;
    gap: 0.6rem;
    font-size: 0.9rem;
    line-height: 1.5;
    color: $color-text-body;
  }

  &__marker {
    flex-shrink: 0;
    width: 1.25rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__choice {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  &__clear {
    align-self: flex-start;
    padding: 0.35rem 0.75rem;
    font-family: $font-primary;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-text-secondary;
    background: transparent;
    border: 1.5px solid $color-border;
    border-radius: $radius-sm;
    cursor: pointer;

    &:hover:not(:disabled) {
      border-color: $color-border-dark;
    }

    &:disabled {
      cursor: not-allowed;
    }
  }
}
</style>
