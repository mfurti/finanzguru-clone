// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APPLE_TOUCH_ICON, FAVICON, PWA_ICONS } from '../app-shell.config'

const publicDir = join(__dirname, '../public')

/** PNG width and height from the IHDR chunk. */
function pngSize(file: string): string {
  const bytes = readFileSync(join(publicDir, file))
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`
}

describe('app icons (016 T004)', () => {
  it('every manifest icon exists with the declared size', () => {
    for (const icon of PWA_ICONS) {
      expect(existsSync(join(publicDir, icon.src)), icon.src).toBe(true)
      expect(pngSize(icon.src), icon.src).toBe(icon.sizes)
    }
  })

  it('has a maskable icon, the iOS touch icon and a favicon', () => {
    expect(PWA_ICONS.some((icon) => 'purpose' in icon && icon.purpose === 'maskable')).toBe(true)
    expect(pngSize(APPLE_TOUCH_ICON)).toBe('180x180')
    expect(existsSync(join(publicDir, FAVICON))).toBe(true)
  })

  it('the icon source is the own SVG, not a brand file', () => {
    const svg = readFileSync(join(publicDir, 'icon.svg'), 'utf8')
    expect(svg).toContain('Vermögenskompass app icon')
  })
})
