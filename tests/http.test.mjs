import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

const origin = 'http://127.0.0.1:3108'
const token = process.env.CONFIGURATION_TEST_TOKEN
assert.match(token ?? '', /^[a-f0-9]{64}$/)
const groupA = '01900000-0000-7000-8000-000000000001'
const groupB = '01900000-0000-7000-8000-000000000002'
const scope = group => '/api/configuration/admin?scope=group&groupId=' + group
async function call(path, actor, body, requestOrigin = origin) {
  const headers = { 'content-type': 'application/json', origin: requestOrigin }
  if (actor) Object.assign(headers, { 'x-configuration-test-token': token, 'x-configuration-test-actor': actor })
  const response = await fetch(origin + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined })
  return { status: response.status, data: await response.json() }
}
test('public settings use actual PostgreSQL; unauthenticated and cross-tenant administration denied', async () => {
  const pub = await call('/api/configuration/public')
  assert.equal(pub.status, 200)
  assert.equal(pub.data.values['site.name'], 'Configuration acceptance')
  assert.equal((await call(scope(groupA))).status, 401)
  assert.equal((await call(scope(groupA), 'reader')).status, 403)
  assert.equal((await call(scope(groupB), 'alice')).status, 403)
  assert.equal((await call(scope(groupA), 'alice')).status, 200)
})
test('governed request, independent approval, persistence, stale digest and CSRF denial', async () => {
  const key = 'organisation.legal-name'
  const initial = await call(scope(groupA), 'alice')
  assert.equal(initial.status, 200)
  const value = 'Acceptance ' + randomUUID()
  const body = { target: { scope: 'group', groupId: groupA }, set: { [key]: value }, expected: { [key]: initial.data.digests[key] ?? null }, justification: { reasonCode: 'incorporation' } }
  assert.equal((await call('/api/configuration/changes', 'alice', body, 'http://evil.test')).status, 403)
  const requested = await call('/api/configuration/changes', 'alice', body)
  assert.equal(requested.status, 202)
  assert.equal(requested.data.status, 'awaiting')
  const { changeId, digest } = requested.data
  const decision = { changeDigest: digest, decision: 'approve' }
  const endpoint = '/api/configuration/changes/' + changeId + '/decision'
  assert.equal((await call(endpoint, 'alice', decision)).status, 409)
  assert.equal((await call(endpoint, 'outsider', decision)).status, 403)
  const approved = await call(endpoint, 'bob', decision)
  assert.equal(approved.status, 200)
  assert.equal(approved.data.status, 'applied')
  const actual = await call(scope(groupA), 'alice')
  assert.equal(actual.data.values[key], value)
  const revision = actual.data.inForce.revisions[key]
  assert.equal(revision.definitionOwner, 'configuration')
  assert.equal(revision.definitionVersion, 1)
  assert.equal(revision.revision, changeId)
  assert.equal(revision.qualification, 'recorded')
  assert.ok(Number.isFinite(Date.parse(revision.effectiveAt)))
  assert.equal(approved.data.definitions[key].version, 1)
  assert.equal((await call('/api/configuration/changes', 'alice', body)).status, 409)
  const history = await call('/api/configuration/history?scope=group&groupId=' + groupA, 'alice')
  assert.equal(history.status, 200)
  assert.ok(history.data.some(entry => entry.changeId === changeId && entry.next === value && entry.nextDefinition?.version === 1 && entry.nextDefinition?.owner === 'configuration' && entry.appliedAt === revision.effectiveAt))
})

test('rollback is independently approved, preserves history and refuses stale revision or foreign scope', async () => {
  const key = 'organisation.legal-name'
  const initial = await call(scope(groupA), 'alice')
  const target = { scope: 'group', groupId: groupA }
  async function applyValue(value) {
    const view = await call(scope(groupA), 'alice')
    const change = await call('/api/configuration/changes', 'alice', { target, set: { [key]: value }, expected: { [key]: view.data.digests[key] ?? null }, justification: { reasonCode: 'update' } })
    assert.equal(change.status, 202)
    const approved = await call('/api/configuration/changes/' + change.data.changeId + '/decision', 'bob', { changeDigest: change.data.digest, decision: 'approve' })
    assert.equal(approved.data.status, 'applied')
    return approved.data
  }
  const firstValue = 'Prior ' + randomUUID()
  await applyValue(firstValue)
  const second = await applyValue('Replacement ' + randomUUID())
  const view = await call(scope(groupA), 'alice')
  const body = { target, set: { [key]: firstValue }, expected: { [key]: view.data.digests[key] }, transition: { kind: 'rollback', key, expectedRevision: second.changeId, historyChangeId: second.changeId }, justification: { reasonCode: 'correction' } }
  const stale = await call('/api/configuration/changes', 'alice', { ...body, transition: { ...body.transition, expectedRevision: initial.data.storedRevisions?.[key] ?? null } })
  assert.equal(stale.status, 409)
  const foreign = await call('/api/configuration/changes', 'alice', { ...body, target: { scope: 'group', groupId: groupB } })
  assert.equal(foreign.status, 403)
  const rollback = await call('/api/configuration/changes', 'alice', body)
  assert.equal(rollback.status, 202)
  assert.equal(rollback.data.status, 'awaiting')
  assert.deepEqual(rollback.data.transition, body.transition)
  const approved = await call('/api/configuration/changes/' + rollback.data.changeId + '/decision', 'bob', { changeDigest: rollback.data.digest, decision: 'approve' })
  assert.equal(approved.data.status, 'applied')
  const after = await call(scope(groupA), 'alice')
  assert.equal(after.data.values[key], firstValue)
  assert.equal(after.data.storedRevisions[key], rollback.data.changeId)
  const history = await call('/api/configuration/history?scope=group&groupId=' + groupA, 'alice')
  assert.ok(history.data.some(entry => entry.changeId === second.changeId))
  assert.ok(history.data.some(entry => entry.changeId === rollback.data.changeId && entry.transition?.kind === 'rollback'))
})
