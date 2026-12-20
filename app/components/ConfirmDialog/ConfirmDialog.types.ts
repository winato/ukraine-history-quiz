export interface ConfirmDialogProps {
  readonly isOpen: boolean
  readonly title: string
  readonly message: string
  readonly confirmLabel?: string
  readonly cancelLabel?: string
  readonly isPending?: boolean
  readonly errorMessage?: string
}

export type ConfirmDialogEmits = {
  confirm: []
  cancel: []
}
