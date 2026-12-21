<template>
  <span v-if="isTimedOut" class="attempt-finish-info attempt-finish-info--timeout">Час вийшов</span>
  <span v-else-if="duration" class="attempt-finish-info attempt-finish-info--duration">
    <span aria-hidden="true">за <time :datetime="duration.isoDuration">{{ duration.clock }}</time></span>
    <span class="attempt-finish-info__spoken">Час проходження: {{ duration.spoken }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { FinishReason } from '~/api/generated/model'
import { formatDuration, formatSpokenDuration, getAttemptDurationSeconds, toIsoDuration } from '~/utils/format'
import type { AttemptDurationDisplay } from './AttemptFinishInfo.types'

interface AttemptFinishInfoProps {
  readonly finishReason: FinishReason
  readonly startedAt?: string
  readonly completedAt: string
}

const props = defineProps<AttemptFinishInfoProps>()

const isTimedOut = computed((): boolean => props.finishReason === 'timeout')

const duration = computed((): AttemptDurationDisplay | null => {
  const durationSeconds = getAttemptDurationSeconds(props.startedAt, props.completedAt)
  if (durationSeconds === null) return null
  return {
    clock: formatDuration(durationSeconds),
    isoDuration: toIsoDuration(durationSeconds),
    spoken: formatSpokenDuration(durationSeconds),
  }
})
</script>

<style lang="scss" scoped>
.attempt-finish-info {
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;

  // Text colours keep at least 4.5:1 contrast on their background (WCAG AA)
  &--duration {
    font-weight: 400;
    color: $color-text-secondary;
  }

  &--timeout {
    padding: 0.1rem 0.55rem;
    font-weight: 500;
    color: $color-warning-text;
    background: $color-warning-bg;
    border-radius: $radius-full;
  }

  &__spoken {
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
