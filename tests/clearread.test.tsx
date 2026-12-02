import { StrictMode } from 'react'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { useClearread } from '../packages/react-app/src/components/accounting/useClearread'
import { CommandWorkspace } from '../packages/react-app/src/components/accounting/CommandWorkspace'

afterEach(() => vi.unstubAllGlobals())

function bridge() {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

it('announces prompts through the bridge after StrictMode remount without speaking rerenders', async () => {
  const fetch = bridge()
  const { rerender, result } = renderHook(({ prompt }) => useClearread(prompt), {
    initialProps: { prompt: 'Commands.' },
    wrapper: ({ children }) => <StrictMode>{children}</StrictMode>,
  })
  rerender({ prompt: 'Enter an amount.' })
  await waitFor(() => expect(fetch).toHaveBeenLastCalledWith('http://127.0.0.1:17865/v1/announce', expect.objectContaining({
    method: 'POST', credentials: 'omit', body: JSON.stringify({ app: 'B Counting', text: 'Enter an amount.' }),
  })))
  const count = fetch.mock.calls.length
  rerender({ prompt: 'Enter an amount.' })
  expect(fetch).toHaveBeenCalledTimes(count)
  expect(result.current.fallback).toBe('')
})

it('falls back to accessible text when the bridge is unavailable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network blocked')))
  const { result } = renderHook(() => useClearread('Receipt saved.'))
  await waitFor(() => expect(result.current.fallback).toBe('Receipt saved.'))
})

it('cancels a pending selection when Blind mode unmounts', async () => {
  const fetch = bridge()
  const { result, unmount } = renderHook(() => useClearread('Commands.'))
  act(() => result.current.selection('New transaction.'))
  unmount()
  await new Promise(resolve => setTimeout(resolve, 90))
  expect(fetch.mock.calls.some(([, options]) => options.body.includes('New transaction.'))).toBe(false)
})

it('speaks transaction descriptions in the list and reads financial fields only after opening details', async () => {
  const fetch = bridge(), user = userEvent.setup()
  render(<CommandWorkspace organizations={[{
    id: 'org', name: 'Club', accounts: [{ id: 'cash', name: 'Cash', kind: 'cash' }],
    entries: [{ id: 'secret-entry', accountId: 'cash', kind: 'income', amount: 987654, date: '2026-11-18', description: 'Private donation', category: '', reference: '', member: '', period: '' }],
  }]} loading={false} onDisable={vi.fn()} addOrganization={vi.fn()} addAccount={vi.fn()} addEntry={vi.fn()} upload={vi.fn()} />)
  await waitFor(() => expect(fetch.mock.calls.some(([, options]) => {
    const { text } = JSON.parse(options.body)
    return text.includes('Commands.') && text.includes('menu items.')
  })).toBe(true))
  await user.type(screen.getByRole('combobox'), 'Read recent transactions')
  await user.keyboard('{Enter}')
  await waitFor(() => expect(fetch.mock.calls.some(([, options]) => JSON.parse(options.body).text.includes('Recent transactions.'))).toBe(true))
  await user.click(screen.getByRole('combobox'))
  await user.keyboard('{ArrowDown}')
  await waitFor(() => expect(fetch.mock.calls.some(([, options]) => options.body.includes('Private donation. 1 of 1.'))).toBe(true))
  expect(screen.getByRole('option', { name: 'Private donation', exact: true })).toBeTruthy()
  expect(JSON.stringify(fetch.mock.calls)).not.toContain('9,876.54')
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: 'Transaction details' })).toBeTruthy()
  expect(screen.queryByText('This transaction has no attachment.')).toBeNull()
  await user.hover(screen.getByRole('option', { name: /Amount: LKR\s9,876\.54/ }))
  await waitFor(() => expect(fetch.mock.calls.some(([, options]) => JSON.parse(options.body).text.replace(/\s/g, ' ').includes('Amount: LKR 9,876.54.'))).toBe(true))
  await user.keyboard('{ArrowDown}')
  await waitFor(() => expect(fetch.mock.calls.some(([, options]) => options.body.includes('Type: income.'))).toBe(true))
  await user.keyboard('{Escape}')
  expect(screen.getByRole('heading', { name: 'Recent transactions' })).toBeTruthy()
  expect(screen.queryByRole('option', { name: /Amount:/ })).toBeNull()
})

it('speaks the command rows highlighted by arrows and pointer, without running them', async () => {
  const fetch = bridge(), user = userEvent.setup(), addEntry = vi.fn()
  render(<CommandWorkspace organizations={[{
    id: 'org', name: 'Lions Club', accounts: [{ id: 'cash', name: 'Cash', kind: 'cash' }], entries: [],
  }]} loading={false} onDisable={vi.fn()} addOrganization={vi.fn()} addAccount={vi.fn()} addEntry={addEntry} upload={vi.fn()} />)
  const search = screen.getByRole('combobox')
  search.focus()
  await user.keyboard('{ArrowDown}')
  const selected = document.getElementById(search.getAttribute('aria-activedescendant')!)!
  const label = selected.textContent!.includes('New transaction') ? 'New transaction' : 'Import receipts with AI'
  await waitFor(() => expect(fetch.mock.calls.some(([, options]) => JSON.parse(options.body).text.startsWith(`${label}.`))).toBe(true))
  for (const name of ['New account', 'New account with opening balance', 'Open Lions Club']) {
    await user.hover(screen.getByRole('option', { name, exact: true }))
    await waitFor(() => expect(fetch.mock.calls.some(([, options]) => JSON.parse(options.body).text.startsWith(`${name}.`))).toBe(true))
  }
  expect(addEntry).not.toHaveBeenCalled()
  expect(screen.getByRole('heading', { name: 'Commands' })).toBeTruthy()
})
