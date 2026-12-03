import { describe, expect, it, vi } from 'vitest'
import {
  ReleaseCheckError,
  ReleaseClient,
  isAllowedReleaseUrl,
  releaseUrl,
  type ReleaseHttp,
} from '../../src/modules/about/release-client'

const REPO = 'owner/project'
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const release = {
  tag_name: 'v0.16.1',
  published_at: '2026-12-10T18:00:00Z',
  html_url: 'https://github.com/owner/project/releases/tag/v0.16.1',
  body: 'notes',
}

describe('release client (016 T012)', () => {
  it('calls only the allowlisted latest-release address, anonymously', async () => {
    const http = vi.fn<ReleaseHttp>().mockResolvedValue(json(200, release))
    const result = await new ReleaseClient(REPO, http).latest()
    expect(result).toEqual({
      version: '0.16.1',
      publishedAt: '2026-12-10T18:00:00Z',
      url: 'https://github.com/owner/project/releases/tag/v0.16.1',
    })
    expect(http).toHaveBeenCalledTimes(1)
    const [url, init] = http.mock.calls[0]!
    expect(url).toBe('https://api.github.com/repos/owner/project/releases/latest')
    const headers = init.headers as Record<string, string>
    expect(headers['User-Agent']).toBe('Vermoegenskompass-Update-Check')
    expect(Object.keys(headers).map((key) => key.toLowerCase())).not.toContain('authorization')
    expect(init.method).toBe('GET')
  })

  it('refuses another repository shape or address', () => {
    expect(() => releaseUrl('owner/project/../x')).toThrow(ReleaseCheckError)
    expect(() => releaseUrl('https://evil.example/x')).toThrow(ReleaseCheckError)
    expect(
      isAllowedReleaseUrl('https://evil.example/repos/owner/project/releases/latest', REPO),
    ).toBe(false)
  })

  it.each([
    ['not found', json(404, {}), /404/],
    ['rate limit', json(403, {}), /Zu viele Anfragen/],
    [
      'pre-release tag',
      json(200, { ...release, tag_name: 'v0.17.0-rc.1' }),
      /Keine gültige Version/,
    ],
    [
      'foreign link',
      json(200, { ...release, html_url: 'https://evil.example/x' }),
      /Unerwarteter Link/,
    ],
  ])('fails quietly on %s', async (_name, response, message) => {
    const http = vi.fn<ReleaseHttp>().mockResolvedValue(response)
    await expect(new ReleaseClient(REPO, http).latest()).rejects.toThrow(message)
  })

  it('maps network errors and timeouts to an unreachable source', async () => {
    const http = vi.fn<ReleaseHttp>().mockRejectedValue(new DOMException('timeout', 'TimeoutError'))
    await expect(new ReleaseClient(REPO, http).latest()).rejects.toThrow(
      /Versionsquelle nicht erreichbar/,
    )
  })
})
