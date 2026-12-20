<template>
  <section class="active-attempt-choice" :aria-labelledby="titleId">
    <h2 :id="titleId" class="active-attempt-choice__title">{{ title }}</h2>
    <p class="active-attempt-choice__text">
      Продовжте його або завершіть: збережені відповіді буде зараховано, а питання без відповіді — ні.
    </p>
    <div class="active-attempt-choice__actions">
      <button
        type="button"
        class="active-attempt-choice__btn-primary"
        :disabled="isPending"
        @click="emit('continueActive')"
      >
        Продовжити незавершений
      </button>
      <button
        type="button"
        class="active-attempt-choice__btn-secondary"
        :disabled="isPending"
        @click="emit('finishActive')"
      >
        Завершити й почати новий
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import type { AttemptMode } from '~/api/generated/model'

interface ActiveAttemptChoiceProps {
  readonly activeMode: AttemptMode
  readonly title?: string
  readonly isPending: boolean
}

const props = defineProps<ActiveAttemptChoiceProps>()
const emit = defineEmits<{
  continueActive: []
  finishActive: []
}>()

const titleId = useId()

const title = computed(
  (): string =>
    props.title ??
    (props.activeMode === 'mistakes' ? 'У вас є незавершена робота над помилками' : 'У вас є незавершений тест'),
)
</script>

<style lang="scss" scoped>
.active-attempt-choice {
  padding: 2rem;
  text-align: center;
  background: $color-surface;
  border-radius: $radius-xl;
  box-shadow: $shadow-sm;

  &__title {
    margin: 0 0 0.5rem;
    font-size: 1.1rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__text {
    margin: 0 0 1.25rem;
    font-size: 0.9rem;
    color: $color-text-body;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
  }

  &__btn-primary {
    padding: 0.65rem 1.4rem;
    font-size: 0.9rem;

    @include button-primary;
  }

  &__btn-secondary {
    padding: 0.65rem 1.4rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    color: $color-primary;
    background: $color-surface;
    border: 1.5px solid $color-primary-border;
    border-radius: $radius-md;
    cursor: pointer;
    transition: background 0.15s;

    &:hover:not(:disabled) {
      background: $color-primary-subtle;
    }

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  }
}
</style>
