import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";
import { spokenMoney } from "../accounting/narration";
import { ReadingControls } from "../accounting/ReadingControls";
import { money } from "../accounting/workspace";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Select, SelectTrigger, SelectValue, SelectPopup, SelectItem } from "../ui/select";
import { Dialog, DialogPopup, DialogHeader, DialogTitle, DialogFooter } from "../ui/dialog";
import { Badge } from "../ui/badge";
import { FilterTable } from "../ledger/FilterTable";

type FeeRow = FunctionReturnType<typeof api.members.fees>["rows"][number];
const remaining = (row: FeeRow) => Math.max(0, row.membershipDue - row.membershipPaid) + Math.max(0, row.registrationDue - row.registrationPaid);
const status = (row: FeeRow) => remaining(row) === 0 ? "Paid" : row.membershipPaid + row.registrationPaid > 0 ? "Part paid" : "Unpaid";

function Picker({ label, value, values, onChange }: {
  label: string; value: string; values: [string, string][]; onChange: (value: string) => void;
}) {
  return <label className="grid gap-2 text-sm">{label}
    <Select value={value} onValueChange={next => { if (next !== null) onChange(next); }}>
      <SelectTrigger aria-label={label}><SelectValue>{values.find(([id]) => id === value)?.[1]}</SelectValue></SelectTrigger>
      <SelectPopup>{values.map(([id, text]) => <SelectItem value={id} key={id}>{text}</SelectItem>)}</SelectPopup>
    </Select>
  </label>;
}

export function MembersPage({ organizationId, blindMode = false }: { organizationId: string; blindMode?: boolean }) {
  const [period, setPeriod] = useState("2026/27");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<FeeRow["member"] | null | undefined>(undefined);
  const id = organizationId as Id<"organizations">;
  const valid = /^\d{4}\/\d{2}$/.test(period);
  const report = useQuery(api.members.fees, valid ? { organizationId: id, period } : "skip");
  const rows = report?.rows ?? [];
  const visible = rows.filter(row => row.member.name.toLowerCase().includes(search.trim().toLowerCase()) && (filter === "All" || status(row) === filter));
  return <section className="min-w-0 w-full space-y-4" aria-label="Members">
    <div className="flex flex-wrap items-end gap-4">
      <div className="mr-auto"><h2 className="text-2xl font-semibold">Members</h2><p className="text-sm text-muted-foreground">{rows.filter(row => status(row) === "Paid").length} of {rows.length} paid in full</p></div>
      <div className="grid gap-2"><Label htmlFor="fee-period">Fee period</Label><Input id="fee-period" value={period} onValueChange={setPeriod} className="w-28" /></div>
      <Picker label="Payment status" value={filter} values={["All", "Paid", "Part paid", "Unpaid"].map(value => [value, value])} onChange={setFilter} />
      <div className="grid gap-2"><Label htmlFor="member-search">Search members</Label><Input id="member-search" value={search} onValueChange={setSearch} /></div>
      <Button onClick={() => setEditing(null)} disabled={!report}>Add member</Button>
    </div>
    {blindMode && report && valid && <ReadingControls label="Read membership summary" text={`Fee period ${period}. Payment status: ${filter}. ${search ? "Search: " + search + ". " : ""}${visible.length} matching members. ${visible.filter(row => status(row) === "Paid").length} paid in full. Outstanding fees ${spokenMoney(visible.reduce((sum, row) => sum + remaining(row), 0))} before table column filters.`} />}
    {!valid ? <p role="status">Enter a fee period like 2025/26.</p> : !report ? <p role="status">Loading members…</p> :
      <FilterTable rows={visible} getId={row => row.member._id} columns={[
        { id: "name", label: "Member", value: row => row.member.name },
        { id: "type", label: "Type", facet: true, value: row => row.member.isNew ? "New" : "Current" },
        { id: "family", label: "Dependant of", facet: true, value: row => rows.find(candidate => candidate.member._id === row.member.familyOf)?.member.name ?? "—" },
        { id: "membership", numeric: true, label: "Membership paid / due", value: row => row.membershipPaid, render: row => `${money(row.membershipPaid)} / ${money(row.membershipDue)}` },
        { id: "registration", numeric: true, label: "Registration paid / due", value: row => row.registrationPaid, render: row => `${money(row.registrationPaid)} / ${money(row.registrationDue)}` },
        { id: "due", numeric: true, label: "Total due", value: row => row.membershipDue + row.registrationDue, render: row => money(row.membershipDue + row.registrationDue) },
        { id: "balance", numeric: true, label: "Outstanding", value: remaining, render: row => money(remaining(row)) },
        { id: "status", label: "Status", facet: true, value: status, render: row => <Badge variant={status(row) === "Paid" ? "default" : "secondary"}>{status(row)}</Badge> },
        { id: "unallocated", numeric: true, label: "Fees without period", value: row => row.unallocatedFees, render: row => row.unallocatedFees ? money(row.unallocatedFees) : "—" },
        { id: "actions", label: "Actions", render: row => <Button size="sm" variant="ghost" aria-label={`Edit ${row.member.name}`} onClick={() => setEditing(row.member)}>Edit</Button> },
      ]} />}
    {rows.some(row => row.unallocatedFees > 0) && <p className="text-sm text-muted-foreground">Payments without a fee period are shown separately. Set a fee period in Edit transaction to include them in the paid balance.</p>}
    {!!report?.unmatchedNames.length && <details className="rounded-lg border p-3 text-sm"><summary>{report.unmatchedNames.length} unmatched ledger names</summary><p className="mt-2">Match a ledger name in Edit member. </p><ul className="mt-2 list-disc pl-5">{report.unmatchedNames.map(name => <li key={name}>{name}</li>)}</ul></details>}
    {editing !== undefined && <MemberDialog key={editing?._id ?? "new"} member={editing} rows={rows} organizationId={id} onClose={() => setEditing(undefined)} />}
  </section>;
}

