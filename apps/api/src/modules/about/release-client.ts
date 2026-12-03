import type { ReleaseInfo } from '@finance/shared'
import { formatVersion, parseVersion } from '../../domain/version'

/**
 * Reads the newest published release of the project (016 US3, research R6). One anonymous,
 * read-only request to one allowlisted address; no credentials, no owner data, a generic
 * user agent. Pre-releases and drafts are skipped by the endpoint itself.
 */
export const RELEASE_HOST = 'https://api.github.com'
export const RELEASE_TIMEOUT_MS = 10_000
const USER_AGENT = 'Vermoegenskompass-Update-Check'
const REPOSITORY = /^[\w-]+\/[\w.-]+$/

export type ReleaseHttp = (url: string, init: RequestInit) => Promise<Response>
export const fetchRelease: ReleaseHttp = (url, init) => fetch(url, init)

/** Why a check failed; shown as a quiet note, never as an error page. */
export class ReleaseCheckError extends Error {}

/** The only address the update check may call (constitution II allowlist). */
export function releaseUrl(repository: string): string {
  if (!REPOSITORY.test(repository)) throw new ReleaseCheckError('Ungültiges Repository')
  return `${RELEASE_HOST}/repos/${repository}/releases/latest`
}

export function isAllowedReleaseUrl(url: string, repository: string): boolean {
  return REPOSITORY.test(repository) && url === releaseUrl(repository)
}

export class ReleaseClient {
  constructor(
    private readonly repository: string,
    private readonly http: ReleaseHttp = fetchRelease,
  ) {}

  async latest(): Promise<ReleaseInfo> {
    const url = releaseUrl(this.repository)
    if (!isAllowedReleaseUrl(url, this.repository)) {
      throw new ReleaseCheckError('Adresse nicht erlaubt')
    }
    let response: Response
    try {
      response = await this.http(url, {
        method: 'GET',
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(RELEASE_TIMEOUT_MS),
        redirect: 'error',
      })
    } catch (error) {
      throw new ReleaseCheckError('Versionsquelle nicht erreichbar', { cause: error })
    }
    if (response.status === 403 || response.status === 429) {
      throw new ReleaseCheckError('Zu viele Anfragen an die Versionsquelle')
    }
    if (!response.ok) throw new ReleaseCheckError(`Versionsquelle antwortet ${response.status}`)
    const body = (await response.json().catch(() => null)) as {
      tag_name?: unknown
      published_at?: unknown
      html_url?: unknown
    } | null
    const version = parseVersion(typeof body?.tag_name === 'string' ? body.tag_name : null)
    const publishedAt = typeof body?.published_at === 'string' ? body.published_at : null
    const htmlUrl = typeof body?.html_url === 'string' ? body.html_url : null
    if (!version || !publishedAt || Number.isNaN(Date.parse(publishedAt))) {
      throw new ReleaseCheckError('Keine gültige Version gefunden')
    }
    // The "Was ist neu" link must point to this project's page, never elsewhere.
    if (!htmlUrl || !htmlUrl.startsWith(`https://github.com/${this.repository}/`)) {
      throw new ReleaseCheckError('Unerwarteter Link zur Version')
    }
    return { version: formatVersion(version), publishedAt, url: htmlUrl }
  }
}
