<template>
  <div class="share-result">
    <div v-if="shareUrl" class="share-result__link">
      <input
        ref="linkInput"
        class="share-result__url"
        type="text"
        readonly
        aria-label="Публічне посилання на результат"
        :value="shareUrl"
        @focus="selectLink"
      />
      <AppButton variant="secondary" @click="copyLink(shareUrl)">Скопіювати</AppButton>
      <AppButton variant="neutral" :is-disabled="isRevoking" @click="revokeLink">Скасувати доступ</AppButton>
    </div>
    <AppButton v-else ref="shareButton" variant="secondary" :is-disabled="isSharing" @click="shareResult">
      Поділитися
    </AppButton>

    <!-- Always rendered: screen readers announce only changes inside an existing live region -->
    <p role="status" :class="['share-result__status', `share-result__status--${feedback?.tone ?? 'success'}`]">
      {{ feedback?.text }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { useRouter } from 'vue-router'
import { useRevokeTestAttemptShare, useShareTestAttempt } from '~/composables/useQuiz'
import { toSharedResultPath } from '~/utils/routes'
import type { ShareFeedback, ShareResultProps } from './ShareResult.types'

const props = defineProps<ShareResultProps>()

const router = useRouter()
const { origin } = useRequestURL()
const { mutateAsync: createShareLink, isPending: isSharing } = useShareTestAttempt()
const { mutateAsync: revokeShareLink, isPending: isRevoking } = useRevokeTestAttemptShare()

const linkInput = useTemplateRef<HTMLInputElement>('linkInput')
const shareButton = useTemplateRef<ComponentPublicInstance>('shareButton')
const feedback = ref<ShareFeedback | null>(null)

// `resolve` adds the app's base URL
const toShareUrl = (shareToken: string): string => `${origin}${router.resolve(toSharedResultPath(shareToken)).href}`

const shareUrl = computed((): string | null => (props.shareToken === null ? null : toShareUrl(props.shareToken)))

const selectLink = (): void => linkInput.value?.select()

const copyLink = async (url: string): Promise<void> => {
  feedback.value = null
  try {
    await navigator.clipboard.writeText(url)
    feedback.value = { tone: 'success', text: 'Посилання скопійовано' }
  } catch {
    // No clipboard without HTTPS, and Safari refuses it after a request: the selected link can be copied by hand
    linkInput.value?.focus()
    feedback.value = { tone: 'error', text: 'Не вдалося скопіювати. Виділіть посилання і скопіюйте його вручну' }
  }
}

// The clicked button disappears in both actions, so focus moves to what replaces it
const shareResult = async (): Promise<void> => {
  feedback.value = null
  try {
    const { token } = await createShareLink({ id: props.attemptId })
    await nextTick()
    linkInput.value?.focus()
    await copyLink(toShareUrl(token))
  } catch {
    feedback.value = { tone: 'error', text: 'Не вдалося створити посилання. Спробуйте ще раз' }
  }
}

const revokeLink = async (): Promise<void> => {
  feedback.value = null
  try {
    await revokeShareLink({ id: props.attemptId })
    feedback.value = { tone: 'success', text: 'Доступ скасовано: посилання більше не працює' }
    await nextTick()
    const shareButtonElement: unknown = shareButton.value?.$el
    if (shareButtonElement instanceof HTMLElement) shareButtonElement.focus()
  } catch {
    feedback.value = { tone: 'error', text: 'Не вдалося скасувати доступ. Спробуйте ще раз' }
  }
}
</script>

<style lang="scss" scoped>
.share-result {
  // A row of its own among the result actions
  flex-basis: 100%;
  min-width: 0;

  &__link {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
  }

  &__url {
    flex: 1 1 16rem;
    min-width: 0;
    max-width: 28rem;
    padding: 0.6rem 0.875rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    color: $color-text-body;
    text-overflow: ellipsis;
    background: $color-surface-hover;
    border: 1.5px solid $color-border;
    border-radius: $radius-md;

    &:focus-visible {
      @include focus-ring;
    }
  }

  &__status {
    // Holds the line, so the card doesn't jump when the message appears
    min-height: 1.25rem;
    margin: 0.5rem 0 0;
    font-size: 0.85rem;
    line-height: 1.25rem;

    &--success {
      color: $color-success-text;
    }

    &--error {
      color: $color-error-text;
    }
  }
}
</style>
