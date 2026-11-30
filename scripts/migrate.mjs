import { runConfigurationMigrations } from '@nuxt-layers/configuration/migrations'
import { ownerPool } from '../server/utils/owner-connection.ts'
const { pool, schema, role } = ownerPool('migration')
try {
  const { rows: [identity] } = await pool.query('select current_user as role')
  if (identity.role !== role) throw new Error('Migration role mismatch')
  await runConfigurationMigrations(pool, schema, 'nl_configuration_test_runtime')
  console.log('Configuration acceptance migrations applied or already current.')
} finally { await pool.end() }
