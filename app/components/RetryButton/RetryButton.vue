<template>
  <AppButton :variant="props.variant" size="sm">Спробувати знову</AppButton>
</template>

<script setup lang="ts">
import type { RetryButtonProps } from './RetryButton.types'

const props = withDefaults(defineProps<RetryButtonProps>(), { variant: 'danger' })
</script>
