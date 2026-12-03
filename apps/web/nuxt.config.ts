// https://nuxt.com/docs/api/configuration/nuxt-config
import { pwaHead, pwaOptions, securityHeaders } from './app-shell.config'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },
  // The PWA module's virtual client modules do not load in component tests (Vitest).
  modules: ['@nuxt/ui', '@nuxtjs/i18n', ...(process.env.VITEST ? [] : ['@vite-pwa/nuxt'])],
  css: ['~/assets/css/main.css'],
  // Fonts come from the bundled @fontsource package (main.css), never from a font provider.
  ui: { fonts: false },
  // Short fade/slide between routes (styles in main.css, off for reduced motion).
  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    // Installable app: icons, iOS tags, window colours (016 US1).
    head: pwaHead,
  },
  // Components are referenced by file name (AccountFilter, not CommonAccountFilter).
  components: [{ path: '~/components', pathPrefix: false }],
  devServer: {
    port: 3000,
  },
  routeRules: process.env.NODE_ENV === 'production' ? { '/**': { headers: securityHeaders } } : {},
  runtimeConfig: {
    // Server-only. Override at runtime with NUXT_API_BASE_URL (containers).
    apiBaseUrl: process.env.API_BASE_URL ?? 'http://localhost:3001',
  },
  // Installable app with an app-shell-only service worker (016, see app-shell.config.ts).
  pwa: pwaOptions,
  i18n: {
    defaultLocale: 'de',
    strategy: 'no_prefix',
    locales: [{ code: 'de', language: 'de-DE', name: 'Deutsch', file: 'de.json' }],
  },
  typescript: {
    strict: true,
  },
  // Pre-bundle ECharts and vue-echarts together in dev, so both use one ECharts copy and the
  // sankey/renderer registered in utils/echarts.ts is the one vue-echarts sees (011).
  vite: {
    optimizeDeps: {
      include: [
        'echarts/core',
        'echarts/charts',
        'echarts/components',
        'echarts/renderers',
        'vue-echarts',
      ],
    },
  },
})
