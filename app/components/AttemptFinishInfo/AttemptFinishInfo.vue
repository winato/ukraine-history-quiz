<template>
  <span v-if="isTimedOut" class="attempt-finish-info attempt-finish-info--timeout">Час вийшов</span>
  <span v-else-if="duration" class="attempt-finish-info attempt-finish-info--duration">
    <span aria-hidden="true">за <time :datetime="duration.isoDuration">{{ duration.clock }}</time></span>
    <span class="attempt-finish-info__spoken">Час проходження: {{ duration.spoken }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatDuration, formatSpokenDuration, getAttemptDurationSeconds, toIsoDuration } from '~/utils/format'
import type { AttemptDurationDisplay, AttemptFinishInfoProps } from './AttemptFinishInfo.types'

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
    border-radius: $radius-full;

    @include tone(warning);
  }

  &__spoken {
    @include visually-hidden;
  }
}
</style>
