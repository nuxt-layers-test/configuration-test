import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const baseline = readJson(join(root, 'toolchain.json'))
const manifest = readJson(join(root, 'package.json'))
const hostRequire = createRequire(join(root, 'package.json'))

function installedPackage(requireFrom, name) {
  try {
    const path = requireFrom.resolve(name + '/package.json')
    return { path, manifest: readJson(path) }
  } catch (error) {
    // Some packages intentionally do not export package.json.
    let dir = dirname(requireFrom.resolve(name))
    for (;;) {
      const path = join(dir, 'package.json')
      try {
        const pkg = readJson(path)
        if (pkg.name === name) return { path, manifest: pkg }
      } catch (readError) {
        if (readError.code !== 'ENOENT') throw readError
      }
      const parent = dirname(dir)
      if (parent === dir) throw error
      dir = parent
    }
  }
}

assert.equal(baseline.schemaVersion, 1)
assert.equal(readFileSync(join(root, '.node-version'), 'utf8').trim(), baseline.node, '.node-version drift')
assert.equal(manifest.engines.node, baseline.node, 'Node engine drift')
assert.equal(process.versions.node, baseline.node, 'Active Node version')
assert.equal(manifest.packageManager, 'pnpm@' + baseline.pnpm, 'packageManager drift')
assert.equal(manifest.engines.pnpm, baseline.pnpm, 'pnpm engine drift')
assert.equal(process.env.npm_config_user_agent?.split(' ')[0], 'pnpm/' + baseline.pnpm, 'Run using the baseline pnpm version')

for (const section of ['dependencies', 'devDependencies']) {
  for (const [name, version] of Object.entries(baseline[section])) {
    assert.equal(manifest[section]?.[name], version, name + ' declaration drift')
    assert.equal(installedPackage(hostRequire, name).manifest.version, version, name + ' installed version')
  }
}

// Follow Nuxt's dependency graph, not an accidentally hoisted copy.
const nuxtRequire = createRequire(installedPackage(hostRequire, 'nuxt').path)
const nitroRequire = createRequire(installedPackage(nuxtRequire, '@nuxt/nitro-server').path)
const viteRequire = createRequire(installedPackage(nuxtRequire, '@nuxt/vite-builder').path)
for (const name of ['vue', 'vue-router']) {
  assert.equal(installedPackage(nuxtRequire, name).manifest.version, baseline.dependencies[name], 'Nuxt ' + name + ' resolution')
}
assert.equal(installedPackage(nitroRequire, 'nitropack').manifest.version, baseline.frameworkManaged.nitropack, 'Nuxt Nitro resolution')
assert.equal(installedPackage(viteRequire, 'vite').manifest.version, baseline.frameworkManaged.vite, 'Nuxt Vite resolution')

console.log('PASS: canonical toolchain declarations, active Node/pnpm and installed host/framework resolutions.')
console.log('Corepack expected: ' + baseline.corepack + ' (verify separately with corepack --version).')
