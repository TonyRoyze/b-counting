import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { EntryDialog } from "../packages/react-app/src/components/accounting/EntryDialog";

test("AI drafts require explicit direction, date and category before saving", async () => {
  const user = userEvent.setup();
  const create = vi.fn().mockResolvedValue(undefined);
  render(<EntryDialog accounts={[{ id: "cash", name: "Cash", kind: "cash" }]} accountId="cash" onClose={vi.fn()} onCreate={create} upload={vi.fn()} initial={{ kind: "", amount: "1250.00", description: "Membership dues" }} />);
  const save = screen.getByRole("button", { name: "Add transaction" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  expect((screen.getByLabelText("Date") as HTMLInputElement).value).toBe("");
  await user.click(screen.getByRole("button", { name: "Income / fees" }));
  await user.type(screen.getByLabelText("Date"), "2026-11-18");
  expect(save.disabled).toBe(true);
  await user.type(screen.getByLabelText("Category"), "Donations");
  expect(save.disabled).toBe(false);
  await user.type(screen.getByLabelText("Receipt number (optional)"), "R-1");
  await user.click(save);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ kind: "income", amount: 125000, date: "2026-11-18", category: "Donations", reference: "R-1" }));
});
