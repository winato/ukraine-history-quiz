<template>
  <nav class="exam-nav" aria-label="Навігація по завданнях">
    <div v-for="section in sectionViews" :key="section.firstTaskNumber" class="exam-nav__section">
      <p class="exam-nav__section-title">{{ section.title }}</p>
      <div class="exam-nav__tasks">
        <button
          v-for="taskButton in section.taskButtons"
          :key="taskButton.taskNumber"
          type="button"
          :class="[
            'exam-nav__task',
            `exam-nav__task--${taskButton.state}`,
            { 'exam-nav__task--current': taskButton.isCurrent },
          ]"
          :aria-label="taskButton.ariaLabel"
          :aria-current="taskButton.isCurrent ? 'step' : undefined"
          :disabled="props.isDisabled"
          @click="emit('select', taskButton.taskNumber)"
        >
          {{ taskButton.taskNumber }}
        </button>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { EXAM_SECTION_TITLES, type ExamAnswerState, type ExamSection } from '~/utils/exam'

interface ExamNavProps {
  readonly sections: ReadonlyArray<ExamSection>
  readonly answerStates: Readonly<Record<number, ExamAnswerState>>
  readonly currentTaskNumber: number
  readonly isDisabled: boolean
}

interface TaskButtonView {
  readonly taskNumber: number
  readonly state: ExamAnswerState
  readonly isCurrent: boolean
  readonly ariaLabel: string
}

interface SectionView {
  readonly firstTaskNumber: number
  readonly title: string
  readonly taskButtons: ReadonlyArray<TaskButtonView>
}

const props = defineProps<ExamNavProps>()
const emit = defineEmits<{
  select: [taskNumber: number]
}>()

const STATE_LABELS: Readonly<Record<ExamAnswerState, string>> = {
  answered: 'є відповідь',
  partial: 'відповідь неповна',
  empty: 'без відповіді',
}

const sectionViews = computed((): Array<SectionView> =>
  props.sections.map((section) => ({
    firstTaskNumber: section.firstTaskNumber,
    title: `${section.firstTaskNumber}–${section.lastTaskNumber} · ${EXAM_SECTION_TITLES[section.type]}`,
    taskButtons: section.taskNumbers.map((taskNumber) => {
      const state = props.answerStates[taskNumber] ?? 'empty'
      return {
        taskNumber,
        state,
        isCurrent: taskNumber === props.currentTaskNumber,
        ariaLabel: `Завдання ${taskNumber}, ${STATE_LABELS[state]}`,
      }
    }),
  })),
)
</script>

<style lang="scss" scoped>
.exam-nav {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
  padding: 1rem 1.25rem;
  background: $color-surface;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;

  &__section-title {
    margin: 0 0 0.4rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__tasks {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  &__task {
    width: 2.1rem;
    height: 2.1rem;
    padding: 0;
    font-family: $font-primary;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-text-body;
    background: $color-surface;
    border: 1.5px solid $color-border-dark;
    border-radius: $radius-sm;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &--answered {
      color: $color-surface;
      background: $color-primary;
      border-color: $color-primary;
    }

    &--partial {
      color: $color-primary-dark;
      background: $color-primary-subtle;
      border-color: $color-primary;
      border-style: dashed;
    }

    &--current {
      box-shadow: 0 0 0 2px $color-surface, 0 0 0 4px $color-primary-focus;
    }

    &:hover:not(:disabled) {
      border-color: $color-primary-dark;
    }

    &:disabled {
      cursor: not-allowed;
    }

    &:focus-visible {
      outline: 2px solid $color-primary;
      outline-offset: 2px;
    }
  }
}
</style>
