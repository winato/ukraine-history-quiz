<template>
  <div class="exam-task-stem">
    <template v-for="(block, blockIndex) in props.blocks" :key="blockIndex">
      <p v-if="block.kind === 'text'" class="exam-task-stem__text">{{ block.text }}</p>
      <blockquote v-else-if="block.kind === 'quote'" class="exam-task-stem__quote">{{ block.text }}</blockquote>
      <ExamImage v-else :image="block.image" />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ExamStemBlock } from '~/api/generated/model'

interface ExamTaskStemProps {
  readonly blocks: ReadonlyArray<ExamStemBlock>
}

const props = defineProps<ExamTaskStemProps>()
</script>

<style lang="scss" scoped>
.exam-task-stem {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;

  &__text {
    margin: 0;
    font-size: 1rem;
    font-weight: 500;
    line-height: 1.6;
    white-space: pre-line;
    color: $color-text-primary;
  }

  &__quote {
    margin: 0;
    padding: 0.75rem 1rem;
    font-size: 0.9rem;
    font-style: italic;
    line-height: 1.6;
    white-space: pre-line;
    color: $color-text-body;
    background: $color-surface-hover;
    border-left: 3px solid $color-primary-border;
    border-radius: 0 $radius-sm $radius-sm 0;
  }
}
</style>
