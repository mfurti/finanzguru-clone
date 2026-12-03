import type { ReleaseInfo, UpdateInfo } from '@finance/shared'

/** A plain release version (016 US3). */
export interface Version {
  major: number
  minor: number
  patch: number
}

const PLAIN = /^v?(\d+)\.(\d+)\.(\d+)$/

/**
 * `MAJOR.MINOR.PATCH` with an optional leading `v`; anything else (pre-releases, build
 * metadata, `sha-…`, empty) is not a release version and gives `null`.
 */
export function parseVersion(value: string | null | undefined): Version | null {
  const match = PLAIN.exec((value ?? '').trim())
  if (!match) return null
  const [major, minor, patch] = match.slice(1).map(Number) as [number, number, number]
  return { major, minor, patch }
}

/** The version as `MAJOR.MINOR.PATCH`, without a leading `v`. */
export function formatVersion(version: Version): string {
  return `${version.major}.${version.minor}.${version.patch}`
}

/** Negative when `a` is older than `b`, 0 when equal, positive when newer. */
export function compareVersions(a: Version, b: Version): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch
}

/** Stored result of the update check (data-model.md › Update check state). */
export interface UpdateCheckState {
  lastAttemptAt: string | null
  lastSuccessAt: string | null
  outcome: 'ok' | 'failed' | 'never'
  release: ReleaseInfo | null
}

export const EMPTY_UPDATE_STATE: UpdateCheckState = {
  lastAttemptAt: null,
  lastSuccessAt: null,
  outcome: 'never',
  release: null,
}

/**
 * What Über die App shows (data-model.md, order matters): off → unknown → development →
 * available → current. A local build (`0.0.0` or no plain version) never reports an update.
 */
export function updateInfo(input: {
  enabled: boolean
  dismissed: string | null
  running: string
  state: UpdateCheckState
}): UpdateInfo {
  const { enabled, dismissed, running, state } = input
  const latest = state.release
  const runningVersion = parseVersion(running)
  const latestVersion = parseVersion(latest?.version)
  const status: UpdateInfo['status'] = !enabled
    ? 'off'
    : !latest || !latestVersion
      ? 'unknown'
      : !runningVersion || formatVersion(runningVersion) === '0.0.0'
        ? 'development'
        : compareVersions(latestVersion, runningVersion) > 0
          ? 'available'
          : 'current'
  return {
    status,
    failed: enabled && state.outcome === 'failed',
    running,
    latest,
    lastSuccessAt: state.lastSuccessAt,
    lastAttemptAt: state.lastAttemptAt,
    hintDismissed: !!latest && dismissed === latest.version,
  }
}
