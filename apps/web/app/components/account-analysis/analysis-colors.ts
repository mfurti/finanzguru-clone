/** Line colours per bank account in Analyse charts (018); the total uses the primary colour. */
export const ACCOUNT_COLORS = [
  'var(--ui-color-success-500)',
  'var(--ui-color-warning-500)',
  'var(--ui-color-info-500)',
  'var(--ui-color-error-500)',
  'var(--ui-color-neutral-500)',
] as const

export const accountColor = (index: number): string =>
  ACCOUNT_COLORS[index % ACCOUNT_COLORS.length]!
