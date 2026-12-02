import { expect, test } from 'vitest'
import { parseMoney, summarize, isAccountingDate, addMoney } from '@b-counting/accounting'
test('parses exact minor units and rejects ambiguous or unsafe amounts', () => {
  expect(parseMoney('0.29')).toBe(29)
  expect(parseMoney('123.4')).toBe(12340)
  expect(parseMoney('-42.01', true)).toBe(-4201)
  expect(parseMoney('0')).toBe(0)
  for (const input of ['1e3', '1.234', 'NaN', '1,000', '-1', '9007199254740992']) expect(parseMoney(input)).toBeNull()
  expect(() => addMoney(Number.MAX_SAFE_INTEGER, 1)).toThrow('range')
})
test('excludes openings and both transfer legs from operating results', () => {
  expect(summarize([{ kind: 'opening', amount: 10000 }, { kind: 'income', amount: 5000 }, { kind: 'expense', amount: 2000 }, { kind: 'transfer-out', amount: 3000 }, { kind: 'transfer-in', amount: 3000 }])).toEqual({ balance: 13000, income: 5000, expense: 2000, net: 3000 })
  expect(isAccountingDate('2028-02-29')).toBe(true)
  for (const date of ['2026-02-29', '2026-02-30', '2026-13-01', '2026-1-01', 'not-a-date']) expect(isAccountingDate(date)).toBe(false)
})
