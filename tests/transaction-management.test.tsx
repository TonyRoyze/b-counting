import { TooltipProvider } from "../packages/react-app/src/components/ui/tooltip";
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { EditTransactionDialog, DeleteTransactionDialog } from '../packages/react-app/src/components/accounting/EditTransactionDialog'
import { AccountingWorkspace } from '../packages/react-app/src/components/ledger/AccountingWorkspace'
import { CommandWorkspace } from '../packages/react-app/src/components/accounting/CommandWorkspace'
import { emptyRowFilters, matchesRowFilters, matchesPipeFilter } from '../packages/react-app/src/components/accounting/transactionFilters'
import type { Entry } from '../packages/react-app/src/components/accounting/workspace'

const entry: Entry = { id: 'e1', accountId: 'cash', kind: 'income', amount: 10000, description: 'Membership', date: '', reference: '', category: 'Membership fees', member: 'Alex', period: '2025/26' }
const expense: Entry = { ...entry, id: 'e2', kind: 'expense', amount: 25050, description: 'Office supplies', category: 'Office', date: '2026-11-19', member: '', period: '' }
const accounts = [{ id: 'cash', name: 'Cash', kind: 'cash' as const }]
const organization = { id: 'club', name: 'Lions Club', accounts, entries: [entry, expense] }
it('edits existing details and preserves imported blanks; errors keep the form open', async () => {
  const user = userEvent.setup(), save = vi.fn().mockRejectedValueOnce(new Error('Duplicate reference')).mockResolvedValueOnce(undefined), close = vi.fn()
  render(<EditTransactionDialog entry={entry} accounts={accounts} onSave={save} onClose={close} />)
  expect((screen.getByLabelText('Member name') as HTMLInputElement).value).toBe('Alex')
  await user.clear(screen.getByLabelText('Amount · LKR')); await user.type(screen.getByLabelText('Amount · LKR'), '125.25')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Duplicate reference')
  expect(close).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'e1', amount: 12525, reference: '', date: '', member: 'Alex', period: '2025/26' }))
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
})
it('allows clearing an existing voucher number when editing a regular transaction', async () => {
  const user = userEvent.setup(), save = vi.fn().mockResolvedValue(undefined), close = vi.fn()
  render(<EditTransactionDialog entry={{ ...expense, reference: 'V-10' }} accounts={accounts} onSave={save} onClose={close} />)
  await user.clear(screen.getByLabelText('Receipt / voucher number (optional)'))
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: 'e2', reference: '' })))
})
it('requires delete confirmation and explains paired transfers', async () => {
  const user = userEvent.setup(), remove = vi.fn().mockResolvedValue(undefined), close = vi.fn()
  render(<DeleteTransactionDialog entry={{ ...entry, kind: 'transfer-out' }} onDelete={remove} onClose={close} />)
  expect(screen.getByText(/Both sides of this transfer/)).toBeTruthy()
  expect(remove).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Keep transaction' }))
  expect(remove).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Delete transaction', exact: true }))
  await waitFor(() => expect(remove).toHaveBeenCalledOnce())
})
it('filters visual rows, toggles column visibility and exposes edit/delete', async () => {
  const user = userEvent.setup(), edit = vi.fn(), remove = vi.fn()
  render(<TooltipProvider><AccountingWorkspace organization={organization} accountId={null} view="ledger" onNewEntry={vi.fn()} onAddAccount={vi.fn()} onImport={vi.fn()} onEditEntry={edit} onDeleteEntry={remove} /></TooltipProvider>)
  expect(screen.queryByRole('button', { name: 'Standard table' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Edit Office supplies' }))
  expect(edit).toHaveBeenCalledWith(expense)
  const controls = screen.getByRole('region', { name: 'Transaction filters' })
  await user.click(within(controls).getByRole('button', { name: 'Type', exact: true }))
  await user.click(within(controls).getByRole('checkbox', { name: 'Expense', exact: true }))
  expect(screen.queryByRole('button', { name: 'Edit Membership · Alex' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(screen.getByRole('button', { name: 'Edit Membership · Alex' })).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Visible columns' }))
  await user.type(screen.getByRole('searchbox', { name: 'Search columns' }), 'date')
  const columnOptions = screen.getByRole('group', { name: 'Columns' })
  expect(within(columnOptions).getAllByRole('checkbox')).toHaveLength(1)
  await user.click(within(columnOptions).getByRole('checkbox', { name: 'Date' }))
  expect(screen.queryByRole('columnheader', { name: /Date/ })).toBeNull()
  await user.keyboard('{Escape}')

  await user.click(screen.getByRole('button', { name: 'Hide filters' }))
  expect(screen.queryByRole('region', { name: 'Table filters' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Show filters' }))
  const filters = within(screen.getByRole('region', { name: 'Table filters' }))
    .getByRole('region', { name: 'Transaction filters' })
  await user.click(screen.getByRole('button', { name: 'Delete Office supplies' }))
  expect(remove).toHaveBeenCalledWith(expense)
  await user.click(within(filters).getByRole('button', { name: 'Amount', exact: true }))
  within(filters).getByRole('slider', { name: 'Amount maximum' }).focus()
  await user.keyboard('{ArrowLeft}')
  expect(screen.queryByRole('button', { name: 'Edit Office supplies' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Edit Membership · Alex' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(screen.getByRole('button', { name: 'Edit Membership · Alex' })).toBeTruthy()
})
it('combines row facets and piping filters without throwing on unknown fields', () => {
  expect(matchesPipeFilter(expense, 'Type>Expense | Account>Cash | Amount>200-300', accounts)).toBe(true)
  expect(matchesPipeFilter(entry, 'Type>Expense', accounts)).toBe(false)
  expect(matchesPipeFilter(entry, 'Member>Alex | Category>Membership', accounts)).toBe(true)
  expect(matchesPipeFilter(entry, 'constructor>foo', accounts)).toBe(false)
  expect(matchesPipeFilter(entry, 'Type>', accounts)).toBe(false)
  expect(matchesRowFilters(expense, { ...emptyRowFilters(), types: ['income', 'expense'], min: '200', max: '300', from: '2026-11-01' })).toBe(true)
  expect(matchesRowFilters(entry, { ...emptyRowFilters(), from: '2026-11-01' })).toBe(false)
})
it('uses Type>Expense in Blind mode and confirms deletion separately from selection', async () => {
  const user = userEvent.setup(), remove = vi.fn().mockResolvedValue(undefined)
  render(<CommandWorkspace organizations={[organization]} loading={false} onDisable={vi.fn()} addOrganization={vi.fn()} addAccount={vi.fn()} addEntry={vi.fn()} upload={vi.fn()} updateEntry={vi.fn()} deleteEntry={remove} />)
  await user.type(screen.getByRole('combobox'), 'Read recent transactions'); await user.keyboard('{Enter}')
  await user.type(screen.getByRole('combobox'), 'Type>Expense')
  expect(screen.queryByRole('option', { name: /Membership/ })).toBeNull()
  await user.click(screen.getByRole('option', { name: 'Office supplies', exact: true }))
  await user.click(screen.getByRole('option', { name: 'Delete transaction', exact: true }))
  expect(remove).not.toHaveBeenCalled()
  expect(screen.getByRole('option', { name: 'Cancel, keep transaction' })).toBeTruthy()
  await user.click(screen.getByRole('option', { name: 'Confirm delete transaction' }))
  await waitFor(() => expect(remove).toHaveBeenCalledWith('e2'))
  expect(screen.getByRole('heading', { name: 'Recent transactions' })).toBeTruthy()
})
it('exposes opening balance controls in account ledger and summary views', async () => {
  const user = userEvent.setup(), open = vi.fn()
  const org = {
    id: 'club', name: 'Lions Club', entries: [expense],
    accounts: [
      { id: 'bank', name: 'Vidura', kind: 'bank' as const, openingBalance: null },
      { id: 'cash', name: 'Cash', kind: 'cash' as const, openingBalance: { entryId: 'o1', amount: 10000, date: '2026-01-01' } },
    ],
  }
  const { rerender } = render(<TooltipProvider><AccountingWorkspace organization={org} accountId="bank" view="ledger" onNewEntry={vi.fn()} onAddAccount={vi.fn()} onImport={vi.fn()} onOpeningBalance={open} /></TooltipProvider>)
  await user.click(screen.getByRole('button', { name: 'Set opening balance' }))
  expect(open).toHaveBeenLastCalledWith('bank')

  rerender(<TooltipProvider><AccountingWorkspace organization={org} accountId="cash" view="ledger" onNewEntry={vi.fn()} onAddAccount={vi.fn()} onImport={vi.fn()} onOpeningBalance={open} /></TooltipProvider>)
  await user.click(screen.getByRole('button', { name: 'Edit opening balance' }))
  expect(open).toHaveBeenLastCalledWith('cash')

  rerender(<TooltipProvider><AccountingWorkspace organization={org} accountId={null} view="summary" onNewEntry={vi.fn()} onAddAccount={vi.fn()} onImport={vi.fn()} onOpeningBalance={open} /></TooltipProvider>)
  await user.click(screen.getByRole('button', { name: 'Set opening balance for Vidura' }))
  expect(open).toHaveBeenLastCalledWith('bank')
  await user.click(screen.getByRole('button', { name: 'Edit opening balance for Cash' }))
  expect(open).toHaveBeenLastCalledWith('cash')
})
