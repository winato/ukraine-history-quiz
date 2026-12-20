export type FormFieldType = 'email' | 'password' | 'text'

export interface FormFieldProps {
  readonly id: string
  readonly label: string
  readonly type?: FormFieldType
  readonly placeholder?: string
  readonly autocomplete?: string
  readonly minlength?: number
}
