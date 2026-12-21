import type { AppHeaderProps } from '~/components/AppHeader/AppHeader.types'

export interface AppPageProps extends AppHeaderProps {
  /** Page name or progress text on the right of the header. */
  readonly headerLabel?: string
}
