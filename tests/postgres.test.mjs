import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ownerPool } from '../server/utils/owner-connection.ts'

test('scoped runtime identity, read-only migration metadata and cross-owner schema denial', async () => {
  const { pool, schema, role } = ownerPool('runtime')
  try {
    const { rows: [identity] } = await pool.query('select rolname, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls from pg_roles where rolname=current_user')
    assert.equal(identity.rolname, role)
    for (const key of ['rolsuper', 'rolcreatedb', 'rolcreaterole', 'rolreplication', 'rolbypassrls']) assert.equal(identity[key], false)
    assert.ok((await pool.query('select id from configuration_test.migration')).rowCount > 0)
    assert.equal((await pool.query("select has_schema_privilege(current_user, $1, 'CREATE') as permitted", [schema])).rows[0].permitted, false)
    assert.equal((await pool.query("select has_table_privilege(current_user, 'configuration_test.migration', 'DELETE') as permitted")).rows[0].permitted, false)
    const other = await pool.query("select nspname, has_schema_privilege(current_user, oid, 'USAGE') as permitted from pg_namespace where nspowner in (select oid from pg_roles where rolname like 'nl_%_migration') and nspname <> $1", [schema])
    assert.ok(other.rowCount > 0, 'A second independently provisioned owner is required for cross-owner evidence')
    for (const row of other.rows) assert.equal(row.permitted, false, row.nspname)
  } finally { await pool.end() }
})
