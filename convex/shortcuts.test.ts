/// <reference types="vite/client" />
import { expect, test } from "vitest";
import { convexTest } from "convex-test";
import aggregateTest from "@convex-dev/aggregate/test";
import schema from "./schema";
import { registerAuth, signedIn } from "../tests/convexAuth";
import { api, internal } from "./_generated/api";
import { parseBankDebit, parseBankSms } from "./bankSms";

const modules = import.meta.glob("./**/*.ts");

test("manages shortcut keys per user and records authenticated shortcut transactions", async () => {
  const root = convexTest(schema, modules);
  registerAuth(root);
  aggregateTest.register(root);

  const { client: owner, userId: ownerId } = await signedIn(root);
  const { client: other } = await signedIn(root);

  const secret = "a".repeat(64);
  await owner.mutation(api.shortcuts.registerKey, {
    secret,
    label: "iPhone Shortcuts",
  });

  const ownerKeys = await owner.query(api.shortcuts.listKeys, {});
  expect(ownerKeys).toHaveLength(1);
  expect(ownerKeys[0]?.label).toBe("iPhone Shortcuts");
  expect(await other.query(api.shortcuts.listKeys, {})).toHaveLength(0);

  await expect(
    other.mutation(api.shortcuts.revokeKey, { keyId: ownerKeys[0]!.id }),
  ).rejects.toThrow("Shortcut key not found");

  const authenticatedUser = await root.query(internal.shortcuts.authenticate, {
    secret,
  });
  expect(authenticatedUser).toBe(ownerId);

  const organizationId = await owner.mutation(
    api.accounting.createOrganization,
    { name: "Personal" },
  );
  const accountId = await owner.mutation(api.accounting.createAccount, {
    organizationId,
    name: "Card",
    kind: "bank",
  });

  const parsed = parseBankDebit(
    "Card xxxxx Debited LKR 1,127.66 UBER 852 2026-11-21 00:50:23 Avl Bal xxxxx",
  );
  expect(parsed).toEqual({
    amount: 112766,
    date: "2026-11-21",
    description: "UBER 852",
  });

  await root.mutation(internal.shortcuts.record, {
    userId: ownerId,
    organizationId,
    accountId,
    kind: "expense",
    amount: parsed.amount,
    date: parsed.date,
    description: parsed.description,
    reference: "SMS-TEST-001",
    category: "Bank SMS",
  });

  const orgs = await owner.query(api.accounting.list, {});
  expect(orgs[0]?.entries).toHaveLength(1);
  expect(orgs[0]?.entries[0]?.amount).toBe(112766);

  const creditParsed = parseBankSms(
    "LKR 25,000.00 credited to AC XXXXXXXX as CEFT CR on 22 Nov 2026 11:17 from JOHN DOE. Avl Bal 125,000.00",
  );
  expect(creditParsed).toEqual({
    kind: "income",
    amount: 2500000,
    date: "2026-11-22",
    description: "JOHN DOE",
  });

  await root.mutation(internal.shortcuts.record, {
    userId: ownerId,
    organizationId,
    accountId,
    kind: creditParsed.kind,
    amount: creditParsed.amount,
    date: creditParsed.date,
    description: creditParsed.description,
    reference: "SMS-TEST-002",
    category: "Bank SMS",
  });

  const updatedOrgs = await owner.query(api.accounting.list, {});
  expect(updatedOrgs[0]?.totals).toEqual({
    balance: 2500000 - 112766,
    income: 2500000,
    expense: 112766,
  });

  await owner.mutation(api.shortcuts.revokeKey, { keyId: ownerKeys[0]!.id });
  expect(await owner.query(api.shortcuts.listKeys, {})).toHaveLength(0);
  expect(
    await root.query(internal.shortcuts.authenticate, { secret }),
  ).toBeNull();
});

test("parseBankSms parses debit and credit alerts across Sri Lankan bank formats and rejects non-alerts", () => {
  expect(
    parseBankSms(
      "Credit Card xxxxx Debited LKR 4,070.13 KANDY SUPERMARKET 2026-11-21 17:26:10 Avl Bal 50,000.00",
    ),
  ).toEqual({
    kind: "expense",
    amount: 407013,
    date: "2026-11-21",
    description: "KANDY SUPERMARKET",
  });

  expect(
    parseBankSms(
      "LKR 27,500.00 debited from AC XXXXXXXXxxx as ATM TXN on 22 Nov 2026 11:17 at LANKAPAY PAYABLES PABC.Avl Bal xxxxxx Call xxxxxx for info",
    ),
  ).toEqual({
    kind: "expense",
    amount: 2750000,
    date: "2026-11-22",
    description: "LANKAPAY PAYABLES PABC",
  });

  expect(
    parseBankSms(
      "Seylan Card .xxxxx debit Txn 10559265704 of LKR 11,957.03 done on 14/11/2026 05:22:19 PM at SOFTLOGIC GLOMARK COLOMBO 07 LK. Avl bal xxxxxx",
    ),
  ).toEqual({
    kind: "expense",
    amount: 1195703,
    date: "2026-11-14",
    description: "SOFTLOGIC GLOMARK COLOMBO 07",
  });

  expect(
    parseBankSms(
      "AC xxxxx Credited LKR 12,000.00 SLIPS- SALARY 2026-11-21 09:00:00 Avl Bal 100,000.00",
    ),
  ).toEqual({
    kind: "income",
    amount: 1200000,
    date: "2026-11-21",
    description: "SLIPS- SALARY",
  });

  expect(
    parseBankSms(
      "LKR 25,000.00 credited to AC XXXXXXXX as CEFT CR on 22 Nov 2026 11:17. Avl Bal 125,000.00",
    ),
  ).toEqual({
    kind: "income",
    amount: 2500000,
    date: "2026-11-22",
    description: "CEFT CR",
  });

  expect(
    parseBankSms(
      "Your A/C XXXXX has been credited with LKR 10,000.00 on 22/11/2026 10:00. Avl Bal 50,000.00",
    ),
  ).toEqual({
    kind: "income",
    amount: 1000000,
    date: "2026-11-22",
    description: "Bank credit",
  });

  expect(
    parseBankSms(
      "Seylan A/C .xxxxx credit Txn 10559265705 of Rs. 5,500.50 done on 14/11/2026 05:22:19 PM at BRANCH DEPOSIT LK. Avl bal xxxxxx",
    ),
  ).toEqual({
    kind: "income",
    amount: 550050,
    date: "2026-11-14",
    description: "BRANCH DEPOSIT",
  });

  expect(() =>
    parseBankSms(
      "Your OTP is 482910 for Credit Card transaction of LKR 5,000.00 on 2026-11-21",
    ),
  ).toThrow("not a supported bank debit or credit alert");
});
