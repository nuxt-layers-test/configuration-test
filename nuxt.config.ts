export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  extends: ['@nuxt-layers/theme-manager', '@nuxt-layers/configuration', '@nuxt-layers/ui'],
  devtools: { enabled: false },
  devServer: { host: '127.0.0.1', port: 3108 },
  // Keep the synthetic test session on browser HTTP requests, not internal SSR fetches.
  routeRules: { '/configuration': { ssr: false }, '/configuration/**': { ssr: false } },
  // Nuxt's serial builders add the legacy option after assembling Vite configuration.
  // Vite's mutable config hook runs before resolution and deprecation diagnostics.
  vite: {
    plugins: [{
      name: 'test-host-css-sourcemap-compatibility',
      enforce: 'pre',
      config(config) {
        const legacy = config.css?.devSourcemap
        if (legacy === undefined || !config.css) return
        delete config.css.devSourcemap
        const dev = config.dev ??= {}
        const previous = dev.sourcemap
        dev.sourcemap = typeof previous === 'boolean'
          ? { js: previous, css: previous }
          : { ...previous, css: previous?.css ?? legacy }
      },
    }],
  },
  // The Node-only acceptance host supports BigInt in server bundles.
  nitro: { esbuild: { options: { target: 'es2022' } } },
  runtimeConfig: { themeManager: { mode: 'test' } },
  css: ['~/assets/css/acceptance.css'],
  app: { head: { htmlAttrs: { lang: 'en-GB' }, title: 'Configuration acceptance' } },
})