function MemberDialog({ member, rows, organizationId, onClose }: {
  member: FeeRow["member"] | null; rows: FeeRow[]; organizationId: Id<"organizations">; onClose: () => void;
}) {
  const save = useMutation(api.members.save);
  const [name, setName] = useState(member?.name ?? "");
  const [ledgerName, setLedgerName] = useState(member?.ledgerName ?? "");
  const [isNew, setIsNew] = useState(member?.isNew ?? false);
  const [familyOf, setFamilyOf] = useState<string>(member?.familyOf ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const hasDependants = !!member && rows.some(row => row.member.familyOf === member._id);
  const primary = rows.filter(row => row.member._id !== member?._id && !row.member.familyOf && (isNew || !row.member.isNew));
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}><DialogPopup>
    <DialogHeader><DialogTitle>{member ? "Edit member" : "Add member"}</DialogTitle></DialogHeader>
    <form onSubmit={async event => {
      event.preventDefault();
      if (busy || !name.trim()) return;
      setBusy(true); setError("");
      try { await save({ organizationId, memberId: member?._id, name, ledgerName, isNew, familyOf: (familyOf || undefined) as Id<"members"> | undefined }); onClose(); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save member."); }
      finally { setBusy(false); }
    }}>
      <fieldset disabled={busy} className="space-y-4 px-6 pb-5">
        <div><Label htmlFor="member-name">Member name</Label><Input id="member-name" value={name} onValueChange={setName} required maxLength={200} /></div>
        <div><Label htmlFor="ledger-name">Names on ledger receipts (comma separated)</Label><Input id="ledger-name" value={ledgerName} onValueChange={setLedgerName} placeholder={name} maxLength={200} /></div>
        <Picker label="Member type" value={isNew ? "new" : "current"} values={[["current", "Current"], ["new", "New"]]} onChange={value => { setIsNew(value === "new"); if (value === "current" && rows.some(row => row.member._id === familyOf && row.member.isNew)) setFamilyOf(""); }} />
        {!hasDependants && <Picker label="Dependant of" value={familyOf || "none"} values={[["none", "No family link"], ...primary.map(({ member }): [string, string] => [member._id, member.name])]} onChange={value => setFamilyOf(value === "none" ? "" : value)} />}
        {error && <p role="alert">{error}</p>}
      </fieldset>
      <DialogFooter><Button variant="outline" type="button" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save member"}</Button></DialogFooter>
    </form>
  </DialogPopup></Dialog>;
}
