import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { CreateWorkspaceItemDialog } from '../packages/react-app/src/components/accounting/CreateWorkspaceItemDialog'
import { OpeningBalanceDialog } from '../packages/react-app/src/components/accounting/OpeningBalanceDialog'
import { TransferDialog } from '../packages/react-app/src/components/accounting/TransferDialog'

test('creates an account with an exact signed opening balance', async () => {
  const user = userEvent.setup(), create = vi.fn().mockResolvedValue(undefined)
  render(<CreateWorkspaceItemDialog kind="account" names={[]} onClose={vi.fn()} onCreate={create} />)
  await user.type(screen.getByLabelText('Account name'), 'Overdraft')
  await user.type(screen.getByLabelText('Opening balance · LKR'), '-12.34')
  const date = screen.getByLabelText('Opening balance date')
  await user.clear(date); await user.type(date, '2026-01-01')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() => expect(create).toHaveBeenCalledWith('Overdraft', 'cash', -1234, '2026-01-01'))
})
test('transfers exact amounts, rejects same-account selection and retains failed input', async () => {
  const user = userEvent.setup(), create = vi.fn().mockRejectedValueOnce(new Error('Duplicate transfer reference')).mockResolvedValue(undefined)
  render(<TransferDialog accounts={[{ id: 'cash', name: 'Cash', kind: 'cash' }, { id: 'bank', name: 'Bank', kind: 'bank' }]} initialAccountId="cash" onClose={vi.fn()} onCreate={create} />)
  await user.type(screen.getByLabelText('Transfer amount · LKR'), '123.45')
  await user.type(screen.getByLabelText('Transfer reference'), 'TR-1')
  await user.click(screen.getByRole('combobox', { name: 'To account' }))
  await user.click(await screen.findByRole('option', { name: 'Cash' }))
  expect(screen.getByRole('alert').textContent).toContain('different accounts')
  expect((screen.getByRole('button', { name: 'Save transfer' }) as HTMLButtonElement).disabled).toBe(true)
  await user.click(screen.getByRole('combobox', { name: 'To account' }))
  await user.click(await screen.findByRole('option', { name: 'Bank' }))
  await user.click(screen.getByRole('button', { name: 'Save transfer' }))
  expect(await screen.findByRole('alert')).toBeTruthy()
  expect((screen.getByLabelText('Transfer amount · LKR') as HTMLInputElement).value).toBe('123.45')
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ fromAccountId: 'cash', toAccountId: 'bank', amount: 12345, reference: 'TR-1' }))
  await user.click(screen.getByRole('button', { name: 'Save transfer' }))
  await waitFor(() => expect(create).toHaveBeenCalledTimes(2))
})
test('sets, edits and removes an opening balance on existing accounts', async () => {
  const user = userEvent.setup(), save = vi.fn().mockRejectedValueOnce(new Error('Balance limit exceeded')).mockResolvedValue(undefined)
  const organization = {
    id: 'org', name: 'Club', entries: [],
    accounts: [
      { id: 'bank', name: 'Vidura', kind: 'bank' as const, openingBalance: null },
      { id: 'cash', name: 'Cash', kind: 'cash' as const, openingBalance: { entryId: 'open-1', amount: 50000, date: '2026-01-01' } },
    ],
  }
  render(<OpeningBalanceDialog organization={organization} initialAccountId="bank" onClose={vi.fn()} onSave={save} />)
  expect(screen.getByRole('heading', { name: 'Set opening balance' })).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Save opening balance' }) as HTMLButtonElement).disabled).toBe(true)
  await user.type(screen.getByLabelText('Opening balance · LKR'), '242474.59')
  const date = screen.getByLabelText('Opening balance date')
  await user.clear(date); await user.type(date, '2025-11-28')
  await user.click(screen.getByRole('button', { name: 'Save opening balance' }))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Balance limit exceeded')
  expect((screen.getByLabelText('Opening balance · LKR') as HTMLInputElement).value).toBe('242474.59')
  await user.click(screen.getByRole('button', { name: 'Save opening balance' }))
  await waitFor(() => expect(save).toHaveBeenLastCalledWith('bank', 24247459, '2025-11-28'))

  await user.click(screen.getByRole('combobox', { name: 'Account' }))
  await user.click(await screen.findByRole('option', { name: 'Cash' }))
  expect(screen.getByRole('heading', { name: 'Edit opening balance' })).toBeTruthy()
  expect((screen.getByLabelText('Opening balance · LKR') as HTMLInputElement).value).toBe('500.00')
  expect((screen.getByLabelText('Opening balance date') as HTMLInputElement).value).toBe('2026-01-01')
  await user.clear(screen.getByLabelText('Opening balance · LKR'))
  await user.click(screen.getByRole('button', { name: 'Remove opening balance' }))
  await waitFor(() => expect(save).toHaveBeenLastCalledWith('cash', 0, ''))
})
