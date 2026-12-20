export interface RegisterForm {
  email: string
  password: string
  confirmPassword: string
}

export interface ServerErrorPayload {
  readonly message: string
}
