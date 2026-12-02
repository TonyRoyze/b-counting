import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { FilterTable } from "../packages/react-app/src/components/ledger/FilterTable";
import { TooltipProvider } from "../packages/react-app/src/components/ui/tooltip";

it("filters live-style rows with the OpenStatus status facet", async () => {
  const user = userEvent.setup();
  render(<TooltipProvider><FilterTable tableId="member-test"
    rows={[{ name: "Alex", status: "Unpaid", balance: 3000000 }, { name: "Sam", status: "Paid", balance: 0 }]}
    getId={row => row.name}
    columns={[{ id: "name", label: "Member", value: row => row.name }, { id: "status", label: "Payment status", value: row => row.status, facet: true }, { id: "balance", label: "Outstanding", numeric: true, value: row => row.balance }]} />
  </TooltipProvider>);
  const table = screen.getByRole("table");
  expect(within(table).getByText("Alex")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Hide filters" }));
  expect(screen.queryByRole("region", { name: "Table filters" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Show filters" }));
  const filters = within(screen.getByRole("region", { name: "Table filters" }));
  await user.click(filters.getByRole("button", { name: /outstanding/i }));
  const maximum = filters.getByRole("slider", { name: "Outstanding maximum" });
  maximum.focus();
  await user.keyboard("{ArrowLeft}");
  expect(within(table).queryByText("Alex")).toBeNull();
  await user.keyboard("{ArrowRight}");
  expect(within(table).getByText("Alex")).toBeTruthy();
  await user.click(filters.getByRole("button", { name: /payment status/i, expanded: false }));
  await user.click(filters.getByRole("checkbox", { name: /^Paid/ }));
  expect(within(table).queryByText("Alex")).toBeNull();
  expect(within(table).getByText("Sam")).toBeTruthy();
});
