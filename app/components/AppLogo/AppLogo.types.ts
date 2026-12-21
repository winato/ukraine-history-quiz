import type { ROUTES } from '~/utils/routes'

export interface AppLogoProps {
  /** Below 600px shows only the flag; screen readers still get the brand name. */
  readonly isCompactOnPhone?: boolean
}

export type AppLogoTarget = typeof ROUTES.landing | typeof ROUTES.dashboard
