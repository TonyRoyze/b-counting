/// <reference types="vite/client" />
import { expect, test } from 'vitest'
import { convexTest } from 'convex-test'
import schema from './schema'
import aggregateTest from '@convex-dev/aggregate/test'
import { registerAuth, signedIn } from '../tests/convexAuth'
import { api } from './_generated/api'
const modules = import.meta.glob('./**/*.ts')
test('separates workspaces and accounts, saves fees, rejects duplicate receipts', async () => {
  const root = convexTest(schema, modules)
  registerAuth(root)
  const { client: t } = await signedIn(root)
  aggregateTest.register(root)
  const owner = 'a'.repeat(64), stranger = 'b'.repeat(64)
  await t.mutation(api.workspaces.claimLegacy, { legacyKey: owner })
  const organizationId = await t.mutation(api.accounting.createOrganization, { owner, name: 'Lions Club' })
  const accountId = await t.mutation(api.accounting.createAccount, { owner, organizationId, name: 'Bank', kind: 'bank' })
  const entry = { owner, organizationId, accountId, kind: 'income' as const, amount: 250000, description: 'Annual membership', date: '2026-11-15', category: 'Membership fees', reference: 'R001', member: 'Test Member', period: '2026/27' }
  await t.mutation(api.accounting.createEntry, entry)
  expect((await t.query(api.accounting.list, { owner }))[0].entries[0].amount).toBe(250000)
  await expect(t.query(api.accounting.list, { owner: stranger })).rejects.toThrow('Organization not found')
  await expect(t.mutation(api.accounting.createEntry, { ...entry, owner: stranger })).rejects.toThrow('Organization not found')
  await expect(t.mutation(api.accounting.createEntry, entry)).rejects.toThrow('already exists')
  const other = await t.mutation(api.accounting.createOrganization, { owner, name: 'Other' })
  await expect(t.mutation(api.accounting.createEntry, { ...entry, organizationId: other })).rejects.toThrow('Invalid account')
  await expect(t.mutation(api.accounting.createEntry, { ...entry, reference: 'R002', amount: -1 })).rejects.toThrow('Invalid amount')
  await expect(t.mutation(api.accounting.createEntry, { ...entry, reference: 'R002', member: '' })).rejects.toThrow('Membership fees need')
  await t.mutation(api.accounting.createEntry, { owner, organizationId, accountId, kind: 'expense', amount: 1500, description: 'Tea', date: '2026-11-16', category: '', reference: '', member: '', period: '' })
  await t.mutation(api.accounting.createEntry, { owner, organizationId, accountId, kind: 'expense', amount: 2500, description: 'Snacks', date: '2026-11-17', member: '', period: '' })
  const entries = (await t.query(api.accounting.list, { owner }))[0].entries
  expect(entries.filter(item => item.reference === '' && item.category === '' && item.attachment === undefined)).toHaveLength(2)
})
