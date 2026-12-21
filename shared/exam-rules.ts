// No Zod here: the client imports these, and the contract next door would pull Zod into its bundle

/** Option letters as printed in НМТ papers (Ґ is never used). */
export const OPTION_LETTERS: ReadonlyArray<string> = ['А', 'Б', 'В', 'Г', 'Д']

/** Matching (items 1–4) and ordering (positions 1–4) answers always have four slots. */
export const EXAM_ANSWER_SLOT_COUNT = 4

/** Tasks 28–30: at most three of the seven options can be marked. */
export const EXAM_MULTIPLE_MAX_MARKED = 3
