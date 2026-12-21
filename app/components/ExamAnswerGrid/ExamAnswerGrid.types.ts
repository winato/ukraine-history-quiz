export interface ExamAnswerGridProps {
  /** Unique per task: names the radio groups. */
  readonly gridId: string
  readonly caption: string
  /** Rows: matching items 1–4, or ordering positions 1–4. */
  readonly rowLabels: ReadonlyArray<string>
  /** Columns: option letters А–Д (matching) or event letters А–Г (ordering). */
  readonly columnLabels: ReadonlyArray<string>
  /** Picked column per row; `null` for an empty row. */
  readonly selectedColumns: ReadonlyArray<number | null>
  readonly isDisabled: boolean
}

export type ExamAnswerGridEmits = {
  change: [selectedColumns: Array<number | null>]
}

export interface GridCellView {
  readonly columnIndex: number
  readonly isSelected: boolean
  readonly ariaLabel: string
}

export interface GridRowView {
  readonly rowIndex: number
  readonly label: string
  readonly groupName: string
  readonly cells: ReadonlyArray<GridCellView>
}
