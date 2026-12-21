import { computed, ref, shallowRef } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { formatDate } from '~/utils/format'

interface DeletableAttempt {
  readonly id: string
  readonly completedAt: string
}

export interface DeleteAttemptDialogOptions<Attempt extends DeletableAttempt> {
  /** The delete mutation's `mutateAsync`. */
  readonly deleteAttempt: (variables: { readonly id: string }) => Promise<unknown>
  /** The attempt's score as named in the dialog, e.g. `17 / 20`. */
  readonly describeAttempt: (attempt: Attempt) => string
}

export interface DeleteAttemptDialog<Attempt extends DeletableAttempt> {
  readonly isDialogOpen: ComputedRef<boolean>
  readonly dialogMessage: ComputedRef<string>
  readonly deleteErrorMessage: Readonly<Ref<string | undefined>>
  readonly openDialog: (attempt: Attempt) => void
  readonly closeDialog: () => void
  readonly confirmDelete: () => Promise<void>
}

/** State of the "delete this result?" dialog on the quiz and exam history pages: closes once deleted. */
export const useDeleteAttemptDialog = <Attempt extends DeletableAttempt>({
  deleteAttempt,
  describeAttempt,
}: DeleteAttemptDialogOptions<Attempt>): DeleteAttemptDialog<Attempt> => {
  const attemptPendingDelete = shallowRef<Attempt | null>(null)
  const deleteErrorMessage = ref<string | undefined>(undefined)

  const dialogMessage = computed((): string => {
    const attempt = attemptPendingDelete.value
    if (!attempt) return ''
    return `Результат ${describeAttempt(attempt)} від ${formatDate(attempt.completedAt)} буде видалено назавжди. Цю дію неможливо скасувати.`
  })

  const openDialog = (attempt: Attempt): void => {
    deleteErrorMessage.value = undefined
    attemptPendingDelete.value = attempt
  }

  const closeDialog = (): void => {
    attemptPendingDelete.value = null
  }

  const confirmDelete = async (): Promise<void> => {
    const attempt = attemptPendingDelete.value
    if (!attempt) return

    try {
      await deleteAttempt({ id: attempt.id })
      closeDialog()
    } catch {
      deleteErrorMessage.value = 'Не вдалося видалити результат. Спробуйте ще раз.'
    }
  }

  return {
    isDialogOpen: computed((): boolean => attemptPendingDelete.value !== null),
    dialogMessage,
    deleteErrorMessage,
    openDialog,
    closeDialog,
    confirmDelete,
  }
}
