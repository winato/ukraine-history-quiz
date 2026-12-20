<template>
  <div class="form-field">
    <label :for="props.id" class="form-field__label">{{ props.label }}</label>
    <input
      :id="props.id"
      v-model="fieldValue"
      :type="props.type"
      :autocomplete="props.autocomplete"
      :minlength="props.minlength"
      :placeholder="props.placeholder"
      required
      class="form-field__input"
    />
  </div>
</template>

<script setup lang="ts">
import type { FormFieldType } from './FormField.types'

interface FormFieldProps {
  readonly id: string
  readonly label: string
  readonly type?: FormFieldType
  readonly placeholder?: string
  readonly autocomplete?: string
  readonly minlength?: number
}

const props = withDefaults(defineProps<FormFieldProps>(), { type: 'text' })
const fieldValue = defineModel<string>({ required: true })
</script>

<style lang="scss" scoped>
.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;

  &__label {
    font-size: 0.85rem;
    font-weight: 500;
    color: $color-text-body;
  }

  &__input {
    padding: 0.65rem 0.875rem;
    font-family: $font-primary;
    font-size: 0.9rem;
    color: $color-text-primary;
    background: $color-surface;
    border: 1.5px solid $color-border;
    border-radius: $radius-md;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;

    &::placeholder {
      color: $color-text-muted;
    }

    &:focus {
      border-color: $color-primary-light;
      box-shadow: $shadow-focus;
    }
  }
}
</style>
