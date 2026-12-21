<template>
  <div :class="['attempt-timer', `attempt-timer--${timerState}`]">
    <span class="attempt-timer__time" role="timer" aria-label="Залишилось часу">{{ formattedTime }}</span>
    <span class="attempt-timer__announcement" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AttemptTimerState } from './AttemptTimer.types'

interface AttemptTimerProps {
  readonly remainingSeconds: number
}

const props = defineProps<AttemptTimerProps>()

const SECONDS_PER_MINUTE = 60
const WARNING_BELOW_SECONDS = 180
const DANGER_BELOW_SECONDS = 60
const CRITICAL_AT_OR_BELOW_SECONDS = 10

const THRESHOLD_ANNOUNCEMENTS: Record<AttemptTimerState, string> = {
  normal: '',
  warning: 'Залишилось 3 хвилини',
  danger: 'Залишилась 1 хвилина',
  critical: 'Залишилось 10 секунд',
}
const TIME_UP_ANNOUNCEMENT = 'Час вийшов'

const toTimerState = (remainingSeconds: number): AttemptTimerState => {
  if (remainingSeconds <= CRITICAL_AT_OR_BELOW_SECONDS) return 'critical'
  if (remainingSeconds < DANGER_BELOW_SECONDS) return 'danger'
  if (remainingSeconds < WARNING_BELOW_SECONDS) return 'warning'
  return 'normal'
}

const padToTwoDigits = (timeUnit: number): string => String(timeUnit).padStart(2, '0')

const timerState = computed((): AttemptTimerState => toTimerState(props.remainingSeconds))

const formattedTime = computed((): string => {
  const minutes = Math.floor(props.remainingSeconds / SECONDS_PER_MINUTE)
  const seconds = props.remainingSeconds % SECONDS_PER_MINUTE
  return `${padToTwoDigits(minutes)}:${padToTwoDigits(seconds)}`
})

const isTimeUp = computed((): boolean => props.remainingSeconds === 0)

// The timer itself is silent (role="timer" is not live): announcing every second would drown out the test.
// Only crossings are announced, so a resumed attempt doesn't hear a stale threshold on load
const announcement = ref('')

watch(timerState, (currentState: AttemptTimerState): void => {
  announcement.value = THRESHOLD_ANNOUNCEMENTS[currentState]
})

watch(isTimeUp, (hasTimeRunOut: boolean): void => {
  if (hasTimeRunOut) announcement.value = TIME_UP_ANNOUNCEMENT
})
</script>

<style lang="scss" scoped>
.attempt-timer {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.7rem;
  font-size: 0.9rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  border-radius: $radius-full;
  transition: background 0.3s, color 0.3s;

  // Text colours keep at least 4.5:1 contrast on their tint (WCAG AA)
  &--normal {
    color: $color-primary;
    background: $color-primary-subtle;
  }

  &--warning {
    color: $color-warning-text;
    background: $color-warning-bg;
  }

  &--danger {
    color: #c2410c;
    background: #fff7ed;
  }

  &--critical {
    color: $color-error-text;
    background: $color-error-bg;
  }

  &__announcement {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    white-space: nowrap;
    border: 0;
    clip-path: inset(50%);
  }
}
</style>
