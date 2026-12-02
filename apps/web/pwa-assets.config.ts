import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

/**
 * App icons for the installable app (016 T004): every size the manifest and iOS need, generated
 * from the own `public/icon.svg`. Run `pnpm --filter web icons` after changing the SVG and commit
 * the generated files.
 */
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#4f46e5' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#4f46e5' } },
  },
  images: ['public/icon.svg'],
})
