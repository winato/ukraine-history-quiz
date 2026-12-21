import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDeleteAttemptDialog, type DeleteAttemptDialog } from './useDeleteAttemptDialog'

interface ScoredAttempt {
  readonly id: string
  readonly completedAt: string
  readonly score: number
}

const ATTEMPT: ScoredAttempt = { id: 'attempt-1', completedAt: '2026-01-15T12:00:00.000Z', score: 17 }

const mockDeleteAttempt = vi.fn()

const createDialog = (): DeleteAttemptDialog<ScoredAttempt> =>
  useDeleteAttemptDialog({
    deleteAttempt: mockDeleteAttempt,
    describeAttempt: ({ score }: ScoredAttempt): string => `${score} / 20`,
  })

describe('useDeleteAttemptDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDeleteAttempt.mockResolvedValue(undefined)
  })

  it('is closed at first, and confirming then deletes nothing', async () => {
    const { isDialogOpen, dialogMessage, confirmDelete } = createDialog()
    await confirmDelete()
    expect(isDialogOpen.value).toBe(false)
    expect(dialogMessage.value).toBe('')
    expect(mockDeleteAttempt).not.toHaveBeenCalled()
  })

  it('names the score and date of the attempt and warns that it is permanent', () => {
    const { isDialogOpen, dialogMessage, openDialog } = createDialog()
    openDialog(ATTEMPT)
    expect(isDialogOpen.value).toBe(true)
    expect(dialogMessage.value).toContain('Результат 17 / 20 від 15 січня 2026')
    expect(dialogMessage.value).toContain('назавжди')
  })

  it('closes without deleting', () => {
    const { isDialogOpen, openDialog, closeDialog } = createDialog()
    openDialog(ATTEMPT)
    closeDialog()
    expect(isDialogOpen.value).toBe(false)
    expect(mockDeleteAttempt).not.toHaveBeenCalled()
  })

  it('deletes the attempt and closes', async () => {
    const { isDialogOpen, openDialog, confirmDelete } = createDialog()
    openDialog(ATTEMPT)
    await confirmDelete()
    expect(mockDeleteAttempt).toHaveBeenCalledExactlyOnceWith({ id: 'attempt-1' })
    expect(isDialogOpen.value).toBe(false)
  })

  it('stays open with an error when the delete fails, and reopening clears it', async () => {
    mockDeleteAttempt.mockRejectedValue(new Error('Network error'))
    const { isDialogOpen, deleteErrorMessage, openDialog, closeDialog, confirmDelete } = createDialog()
    openDialog(ATTEMPT)
    await confirmDelete()
    expect(isDialogOpen.value).toBe(true)
    expect(deleteErrorMessage.value).toContain('Не вдалося видалити')

    closeDialog()
    openDialog(ATTEMPT)
    expect(deleteErrorMessage.value).toBeUndefined()
  })
})
