<template>
  <div class="attempt-time-up-notice" role="status">
    <p class="attempt-time-up-notice__title">Час вийшов</p>
    <template v-if="props.hasSubmitFailed">
      <p class="attempt-time-up-notice__text">Не вдалося відправити відповіді. Вони збережені, спробуйте ще раз.</p>
      <button type="button" class="attempt-time-up-notice__retry" @click="emit('retry')">Спробувати знову</button>
    </template>
    <p v-else class="attempt-time-up-notice__text">Відправляємо ваші відповіді…</p>
  </div>
</template>

<script setup lang="ts">
import type { AttemptTimeUpNoticeEmits, AttemptTimeUpNoticeProps } from './AttemptTimeUpNotice.types'

const props = defineProps<AttemptTimeUpNoticeProps>()
const emit = defineEmits<AttemptTimeUpNoticeEmits>()
</script>

<style lang="scss" scoped>
.attempt-time-up-notice {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding: 1rem 1.25rem;
  text-align: center;
  background: $color-error-bg;
  border: 1px solid $color-error-border;
  border-radius: $radius-lg;

  &__title {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: $color-error-text;
  }

  &__text {
    margin: 0;
    font-size: 0.875rem;
    color: $color-text-body;
  }

  &__retry {
    padding: 0.45rem 1rem;
    font-size: 0.85rem;

    @include button-danger;
  }
}
</style>
