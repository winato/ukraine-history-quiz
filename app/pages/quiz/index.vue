<template>
  <div class="dashboard">
    <div class="dashboard__bg" />

    <AppHeader>
      <template #left>
        <AppLogo />
      </template>
      <template #right>
        <div class="dashboard__user">
          <span class="dashboard__email">{{ session?.user?.email }}</span>
          <button class="dashboard__signout" @click="handleSignOut">Вийти</button>
        </div>
      </template>
    </AppHeader>

    <main class="dashboard__main">
      <div class="dashboard__toolbar">
        <h2 class="dashboard__section-title">Ваша історія тестів</h2>
        <NuxtLink to="/quiz/take" class="dashboard__btn-primary">
          Почати новий тест
        </NuxtLink>
      </div>

      <div v-if="isLoading" class="dashboard__skeletons">
        <div v-for="skeletonIndex in 3" :key="skeletonIndex" class="dashboard__skeleton" />
      </div>

      <div v-else-if="isError" class="dashboard__error">
        Не вдалося завантажити історію. Спробуйте оновити сторінку.
      </div>

      <div v-else-if="!testHistory || testHistory.length === 0" class="dashboard__empty">
        <p class="dashboard__empty-title">Ще немає тестів</p>
        <p class="dashboard__empty-hint">Пройдіть перший тест, щоб побачити результати тут.</p>
      </div>

      <div v-else class="dashboard__list">
        <div v-for="attempt in testHistory" :key="attempt.id" class="dashboard__attempt-item">
          <NuxtLink :to="`/quiz/results/${attempt.id}`" class="dashboard__attempt">
            <div>
              <p class="dashboard__attempt-score">
                {{ attempt.score }} / {{ attempt.totalQuestions }} правильно
              </p>
              <p class="dashboard__attempt-meta">
                <span class="dashboard__attempt-date">{{ formatDate(attempt.completedAt) }}</span>
                <AttemptFinishInfo
                  :finish-reason="attempt.finishReason"
                  :started-at="attempt.startedAt"
                  :completed-at="attempt.completedAt"
                />
              </p>
            </div>
            <span :class="['dashboard__badge', scoreColorClass(attempt.percentage)]">
              {{ attempt.percentage }}%
            </span>
          </NuxtLink>
          <button
            type="button"
            class="dashboard__delete"
            :aria-label="`Видалити результат від ${formatDate(attempt.completedAt)}`"
            @click="openDeleteDialog(attempt)"
          >
            Видалити
          </button>
        </div>
      </div>
    </main>

    <ConfirmDialog
      :is-open="attemptPendingDelete !== null"
      title="Видалити результат?"
      :message="deleteDialogMessage"
      confirm-label="Видалити назавжди"
      :is-pending="isDeleting"
      :error-message="deleteErrorMessage"
      @confirm="confirmDelete"
      @cancel="closeDeleteDialog"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDeleteTestAttempt, useTestHistory } from '~/composables/useQuiz'
import type { TestAttemptSummary } from '~/api/generated/model'
import { formatDate } from '~/utils/quiz'

definePageMeta({ middleware: 'auth' })

const { data: testHistory, isLoading, isError } = useTestHistory()
const { signOut, data: session } = useAuth()
const { mutateAsync: deleteAttempt, isPending: isDeleting } = useDeleteTestAttempt()

const attemptPendingDelete = ref<TestAttemptSummary | null>(null)
const deleteErrorMessage = ref<string | undefined>(undefined)

const deleteDialogMessage = computed((): string => {
  const attempt = attemptPendingDelete.value
  if (!attempt) return ''
  return `Результат ${attempt.score} / ${attempt.totalQuestions} від ${formatDate(attempt.completedAt)} буде видалено назавжди. Цю дію неможливо скасувати.`
})

const openDeleteDialog = (attempt: TestAttemptSummary): void => {
  deleteErrorMessage.value = undefined
  attemptPendingDelete.value = attempt
}

const closeDeleteDialog = (): void => {
  attemptPendingDelete.value = null
}

const confirmDelete = async (): Promise<void> => {
  const attempt = attemptPendingDelete.value
  if (!attempt) return

  try {
    await deleteAttempt({ id: attempt.id })
    closeDeleteDialog()
  } catch {
    deleteErrorMessage.value = 'Не вдалося видалити результат. Спробуйте ще раз.'
  }
}

