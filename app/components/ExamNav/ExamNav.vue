<template>
  <nav class="exam-nav" aria-label="Навігація по завданнях">
    <div class="exam-nav__summary">
      <p class="exam-nav__heading">Завдання</p>
      <p class="exam-nav__count">{{ answeredLabel }}</p>
    </div>
    <button
      ref="toggleButton"
      type="button"
      class="exam-nav__toggle"
      :aria-expanded="isExpanded"
      :aria-controls="sectionsId"
      @click="isExpanded = !isExpanded"
    >
      {{ answeredLabel }}
      <svg class="exam-nav__chevron" viewBox="0 0 24 24" aria-hidden="true">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>

    <div :id="sectionsId" :class="['exam-nav__sections', { 'exam-nav__sections--expanded': isExpanded }]">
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
            @click="pickTask(taskButton.taskNumber)"
          >
            {{ taskButton.taskNumber }}
          </button>
        </div>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef } from 'vue'
import { EXAM_SECTION_TITLES, type ExamAnswerState } from '~/utils/exam'
import type { ExamNavEmits, ExamNavProps, SectionView } from './ExamNav.types'

const props = defineProps<ExamNavProps>()
const emit = defineEmits<ExamNavEmits>()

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

const answeredLabel = computed((): string => {
  const taskNumbers = props.sections.flatMap((section) => section.taskNumbers)
  const answeredCount = taskNumbers.filter((taskNumber) => props.answerStates[taskNumber] === 'answered').length
  return `Відповіді: ${answeredCount} із ${taskNumbers.length}`
})

// Only narrow screens collapse the list: in the sidebar CSS always shows it and hides the toggle
const sectionsId = useId()
const isExpanded = ref(false)
const toggleButton = useTemplateRef<HTMLButtonElement>('toggleButton')

const pickTask = (taskNumber: number): void => {
  emit('select', taskNumber)
  isExpanded.value = false
  // The picked button disappears with the list. In the sidebar the toggle is hidden, so focus stays on the task button
  toggleButton.value?.focus()
}
</script>

<style lang="scss" scoped>
.exam-nav {
  background: $color-surface;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;

  @media (min-width: $breakpoint-sidebar) {
    position: sticky;
    top: 1rem;
    // In a low window the list scrolls inside, so the last tasks stay reachable
    overflow-y: auto;
    max-height: calc(100vh - 2rem);
    padding: 1rem;
  }

  &__summary {
    display: none;

    @media (min-width: $breakpoint-sidebar) {
      display: block;
      margin-bottom: 0.75rem;
    }
  }

  &__heading {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__count {
    margin: 0.15rem 0 0;
    font-size: 0.85rem;
    color: $color-text-secondary;
  }

  &__toggle {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    height: 3rem;
    padding: 0 1.25rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    color: $color-text-primary;
    background: none;
    border: none;
    border-radius: $radius-lg;
    cursor: pointer;

    &:focus-visible {
      @include focus-ring;
    }

    @media (min-width: $breakpoint-sidebar) {
      display: none;
    }
  }

  &__chevron {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentcolor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform $transition-fast;
  }

  &__toggle[aria-expanded='true'] &__chevron {
    transform: rotate(180deg);
  }

  &__sections {
    display: none;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.25rem 1.25rem 1rem;

    &--expanded {
      display: flex;
    }

    @media (min-width: $breakpoint-sidebar) {
      display: flex;
      padding: 0;
    }
  }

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

    @media (min-width: $breakpoint-sidebar) {
      display: grid;
      grid-template-columns: repeat(5, max-content);
    }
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
      color: $color-on-fill;
      background: $color-primary-fill;
      border-color: $color-primary-fill;
    }

    &--partial {
      color: $color-primary-text;
      background: $color-primary-subtle;
      border-color: $color-primary;
      border-style: dashed;
    }

    &--current {
      box-shadow: 0 0 0 2px $color-surface, 0 0 0 4px $color-primary-focus;
    }

    &:hover:not(:disabled) {
      border-color: $color-primary-text;
    }

    &:disabled {
      cursor: not-allowed;
    }

    &:focus-visible {
      @include focus-ring;
    }
  }
}
</style>
