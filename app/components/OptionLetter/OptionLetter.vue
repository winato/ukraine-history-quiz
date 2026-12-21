<template>
  <span :class="['option-letter', `option-letter--${props.size}`, `option-letter--${props.state}`]">{{ props.letter }}</span>
</template>

<script setup lang="ts">
import type { OptionLetterProps } from './OptionLetter.types'

const props = withDefaults(defineProps<OptionLetterProps>(), { size: 'md', state: 'neutral' })
</script>

<style lang="scss" scoped>
.option-letter {
  display: flex;
  flex-shrink: 0;
  justify-content: center;
  align-items: center;
  font-weight: 700;
  border-radius: 50%;
  transition: background 0.15s, color 0.15s;

  &--sm {
    width: 1.3rem;
    height: 1.3rem;
    font-size: 0.7rem;
  }

  &--md {
    width: 1.6rem;
    height: 1.6rem;
    font-size: 0.75rem;
  }

  &--neutral {
    color: $color-text-body;
    background: $color-border;
  }

  &--selected {
    color: $color-on-fill;
    background: $color-primary-fill;
  }

  &--correct {
    color: $color-success-text;
    background: $color-success-border;
  }

  &--wrong {
    color: $color-error-text;
    background: $color-error-border;
  }
}
</style>
