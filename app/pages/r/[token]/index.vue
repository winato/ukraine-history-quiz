<template>
  <AppPage>
    <template v-if="sharedResult">
      <AttemptResultSummary
        label="Результат тесту з історії України"
        :score-text="`${sharedResult.percentage}%`"
        :score-level="toScoreLevel(sharedResult.percentage)"
        :completed-at="sharedResult.completedAt"
      >
        <template #detail>{{ correctAnswersText }}</template>
        <template #actions>
          <AppButton size="lg" :to="ROUTES.quizTake">Спробувати самому</AppButton>
        </template>
      </AttemptResultSummary>

      <AttemptAnswerReview :answers="sharedResult.answers" />
    </template>

    <section v-else-if="state === 'notFound'" class="shared-result__invalid">
      <h1 class="shared-result__title">Посилання недійсне</h1>
      <p class="shared-result__text">Власник результату скасував доступ, або адресу скопійовано не повністю.</p>
      <AppButton :to="ROUTES.quizTake">Спробувати самому</AppButton>
    </section>

    <div v-else-if="state === 'error'" class="shared-result__error">
      Не вдалося завантажити результат. Оновіть сторінку, щоб спробувати знову.
    </div>

    <div v-else class="shared-result__skeleton" />
  </AppPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useSharedResult } from '~/composables/useSharedResult'
import { ROUTES } from '~/utils/routes'
import { toScoreLevel } from '~/utils/score'

definePageMeta({ auth: false, title: 'Результат тесту' })

const route = useRoute()
const { sharedResult, state } = await useSharedResult(route.params.token as string)

const correctAnswersText = computed((): string | undefined =>
  sharedResult.value ? `${sharedResult.value.score} із ${sharedResult.value.totalQuestions} правильно` : undefined,
)

// Without a result these stay undefined, and link previews get the site's own title and description
useSeoMeta({
  // Only for people who got the link: a revoked result must not live on in search results
  robots: 'noindex',
  ogTitle: (): string | undefined =>
    sharedResult.value ? `Результат тесту з історії України: ${sharedResult.value.percentage}%` : undefined,
  ogDescription: (): string | undefined =>
    correctAnswersText.value ? `${correctAnswersText.value}. Спробуйте пройти тест НМТ самі` : undefined,
})
</script>

<style lang="scss" scoped>
.shared-result {
  &__invalid {
    padding: 2.5rem;
    text-align: center;
    background: $color-surface;
    border-radius: $radius-xl;
    box-shadow: $shadow-card;
  }

  &__title {
    margin: 0 0 0.5rem;
    font-size: 1.5rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__text {
    margin: 0 0 1.5rem;
    font-size: 0.95rem;
    line-height: 1.5;
    color: $color-text-secondary;
  }

  &__error {
    @include load-error;
  }

  &__skeleton {
    @include skeleton-block($radius-xl, 16rem);
  }
}
</style>
