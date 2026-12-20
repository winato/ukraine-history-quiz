<template>
  <span v-if="isMistakesMode" class="attempt-mode-badge">Помилки</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { AttemptMode } from '~/api/generated/model'

interface AttemptModeBadgeProps {
  readonly mode: AttemptMode
}

const props = defineProps<AttemptModeBadgeProps>()

// Random attempts are the default and carry no mark
const isMistakesMode = computed((): boolean => props.mode === 'mistakes')
</script>

<style lang="scss" scoped>
.attempt-mode-badge {
  padding: 0.1rem 0.55rem;
  font-size: 0.8rem;
  font-weight: 500;
  // Dark shade: small text on a tinted background needs it for 4.5:1 (WCAG AA)
  color: $color-primary-dark;
  background: $color-primary-subtle;
  border-radius: $radius-full;
}
</style>
