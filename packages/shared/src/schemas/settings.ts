import { z } from 'zod'
import { PERIODS } from '../enums.js'

/** Owner preferences (014). Every field has a default, so a fresh install needs no rows. */
export const START_PAGES = ['dashboard', 'transactions', 'budget'] as const
export const COLOR_MODES = ['light', 'dark', 'system'] as const
export const DENSITIES = ['compact', 'normal'] as const
export const CHURCH_TAX_STATES = ['none', 'BY', 'BW', 'other'] as const
export const ROUNDINGS = ['cents', 'euros'] as const
export const REFRESH_MODES = ['off', 'daily', 'interval'] as const
export const AUTO_LOGOUT_MINUTES = [0, 15, 30, 60, 240] as const

/** Plain release version `MAJOR.MINOR.PATCH` (016 update check). */
export const releaseVersion = z.string().regex(/^\d+\.\d+\.\d+$/)

export const refreshSchedule = z
  .object({
    mode: z.enum(REFRESH_MODES),
    /** Local time for `daily`, HH:MM. */
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    /** Interval for `interval`, 1–24 hours. */
    hours: z.number().int().min(1).max(24),
  })
  .strict()
export type RefreshSchedule = z.infer<typeof refreshSchedule>

export const ownerSettings = z
  .object({
    startPage: z.enum(START_PAGES),
    /** Period the charts open with. */
    defaultPeriod: z.enum(PERIODS),
    colorMode: z.enum(COLOR_MODES),
    privacyMode: z.boolean(),
    density: z.enum(DENSITIES),
    assessmentDefault: z.enum(['single', 'joint']),
    churchTax: z.enum(CHURCH_TAX_STATES),
    purchasesCountAsSaved: z.boolean(),
    /** Day of month a budget month starts on (1–28). */
    budgetMonthStart: z.number().int().min(1).max(28),
    rounding: z.enum(ROUNDINGS),
    refreshSchedule,
    /** Idle minutes before logout; 0 = off. */
    autoLogoutMinutes: z.literal(AUTO_LOGOUT_MINUTES),
    archivedInSums: z.boolean(),
    /** Look for a newer published version once a day (016 US3). */
    updateCheck: z.boolean(),
    /** Version the owner hid the update hint for (016 US3). */
    updateHintDismissed: releaseVersion.nullable(),
    /** Prognose warns when the expected balance falls below this (018 US4); null = no limit. */
    forecastLowerLimitCents: z.number().int().min(0).max(100_000_000_00).nullable(),
  })
  .strict()
export type OwnerSettings = z.infer<typeof ownerSettings>

export const DEFAULT_OWNER_SETTINGS: OwnerSettings = {
  startPage: 'dashboard',
  defaultPeriod: '1Y',
  colorMode: 'system',
  privacyMode: false,
  density: 'normal',
  assessmentDefault: 'single',
  churchTax: 'none',
  purchasesCountAsSaved: true,
  budgetMonthStart: 1,
  rounding: 'cents',
  refreshSchedule: { mode: 'off', time: '06:00', hours: 6 },
  autoLogoutMinutes: 0,
  archivedInSums: false,
  updateCheck: true,
  updateHintDismissed: null,
  forecastLowerLimitCents: null,
}

/** PATCH body: any subset of the settings. */
export const ownerSettingsPatch = ownerSettings.partial()
export type OwnerSettingsPatch = z.infer<typeof ownerSettingsPatch>

/** Church tax rate on the capital-gains tax: 8 % in Bavaria and Baden-Württemberg, else 9 %. */
export const churchTaxRate = (state: OwnerSettings['churchTax']): string =>
  state === 'none' ? '0' : state === 'BY' || state === 'BW' ? '0.08' : '0.09'

/** One owner login (014 US4), `GET /api/auth/sessions`. */
export const ownerSessionDto = z.object({
  id: z.string(),
  createdAt: z.string(),
  lastSeenAt: z.string(),
  userAgent: z.string().max(200).nullable(),
  /** The session of this request. */
  current: z.boolean(),
})
export type OwnerSessionDto = z.infer<typeof ownerSessionDto>

/** `POST /api/auth/password`. */
export const passwordChangeInput = z.object({
  current: z.string().min(1).max(200),
  next: z.string().min(12, 'Mindestens 12 Zeichen').max(200),
})
export type PasswordChangeInput = z.infer<typeof passwordChangeInput>

/** `GET /api/about` (014 US4; `update` since 016). */
export const aboutDto = z.object({
  version: z.string(),
  /** Newest database migration of this build. */
  migration: z.string(),
  databaseBytes: z.number().int().nonnegative(),
  sources: z.array(
    z.object({
      source: z.string(),
      name: z.string(),
      lastSuccessAt: z.string().nullable(),
      lastError: z.string().nullable(),
    }),
  ),
  update: z.lazy(() => updateInfo),
})
export type AboutDto = z.infer<typeof aboutDto>

/** Update check result (016 US3, data-model.md); `GET /api/about` › `update`. */
export const UPDATE_STATUSES = ['off', 'unknown', 'development', 'available', 'current'] as const
export const releaseInfo = z.object({
  version: releaseVersion,
  publishedAt: z.string(),
  url: z.string().url(),
})
export type ReleaseInfo = z.infer<typeof releaseInfo>
export const updateInfo = z.object({
  status: z.enum(UPDATE_STATUSES),
  /** The last attempt failed; the shown release is the last successful one. */
  failed: z.boolean(),
  running: z.string(),
  latest: releaseInfo.nullable(),
  lastSuccessAt: z.string().nullable(),
  lastAttemptAt: z.string().nullable(),
  /** The owner hid the hint for `latest.version`. */
  hintDismissed: z.boolean(),
})
export type UpdateInfo = z.infer<typeof updateInfo>
