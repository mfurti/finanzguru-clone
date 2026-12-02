import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The repository is public (constitution III): the deployment files may only hold placeholders.
 * Real addresses, MACs, domains and server paths live in the server's `.env`.
 */
const DEPLOY = join(__dirname, '../../../../deploy')
const files = readdirSync(DEPLOY, { withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => ({ name: entry.name, text: readFileSync(join(DEPLOY, entry.name), 'utf8') }))

/** Loopback, any-address and the documentation ranges (RFC 5737). */
const ALLOWED_IP = /^(?:127\.0\.0\.1|0\.0\.0\.0|192\.0\.2\.\d+|198\.51\.100\.\d+|203\.0\.113\.\d+)$/
const ALLOWED_DOMAINS = new Set([
  'example.com',
  'finance.example.com',
  'ghcr.io',
  'github.com',
  'enablebanking.com',
  'scalable.capital',
])

describe('deploy/ holds no private values (015 T005)', () => {
  it('finds the deployment files', () => {
    expect(files.map((file) => file.name)).toEqual(
      expect.arrayContaining(['compose.yaml', '.env.example']),
    )
  })

  it.each(files)('$name: no real IPv4 address', ({ text }) => {
    const found = [...text.matchAll(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/g)].map((m) => m[1]!)
    expect(found.filter((ip) => !ALLOWED_IP.test(ip))).toEqual([])
  })

  it.each(files)('$name: no MAC address', ({ text }) => {
    expect(text.match(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/gi) ?? []).toEqual([])
  })

  it.each(files)('$name: only placeholder or public service domains', ({ text }) => {
    const found = [
      ...text.matchAll(
        /\b((?:[a-z0-9-]+\.)+(?:de|com|net|org|io|eu|dev|app|capital|home|lan))\b/gi,
      ),
    ].map((m) => m[1]!.toLowerCase())
    expect(found.filter((domain) => !ALLOWED_DOMAINS.has(domain))).toEqual([])
  })

  it.each(files)('$name: no host paths of a server', ({ text }) => {
    expect(text.match(/(?:^|[\s:='"])\/(?:root|mnt|home|srv|opt|var\/lib)\//gm) ?? []).toEqual([])
  })
})
