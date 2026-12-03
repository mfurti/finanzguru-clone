// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { externalLink, isExternalUrl } from '../app/utils/external-link'

const origin = 'https://app.example.com'

describe('external links (016 FR-003)', () => {
  it('opens other hosts in a new tab without opener', () => {
    expect(externalLink('https://login.broker.example/authorize?x=1', origin)).toEqual({
      href: 'https://login.broker.example/authorize?x=1',
      target: '_blank',
      rel: 'noopener noreferrer',
    })
  })

  it('keeps links on this host in the app', () => {
    expect(externalLink('/api/backup', origin)).toEqual({ href: '/api/backup' })
    expect(externalLink('https://app.example.com/settings', origin)).toEqual({
      href: 'https://app.example.com/settings',
    })
  })

  it('treats another port or scheme as another host', () => {
    expect(isExternalUrl('http://app.example.com/', origin)).toBe(true)
    expect(isExternalUrl('https://app.example.com:8443/', origin)).toBe(true)
  })
})
