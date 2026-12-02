import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { parseImportFile, parseWorkbookReport } from '../packages/react-app/src/components/accounting/receiptImport'
import { ReceiptImportDialog } from '../packages/react-app/src/components/accounting/ReceiptImportDialog'

const record = { sourceCell: 'MembershipFees!G2', kind: 'income', amountLkr: 10000, date: '2026-04-11', reference: null, description: 'Membership instalment', category: 'Membership fees', member: 'Test Member', period: '2025/26' }
const report = { sourceFile: 'Lions Club.xlsx', sourceSha256: 'a'.repeat(64), status: 'imported', destination: { organizationId: 'outdated-org', accountId: 'outdated-bank' }, records: [record] }

it('accepts workbook JSON, converts rupees exactly, preserves missing references, and ignores historical destination/status metadata', () => {
  expect(parseImportFile(report)).toEqual({ source: `workbook:${'a'.repeat(64)}`, filename: 'Lions Club.xlsx', records: [{ sourceCell: record.sourceCell, kind: 'income', amount: 1000000, date: record.date, reference: '', description: record.description, category: record.category, member: record.member, period: record.period }] })
  expect(parseWorkbookReport({ ...report, records: [{ ...record, amountLkr: 10.25, date: null }] }).records[0]).toMatchObject({ amount: 1025, date: '' })
  expect(parseWorkbookReport({ ...report, records: Array.from({ length: 57 }, (_, i) => ({ ...record, sourceCell: `Sheet!G${i + 1}` })) }).records).toHaveLength(57)
})
it('rejects invalid amounts, dates, duplicate source cells and incomplete membership rows', () => {
  for (const records of [[{ ...record, amountLkr: 1.001 }], [{ ...record, amountLkr: -5 }], [{ ...record, date: '2026-02-30' }], [record, record], [{ ...record, member: null }]]) {
    expect(() => parseWorkbookReport({ ...report, records })).toThrow()
  }
})
it('previews an uploaded transaction report and imports only after confirmation into the current bank', async () => {
  const user = userEvent.setup(), onImport = vi.fn().mockResolvedValue({ inserted: 1, skipped: 0 })
  const file = new File([JSON.stringify(report)], 'lions-club-transactions.pending.json', { type: 'application/json' })
  // jsdom's File does not expose Blob.text in all supported runtimes.
  Object.defineProperty(file, 'text', { value: async () => JSON.stringify(report) })
  render(<ReceiptImportDialog accounts={[{ id: 'current-bank', name: 'Commercial Bank', kind: 'bank' }]} accountId="current-bank" onCreate={vi.fn()} upload={vi.fn()} onClose={vi.fn()} onImportTransactions={onImport} />)
  await user.upload(screen.getByLabelText('Transaction report or saved scan report (.json)'), file)
  expect(await screen.findByText('1 transactions ready to import into the current organisation.')).toBeTruthy()
  expect(screen.getByRole('combobox', { name: 'Destination bank account' }).textContent).toContain('Commercial Bank')
  expect(onImport).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Import 1 transactions' }))
  expect(onImport).toHaveBeenCalledWith('current-bank', expect.objectContaining({ records: [expect.objectContaining({ amount: 1000000, reference: '' })] }))
  expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Import complete. 1 transactions added; 0 already imported and skipped.')
})
