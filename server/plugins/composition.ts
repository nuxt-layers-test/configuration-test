import { actors, groupA, directory, tenants, governance, access } from '../utils/acceptance-fixtures'
import { ownerPool } from '../utils/owner-connection'

export default defineNitroPlugin(async (nitro) => {
  const token = process.env.CONFIGURATION_TEST_TOKEN
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new Error('Explicit synthetic acceptance token required.')
  const { pool, schema, role } = ownerPool('runtime')
  nitro.hooks.hook('close', () => pool.end())
  await composeConfiguration({
    database: { dialect: 'postgres', pool, schema, runtimeRole: role },
    directory, tenants, governance, access, platformGroupId: groupA,
    deployment: { 'site.name': 'Configuration acceptance' },
    subjectResolver: {
      async resolve(event) {
        const request = event as Parameters<typeof getRequestHeader>[0]
        if (getRequestHeader(request, 'x-configuration-test-token') !== token) return null
        const actor = getRequestHeader(request, 'x-configuration-test-actor')
        if (!actor || !Object.hasOwn(actors, actor)) return null
        return { identityId: actors[actor as keyof typeof actors], kind: 'person', assurance: { level: 'aal2', phishingResistant: true, authenticatedAt: new Date().toISOString() } }
      },
    },
  })
})
