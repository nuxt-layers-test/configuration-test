export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  extends: ['@nuxt-layers/theme-manager', '@nuxt-layers/configuration'],
  devtools: { enabled: false },
  devServer: { host: '127.0.0.1', port: 3108 },
  runtimeConfig: { themeManager: { mode: 'test' } },
  css: ['~/assets/css/acceptance.css'],
  app: { head: { htmlAttrs: { lang: 'en-GB' }, title: 'Configuration acceptance' } },
})
