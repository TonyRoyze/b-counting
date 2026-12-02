import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CommandWorkspace } from '../packages/react-app/src/components/accounting/CommandWorkspace'
const organizations = [{ id: 'lions', name: 'Lions Club', accounts: [{ id: 'cash', name: 'Cash', kind: 'cash' as const }], entries: [] }]
function setup() {
  const addEntry = vi.fn().mockResolvedValue('entry')
  const onDisable = vi.fn()
  render(<CommandWorkspace organizations={organizations} loading={false} onDisable={onDisable} addOrganization={vi.fn().mockResolvedValue('new-org')} addAccount={vi.fn().mockResolvedValue('new-account')} addEntry={addEntry} upload={vi.fn()} />)
  return { user: userEvent.setup(), addEntry, onDisable }
}
async function pick(user: ReturnType<typeof userEvent.setup>, label: string) {
  const search = screen.getByRole('combobox', { name: 'Search commands' })
  await user.clear(search)
  await user.type(search, label)
  await user.keyboard('{Enter}')
}
async function fill(user: ReturnType<typeof userEvent.setup>, label: string, value: string) {
  const input = screen.getByLabelText(label)
  await user.clear(input)
  await user.type(input, value)
  await user.keyboard('{Enter}')
}
it('collects membership fees one step at a time and saves only after review', async () => {
  const { user, addEntry } = setup()
  await pick(user, 'New transaction')
  await pick(user, 'Membership fees')
  await pick(user, 'Cash')
  await fill(user, 'Amount in LKR', '2500')
  expect(screen.getByLabelText('Transaction date')).toBe(document.activeElement)
  await user.keyboard('{Enter}')
  await fill(user, 'Description', 'Annual subscription')
  await fill(user, 'Receipt number (optional)', 'R-100')
  await fill(user, 'Member name', 'Alex')
  await fill(user, 'Membership fee period', '2026/27')
  await user.click(screen.getByRole('button', { name: 'Skip attachment' }))
  expect(screen.getByRole('heading', { name: 'Review transaction' })).toBe(document.activeElement)
  expect(addEntry).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Save transaction' }))
  await waitFor(() => expect(addEntry).toHaveBeenCalledWith('lions', expect.objectContaining({ kind: 'income', amount: 250000, category: 'Membership fees', reference: 'R-100', member: 'Alex', period: '2026/27' })))
  expect(await screen.findByText('Transaction saved.')).toBeTruthy()
})
it('allows skipping category, voucher number and attachment when adding a transaction', async () => {
  const { user, addEntry } = setup()
  await pick(user, 'New transaction')
  await pick(user, 'Expense')
  await pick(user, 'Cash')
  await fill(user, 'Amount in LKR', '500')
  await user.keyboard('{Enter}')
  await fill(user, 'Description', 'Refreshments')
  await user.click(screen.getByRole('button', { name: 'Leave uncategorized' }))
  await user.click(screen.getByRole('button', { name: 'Skip voucher number' }))
  await user.click(screen.getByRole('button', { name: 'Skip attachment' }))
  expect(screen.getByRole('heading', { name: 'Review transaction' })).toBe(document.activeElement)
  await user.click(screen.getByRole('button', { name: 'Save transaction' }))
  await waitFor(() => expect(addEntry).toHaveBeenCalledWith('lions', expect.objectContaining({ kind: 'expense', amount: 50000, description: 'Refreshments', category: '', reference: '', attachment: undefined })))
})
it('validates amounts and Escape returns to previous input', async () => {
  const { user } = setup()
  await pick(user, 'New transaction'); await pick(user, 'Expense'); await pick(user, 'Cash')
  await fill(user, 'Amount in LKR', '-2')
  expect(screen.getByRole('alert').textContent).toContain('positive amount')
  await fill(user, 'Amount in LKR', '15.50')
  await user.keyboard('{Escape}')
  expect((screen.getByLabelText('Amount in LKR') as HTMLInputElement).value).toBe('15.5')
  expect(screen.getByLabelText('Amount in LKR')).toBe(document.activeElement)
})
it('keeps settings reachable to leave command-only mode', async () => {
  const { user, onDisable } = setup()
  await pick(user, 'Settings')
  await user.click(screen.getByRole('switch', { name: 'Blind mode' }))
  expect(onDisable).toHaveBeenCalledOnce()
})