const handleSignOut = async (): Promise<void> => {
  await signOut({ callbackUrl: '/login' })
}

const scoreColorClass = (percentage: number): string => {
  if (percentage >= 80) return 'score--high'
  if (percentage >= 50) return 'score--mid'
  return 'score--low'
}
</script>

<style lang="scss" scoped>
.dashboard {
  position: relative;
  min-height: 100vh;
  background: linear-gradient(135deg, #eff6ff 0%, #fefce8 50%, #eff6ff 100%);

  &__bg {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 50%, rgba(59, 130, 246, 0.07) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(234, 179, 8, 0.08) 0%, transparent 50%);
    pointer-events: none;
  }

  &__user {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  &__email {
    font-size: 0.85rem;
    color: #6b7280;
  }

  &__signout {
    padding: 0.4rem 0.9rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.85rem;
    font-weight: 500;
    color: #374151;
    background: #fff;
    border: 1.5px solid #e5e7eb;
    border-radius: 0.5rem;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover {
      background: #f9fafb;
      border-color: #d1d5db;
    }
  }

  &__main {
    position: relative;
    max-width: 900px;
    margin: 0 auto;
    padding: 2.5rem 1.5rem;
  }

  &__toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.5rem;
  }

  &__section-title {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: #111827;
  }

  &__btn-primary {
    display: inline-flex;
    align-items: center;
    padding: 0.65rem 1.4rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.9rem;
    font-weight: 500;
    text-decoration: none;
    color: #fff;
    background: #1d4ed8;
    border-radius: 0.6rem;
    box-shadow: 0 4px 14px rgba(29, 78, 216, 0.3);
    transition: background 0.15s, transform 0.15s, box-shadow 0.15s;

    &:hover {
      background: #1e40af;
      box-shadow: 0 6px 18px rgba(29, 78, 216, 0.4);
      transform: translateY(-1px);
    }
  }

  &__skeletons {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__skeleton {
    height: 5rem;
    border-radius: 0.875rem;
    background: rgba(229, 231, 235, 0.7);
    animation: pulse 1.5s ease-in-out infinite;
  }

  &__error {
    padding: 1.5rem;
    font-size: 0.9rem;
    text-align: center;
    color: #dc2626;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 0.875rem;
  }

  &__empty {
    padding: 3rem;
    text-align: center;
    background: #fff;
    border: 2px dashed #e5e7eb;
    border-radius: 1.25rem;
  }

  &__empty-title {
    margin: 0 0 0.5rem;
    font-size: 1.1rem;
    font-weight: 500;
    color: #6b7280;
  }

  &__empty-hint {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 300;
    color: #9ca3af;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  &__attempt-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding-right: 1rem;
    background: #fff;
    border-radius: 0.875rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
    transition: box-shadow 0.15s, transform 0.15s;

    &:hover {
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.09);
      transform: translateY(-1px);
    }
  }

  &__attempt {
    display: flex;
    flex: 1;
    justify-content: space-between;
    align-items: center;
    padding: 1.25rem 0.5rem 1.25rem 1.5rem;
    text-decoration: none;
  }

  &__delete {
    padding: 0.4rem 0.75rem;
    font-family: 'Ubuntu', sans-serif;
    font-size: 0.8rem;
    font-weight: 500;
    color: #dc2626;
    background: transparent;
    border: 1.5px solid transparent;
    border-radius: 0.5rem;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:hover,
    &:focus-visible {
      background: #fef2f2;
      border-color: #fecaca;
    }
  }

  &__attempt-score {
    margin: 0 0 0.25rem;
    font-size: 0.95rem;
    font-weight: 500;
    color: #111827;
  }

  &__attempt-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
  }

  &__attempt-date {
    font-size: 0.8rem;
    font-weight: 300;
    color: #9ca3af;
  }

  &__badge {
    padding: 0.3rem 0.85rem;
    font-size: 0.85rem;
    font-weight: 700;
    border-radius: 999px;

    &.score--high {
      color: #16a34a;
      background: #f0fdf4;
    }

    &.score--mid {
      color: #ca8a04;
      background: #fefce8;
    }

    &.score--low {
      color: #dc2626;
      background: #fef2f2;
    }
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
</style>
