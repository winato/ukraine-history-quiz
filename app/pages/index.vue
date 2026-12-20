<template>
  <div class="landing">
    <div class="landing__bg" />

    <header class="landing__header">
      <AppLogo />
    </header>

    <main class="landing__main">
      <div class="landing__hero">
        <div class="landing__badge">НМТ 2026</div>

        <h1 class="landing__title">
          Перевір свої знання<br />
          <span class="landing__title-accent">з історії України</span>
        </h1>

        <p class="landing__description">
          Тренуйся з реальними завданнями Національного мультипредметного тесту.
          Більше&nbsp;34&nbsp;питань із офіційних варіантів НМТ&nbsp;2026 —
          розбиті за темами, з поясненнями правильних відповідей.
        </p>

        <div class="landing__features">
          <div class="landing__feature">
            <span class="landing__feature-icon">📚</span>
            <span>Реальні завдання НМТ</span>
          </div>
          <div class="landing__feature">
            <span class="landing__feature-icon">📊</span>
            <span>Відстеження прогресу</span>
          </div>
          <div class="landing__feature">
            <span class="landing__feature-icon">🎯</span>
            <span>Миттєвий результат</span>
          </div>
        </div>

        <div class="landing__cta">
          <NuxtLink to="/register" class="landing__btn landing__btn--primary">
            Зареєструватись
          </NuxtLink>
          <NuxtLink to="/login" class="landing__btn landing__btn--secondary">
            Увійти
          </NuxtLink>
          <NuxtLink to="/quiz/take" class="landing__btn landing__btn--ghost">
            Спробувати без реєстрації
          </NuxtLink>
        </div>
        <p class="landing__notice">
          Без реєстрації ми не збираємо особистих даних; результат зберігається 7 днів.
        </p>
      </div>

      <div class="landing__card-preview" aria-hidden="true">
        <div class="landing__preview-card">
          <div class="landing__preview-tag">НМТ 2026 · Варіант 713</div>
          <p class="landing__preview-question">
            Валуєвський циркуляр й Емський указ були складниками заходів із…
          </p>
          <div class="landing__preview-options">
            <div class="landing__preview-option landing__preview-option--correct">
              <span class="landing__preview-letter">А</span>
              <span>Обмеження вживання української мови</span>
              <span class="landing__preview-check">✓</span>
            </div>
            <div class="landing__preview-option">
              <span class="landing__preview-letter">Б</span>
              <span>Запровадження загальної військової повинності</span>
            </div>
            <div class="landing__preview-option">
              <span class="landing__preview-letter">В</span>
              <span>Скасування кріпацтва на Правобережній Україні</span>
            </div>
            <div class="landing__preview-option">
              <span class="landing__preview-letter">Г</span>
              <span>Введення земського самоврядування в Україні</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ auth: false, middleware: 'guest' })
</script>

<style lang="scss" scoped>
.landing {
  overflow: hidden;
  font-family: $font-primary;

  @include page-shell;

  &__bg {
    @include page-glow($bg-radial-blue-strong, $bg-radial-yellow-strong);
  }

  &__header {
    position: relative;
    display: flex;
    align-items: center;
    max-width: 1200px;
    margin: 0 auto;
    padding: 1.5rem 2rem;
  }

  &__main {
    position: relative;
    display: grid;
    align-items: center;
    gap: 4rem;
    grid-template-columns: 1fr 1fr;
    max-width: 1200px;
    margin: 0 auto;
    padding: 3rem 2rem 5rem;

    @media (max-width: 900px) {
      gap: 3rem;
      grid-template-columns: 1fr;
      padding: 2rem 1.5rem 4rem;
    }
  }

  &__hero {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1.5rem;
  }

  &__badge {
    display: inline-block;
    padding: 0.3rem 0.75rem;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: $color-primary;
    background: rgba(59, 130, 246, 0.1);
    border: 1px solid rgba(59, 130, 246, 0.2);
    border-radius: $radius-full;
  }

  &__title {
    margin: 0;
    font-size: clamp(2rem, 4vw, 3rem);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: $color-text-primary;
  }

  &__title-accent {
    color: $color-primary;
  }

  &__description {
    max-width: 480px;
    margin: 0;
    font-size: 1rem;
    font-weight: 300;
    line-height: 1.7;
    color: $color-text-subtle;
  }

  &__features {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  &__feature {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.9rem;
    font-weight: 400;
    color: $color-text-body;
  }

  &__feature-icon {
    font-size: 1rem;
  }

  &__cta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 0.5rem;
  }

  &__btn {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    padding: 0.75rem 2rem;
    font-family: $font-primary;
    font-size: 0.95rem;
    font-weight: 500;
    text-decoration: none;
    border-radius: $radius-md;
    cursor: pointer;
    transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;

    &--primary {
      color: $color-surface;
      background: $color-primary;
      box-shadow: 0 4px 14px rgba(29, 78, 216, 0.35);

      &:hover {
        background: $color-primary-dark;
        box-shadow: 0 6px 20px rgba(29, 78, 216, 0.45);
        transform: translateY(-1px);
      }
    }

    &--ghost {
      color: $color-text-body;
      background: transparent;
      border: 1.5px solid $color-border-dark;

      &:hover {
        background: $color-surface;
        transform: translateY(-1px);
      }
    }

    &--secondary {
      color: $color-primary;
      background: $color-surface;
      border: 1.5px solid $color-primary-border;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);

      &:hover {
        background: $color-primary-subtle;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        transform: translateY(-1px);
      }
    }
  }

  &__notice {
    max-width: 480px;
    margin: -0.5rem 0 0;
    font-size: 0.8rem;
    line-height: 1.5;
    color: $color-text-subtle;
  }

  &__card-preview {
    display: flex;
    justify-content: center;

    @media (max-width: 900px) {
      display: none;
    }
  }

  &__preview-card {
    width: 100%;
    max-width: 420px;
    padding: 1.75rem;
    background: $color-surface;
    border-radius: $radius-xl;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.1), 0 4px 16px rgba(0, 0, 0, 0.06);
    transform: rotate(1.5deg);
  }

  &__preview-tag {
    margin-bottom: 0.75rem;
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: $color-text-secondary;
  }

  &__preview-question {
    margin: 0 0 1.25rem;
    font-size: 0.95rem;
    font-weight: 500;
    line-height: 1.5;
    color: $color-text-primary;
  }

  &__preview-options {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  &__preview-option {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.5rem 0.75rem;
    font-size: 0.82rem;
    color: $color-text-body;
    background: $color-surface-hover;
    border: 1px solid $color-border;
    border-radius: $radius-sm;

    &--correct {
      font-weight: 500;
      color: $color-success-dark;
      background: $color-success-bg;
      border-color: #86efac;

      .landing__preview-letter {
        color: $color-success-dark;
        background: $color-success-border;
      }
    }
  }

  &__preview-letter {
    display: flex;
    flex-shrink: 0;
    justify-content: center;
    align-items: center;
    width: 1.4rem;
    height: 1.4rem;
    font-size: 0.72rem;
    font-weight: 700;
    color: $color-text-body;
    background: $color-border;
    border-radius: 50%;
  }

  &__preview-check {
    margin-left: auto;
    font-size: 0.85rem;
    color: $color-success;
  }
}
</style>
