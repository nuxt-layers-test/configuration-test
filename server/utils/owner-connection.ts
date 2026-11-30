import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'

export function ownerPool(role: 'runtime' | 'migration') {
  const root = process.env.LOCALAPPDATA
  if (!root) throw new Error('Protected Docker Desktop owner configuration required.')
  const owner = 'configuration_test'
  const c = JSON.parse(readFileSync(join(root, 'NuxtLayers', 'development', 'owners', owner, role + '.json'), 'utf8'))
  if (c.schema !== owner || c.user !== 'nl_' + owner + '_' + role || c.host !== '127.0.0.1' || c.port !== 5432 || c.database !== 'nuxt_layers' || !/^[a-f0-9]{64}$/.test(c.password)) {
    throw new Error('Invalid Configuration acceptance owner connection.')
  }
  return { schema: owner, role: c.user as string, pool: new pg.Pool({ host: c.host, port: c.port, database: c.database, user: c.user, password: c.password, connectionTimeoutMillis: 5000, max: 4 }) }
}
