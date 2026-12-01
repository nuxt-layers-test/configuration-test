export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  extends: ['@nuxt-layers/theme-manager', '@nuxt-layers/configuration'],
  devtools: { enabled: false },
  devServer: { host: '127.0.0.1', port: 3108 },
  // Keep the synthetic test session on browser HTTP requests, not internal SSR fetches.
  routeRules: { '/configuration': { ssr: false }, '/configuration/**': { ssr: false } },
  // Nuxt's serial Vite builders still emit the legacy CSS sourcemap option.
  hooks: {
    'vite:extendConfig'(config) {
      const legacy = config.css?.devSourcemap
      if (legacy === undefined || !config.css) return
      delete config.css.devSourcemap
      const dev = config.dev ??= {}
      const previous = (dev as { sourcemap?: boolean | { js?: boolean, css?: boolean } }).sourcemap
      Object.assign(dev, { sourcemap: typeof previous === 'boolean' ? { js: previous, css: previous } : { ...previous, css: previous?.css ?? legacy } })
    },
  },
  runtimeConfig: { themeManager: { mode: 'test' } },
  css: ['~/assets/css/acceptance.css'],
  app: { head: { htmlAttrs: { lang: 'en-GB' }, title: 'Configuration acceptance' } },
})