it('guides a transfer and requires explicit review confirmation', async () => {
  const user = userEvent.setup(), transfer = vi.fn().mockResolvedValue('transfer')
  render(<CommandWorkspace organizations={[{ ...organizations[0], accounts: [...organizations[0].accounts, { id: 'bank', name: 'Bank', kind: 'bank' }] }]} loading={false} onDisable={vi.fn()} addOrganization={vi.fn()} addAccount={vi.fn()} addEntry={vi.fn()} upload={vi.fn()} transfer={transfer} />)
  await pick(user, 'Transfer between accounts')
  await pick(user, 'Cash')
  expect(screen.queryByRole('option', { name: 'Cash' })).toBeNull()
  await pick(user, 'Bank')
  await fill(user, 'Transfer amount in LKR', '200.25')
  await user.keyboard('{Enter}')
  await fill(user, 'Transfer reference', 'TR-1')
  await fill(user, 'Transfer description', 'Deposit cash')
  expect(screen.getByRole('heading', { name: 'Review transfer' })).toBe(document.activeElement)
  expect(transfer).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Save transfer' }))
  await waitFor(() => expect(transfer).toHaveBeenCalledWith('lions', expect.objectContaining({ fromAccountId: 'cash', toAccountId: 'bank', amount: 20025, reference: 'TR-1' })))
})

it('opens distinct details for transactions with identical descriptions and preserves missing fields', async () => {
  const user = userEvent.setup()
  const base = { accountId: 'cash', kind: 'income' as const, description: 'Registration fee received', date: '', reference: '', category: 'Registration fees', member: '', period: '' }
  render(<CommandWorkspace organizations={[{ ...organizations[0], entries: [{ ...base, id: 'first', amount: 10000, member: 'Alex' }, { ...base, id: 'second', amount: 20075, member: 'Sam' }] }]} loading={false} onDisable={vi.fn()} addOrganization={vi.fn()} addAccount={vi.fn()} addEntry={vi.fn()} upload={vi.fn()} />)
  await pick(user, 'Read recent transactions')
  expect(screen.getByRole('option', { name: 'Registration fee received · Alex', exact: true })).toBeTruthy()
  const option = screen.getByRole('option', { name: 'Registration fee received · Sam', exact: true })
  expect(option.textContent).toBe('Registration fee received · Sam')
  await user.click(option)
  expect(screen.getByRole('heading', { name: 'Transaction details' })).toBeTruthy()
  expect(screen.getByRole('option', { name: /Amount: LKR\s200\.75/ })).toBeTruthy()
  expect(screen.getByRole('option', { name: 'Member: Sam' })).toBeTruthy()
  expect(screen.getByRole('option', { name: 'Date: Not recorded' })).toBeTruthy()
  expect(screen.getByRole('option', { name: 'Reference: Not provided' })).toBeTruthy()
  expect(screen.getByRole('option', { name: 'Attachment: None' })).toBeTruthy()
  await user.keyboard('{Escape}')
  expect(screen.getByRole('heading', { name: 'Recent transactions' })).toBeTruthy()
})
it('sets and removes an opening balance on an existing account in Blind mode', async () => {
  const user = userEvent.setup(), setOpeningBalance = vi.fn().mockResolvedValue('open-1')
  const orgs = [{
    id: 'lions', name: 'Lions Club', entries: [],
    accounts: [
      { id: 'bank', name: 'Vidura', kind: 'bank' as const, openingBalance: null },
      { id: 'cash', name: 'Cash', kind: 'cash' as const, openingBalance: { entryId: 'o1', amount: 50000, date: '2026-01-01' } },
    ],
  }]
  render(<CommandWorkspace organizations={orgs} loading={false} onDisable={vi.fn()} addOrganization={vi.fn()} addAccount={vi.fn()} setOpeningBalance={setOpeningBalance} addEntry={vi.fn()} upload={vi.fn()} />)
  await pick(user, 'Set or edit opening balance')
  await pick(user, 'Vidura')
  await fill(user, 'Opening balance in LKR', '1500.50')
  await fill(user, 'Opening balance date', '2025-11-28')
  expect(screen.getByRole('heading', { name: 'Review opening balance' })).toBe(document.activeElement)
  expect(setOpeningBalance).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Save opening balance' }))
  await waitFor(() => expect(setOpeningBalance).toHaveBeenCalledWith('lions', 'bank', 150050, '2025-11-28'))
  expect(await screen.findByText('Opening balance saved.')).toBeTruthy()

  await pick(user, 'Set or edit opening balance')
  await pick(user, 'Cash')
  await fill(user, 'Opening balance in LKR', '0')
  expect(screen.getByRole('heading', { name: 'Review opening balance' })).toBe(document.activeElement)
  await user.click(screen.getByRole('button', { name: 'Remove opening balance' }))
  await waitFor(() => expect(setOpeningBalance).toHaveBeenLastCalledWith('lions', 'cash', 0, ''))
  expect(await screen.findByText('Opening balance removed.')).toBeTruthy()
})
