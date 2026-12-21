<template>
  <section class="active-attempt-choice" :aria-labelledby="titleId">
    <h2 :id="titleId" class="active-attempt-choice__title">{{ props.title }}</h2>
    <p class="active-attempt-choice__text">
      Продовжте його або завершіть: збережені відповіді буде зараховано, а питання без відповіді — ні.
    </p>
    <div class="active-attempt-choice__actions">
      <AppButton :is-disabled="props.isPending" @click="emit('continueActive')">Продовжити незавершений</AppButton>
      <AppButton variant="secondary" :is-disabled="props.isPending" @click="emit('finishActive')">
        Завершити й почати новий
      </AppButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import type { ActiveAttemptChoiceEmits, ActiveAttemptChoiceProps } from './ActiveAttemptChoice.types'

const props = defineProps<ActiveAttemptChoiceProps>()
const emit = defineEmits<ActiveAttemptChoiceEmits>()

const titleId = useId()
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
}
</style>
