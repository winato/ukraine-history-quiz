export interface AuthCardProps {
  readonly title: string
  readonly subtitle: string
  readonly submitLabel: string
  readonly pendingLabel: string
  readonly isSubmitting: boolean
  readonly errorMessage?: string | null
  readonly footerText: string
  readonly footerLinkLabel: string
  readonly footerLinkTo: string
}

export type AuthCardEmits = {
  submit: []
}
