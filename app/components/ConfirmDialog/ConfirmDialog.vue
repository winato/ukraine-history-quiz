<template>
  <Teleport to="body">
    <div
      v-if="props.isOpen"
      class="confirm-dialog"
      @click.self="handleCancel"
      @keydown.esc="handleCancel"
    >
      <div
        ref="panelRef"
        class="confirm-dialog__panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        tabindex="-1"
      >
        <h3 id="confirm-dialog-title" class="confirm-dialog__title">{{ props.title }}</h3>
        <p id="confirm-dialog-message" class="confirm-dialog__message">{{ props.message }}</p>
        <p v-if="props.errorMessage" class="confirm-dialog__error" role="alert">
          {{ props.errorMessage }}
        </p>
        <div class="confirm-dialog__actions">
          <button
            type="button"
            class="confirm-dialog__btn confirm-dialog__btn--cancel"
            :disabled="props.isPending"
            @click="handleCancel"
          >
            {{ props.cancelLabel ?? 'Скасувати' }}
          </button>
          <button
            type="button"
            class="confirm-dialog__btn confirm-dialog__btn--danger"
            :disabled="props.isPending"
            @click="emit('confirm')"
          >
            {{ props.confirmLabel ?? 'Підтвердити' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

interface ConfirmDialogProps {
  readonly isOpen: boolean
  readonly title: string
  readonly message: string
  readonly confirmLabel?: string
  readonly cancelLabel?: string
  readonly isPending?: boolean
  readonly errorMessage?: string
}

const props = defineProps<ConfirmDialogProps>()
const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const panelRef = ref<HTMLElement | null>(null)

// Moving focus into the panel lets Esc reach the keydown handler and keeps screen readers in the dialog
watch(
  () => props.isOpen,
  async (isOpen: boolean) => {
    if (!isOpen) return
    await nextTick()
    panelRef.value?.focus()
  },
)

const handleCancel = (): void => {
  // A delete request cannot be aborted once sent, so closing mid-request would hide its outcome
  if (props.isPending) return
  emit('cancel')
}
</script>

<style lang="scss" scoped>
.confirm-dialog {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 1.5rem;
  background: rgba(17, 24, 39, 0.45);
  backdrop-filter: blur(2px);

  &__panel {
    width: 100%;
    max-width: 420px;
    padding: 1.75rem;
    background: $color-surface;
    border-radius: 1rem;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
    outline: none;
  }

  &__title {
    margin: 0 0 0.75rem;
    font-size: 1.15rem;
    font-weight: 700;
    color: $color-text-primary;
  }

  &__message {
    margin: 0 0 1.5rem;
    font-size: 0.9rem;
    line-height: 1.5;
    color: $color-text-subtle;
  }

  &__error {
    margin: -0.75rem 0 1.25rem;
    padding: 0.6rem 0.8rem;
    font-size: 0.85rem;
    color: $color-error-text;
    background: $color-error-bg;
    border-radius: $radius-sm;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
  }

  &__btn {
    padding: 0.6rem 1.2rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    font-weight: 500;
    border-radius: $radius-md;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;

    &:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    &--cancel {
      color: $color-text-body;
      background: $color-surface;
      border: 1.5px solid $color-border;

      &:hover:not(:disabled) {
        background: $color-surface-hover;
        border-color: $color-border-dark;
      }
    }

    &--danger {
      color: $color-surface;
      background: $color-error;
      border: 1.5px solid $color-error;

      &:hover:not(:disabled) {
        background: $color-error-text;
        border-color: $color-error-text;
      }
    }
  }
}
</style>
