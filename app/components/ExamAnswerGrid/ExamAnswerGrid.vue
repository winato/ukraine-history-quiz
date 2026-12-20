<template>
  <table class="exam-answer-grid">
    <caption class="exam-answer-grid__caption">{{ props.caption }}</caption>
    <thead>
      <tr>
        <td class="exam-answer-grid__corner" />
        <th v-for="columnLabel in props.columnLabels" :key="columnLabel" scope="col" class="exam-answer-grid__column">
          {{ columnLabel }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.rowIndex">
        <th scope="row" class="exam-answer-grid__row">{{ row.label }}</th>
        <td v-for="cell in row.cells" :key="cell.columnIndex" class="exam-answer-grid__cell">
          <input
            class="exam-answer-grid__input"
            type="radio"
            :name="row.groupName"
            :checked="cell.isSelected"
            :aria-label="cell.ariaLabel"
            :disabled="props.isDisabled"
            @change="selectCell(row.rowIndex, cell.columnIndex)"
          >
        </td>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface ExamAnswerGridProps {
  readonly gridId: string
  readonly caption: string
  readonly rowLabels: ReadonlyArray<string>
  readonly columnLabels: ReadonlyArray<string>
  readonly selectedColumns: ReadonlyArray<number | null>
  readonly isDisabled: boolean
}

interface GridCellView {
  readonly columnIndex: number
  readonly isSelected: boolean
  readonly ariaLabel: string
}

interface GridRowView {
  readonly rowIndex: number
  readonly label: string
  readonly groupName: string
  readonly cells: ReadonlyArray<GridCellView>
}

const props = defineProps<ExamAnswerGridProps>()
const emit = defineEmits<{
  change: [selectedColumns: Array<number | null>]
}>()

// Like the paper answer sheet: one radio group per row, so a row holds one letter and a letter may repeat
const rows = computed((): Array<GridRowView> =>
  props.rowLabels.map((rowLabel, rowIndex) => ({
    rowIndex,
    label: rowLabel,
    groupName: `${props.gridId}-row-${rowIndex}`,
    cells: props.columnLabels.map((columnLabel, columnIndex) => ({
      columnIndex,
      isSelected: props.selectedColumns[rowIndex] === columnIndex,
      ariaLabel: `${rowLabel} — ${columnLabel}`,
    })),
  })),
)

const selectCell = (rowIndex: number, columnIndex: number): void => {
  emit(
    'change',
    props.rowLabels.map((_rowLabel, slotIndex) =>
      slotIndex === rowIndex ? columnIndex : (props.selectedColumns[slotIndex] ?? null),
    ),
  )
}
</script>

<style lang="scss" scoped>
.exam-answer-grid {
  margin: 0 auto;
  border-collapse: separate;
  border-spacing: 0.35rem;

  &__caption {
    margin-bottom: 0.4rem;
    font-size: 0.8rem;
    font-weight: 500;
    color: $color-text-secondary;
  }

  &__column,
  &__row {
    min-width: 2.25rem;
    font-size: 0.85rem;
    font-weight: 700;
    color: $color-text-body;
  }

  &__row {
    padding-right: 0.25rem;
    text-align: right;
  }

  &__cell {
    width: 2.25rem;
    height: 2.25rem;
    text-align: center;
    background: $color-surface-hover;
    border: 1.5px solid $color-border;
    border-radius: $radius-sm;

    &:has(:checked) {
      background: $color-primary-subtle;
      border-color: $color-primary;
    }
  }

  &__input {
    width: 1.1rem;
    height: 1.1rem;
    margin: 0;
    accent-color: $color-primary;
    cursor: pointer;

    &:disabled {
      cursor: not-allowed;
    }
  }
}
</style>
