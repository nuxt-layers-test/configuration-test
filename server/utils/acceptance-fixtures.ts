import type { ConfigurationAccessDecision, ConfigurationDirectory, ConfigurationGovernance, ConfigurationTenants } from '@nuxt-layers/configuration/contracts'

const id = (n: number) => `01900000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`
export const groupA = id(1), groupB = id(2), tenantA = id(3), tenantB = id(4)
export const actors = { alice: id(5), bob: id(6), reader: id(7), outsider: id(8) }
const groups = new Map([[groupA, tenantA], [groupB, tenantB]])
const memberGroup = (actor: string) => actor === actors.outsider ? groupB : [actors.alice, actors.bob, actors.reader].includes(actor) ? groupA : undefined
const manages = (actor: string, group: string) => group === groupA && [actors.alice, actors.bob].includes(actor) || group === groupB && actor === actors.outsider
const facts = (groupId: string) => {
  const tenantId = groups.get(groupId)
  return tenantId ? { groupId, tenantId, kind: 'standard' as const, state: 'active' as const, lineage: [groupId] } : null
}
export const directory: ConfigurationDirectory = {
  describeGroup: async groupId => facts(groupId),
  describeActor: async identityId => {
    const groupId = memberGroup(identityId)
    return groupId ? { identityId, kind: 'person', personalGroupId: null, memberships: [{ groupId, tenantId: groups.get(groupId)! }] } : null
  },
}
export const tenants: ConfigurationTenants = {
  describeTenant: async tenantId => [tenantA, tenantB].includes(tenantId) ? { tenantId, state: 'active' } : null,
}
export const governance: ConfigurationGovernance = {
  describeGroup: async ({ groupId }) => {
    const group = facts(groupId)
    return group ? { ...group, parentId: null, rootId: groupId, approvalsRequired: { low: 0, medium: 0, high: 1, critical: 1 }, referenceRequired: false, safetyPeriods: { publishedDelayHighHours: 72, publishedDelayCriticalHours: 168, approvalExpiryDays: 7 }, recoveryHoldEndsAt: null, controlledIdentityIds: [] } : null
  },
  isOwner: async () => false,
  countOwners: async () => 0,
}
export const access: ConfigurationAccessDecision = {
  allows: async ({ identityId, permission, groupId }) => permission === 'configuration.group-settings:manage' ? manages(identityId, groupId) : permission === 'configuration.settings:view' && manages(identityId, groupId),
  countQualifying: async ({ permission, groupId, excluding }) => permission === 'configuration.group-settings:manage' ? Object.values(actors).filter(actor => manages(actor, groupId) && !excluding.includes(actor)).length : 0,
  riskOf: async permission => permission === 'configuration.group-settings:manage' ? 'medium' : 'low',
}
