import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";
import { prepareAttachment } from "./attachments";
import type { Entry, Organization, TransferInput } from "./workspace";
import type { WorkbookReport } from "./receiptImport";
export type ShortcutKey = {
  id: string;
  label: string;
  createdAt: number;
};
export function useWorkspace(options?: { loadShortcutKeys?: boolean }) {
  const data = useQuery(api.accounting.list, {});
  const shortcutKeys = useQuery(
    api.shortcuts.listKeys,
    options?.loadShortcutKeys ? {} : "skip",
  );
  const registerShortcutKey = useMutation(api.shortcuts.registerKey);
  const revokeShortcutKey = useMutation(api.shortcuts.revokeKey);
  const createOrganization = useMutation(api.accounting.createOrganization);
  const createAccount = useMutation(api.accounting.createAccount);
  const setOpeningBalance = useMutation(api.accounting.setOpeningBalance);
  const createEntry = useMutation(api.accounting.createEntry);
  const createTransfer = useMutation(api.accounting.createTransfer);
  const updateEntry = useMutation(api.accounting.updateEntry);
  const deleteEntry = useMutation(api.accounting.deleteEntry);
  const uploadUrl = useMutation(api.accounting.uploadUrl);
  const claimUpload = useMutation(api.accounting.claimUpload);
  const importTransactions = useMutation(api.accounting.importTransactions);
  const organizations: Organization[] = (data ?? []).map((org) => ({
    id: org._id,
    name: org.name,
    totals: org.totals,
    entryCount: org.entryCount,
    entriesTruncated: org.entriesTruncated,
    accounts: org.accounts.map((a) => ({ ...a, id: a._id })),
    entries: org.entries.map((e) => ({
      ...e,
      id: e._id,
      attachment: e.attachment ? { ...e.attachment, url: e.url } : undefined,
    })),
  }));
  return {
    organizations,
    loading: data === undefined,
    shortcutKeys,
    registerShortcutKey: async (secret: string, label: string) => {
      await registerShortcutKey({ secret, label });
    },
    revokeShortcutKey: async (keyId: string) => {
      await revokeShortcutKey({ keyId: keyId as Id<"shortcutKeys"> });
    },
    updateEntry: async (entry: Entry) => { await updateEntry({ entryId: entry.id as Id<"entries">, accountId: entry.accountId as Id<"accounts">, kind: entry.kind, amount: entry.amount, date: entry.date, reference: entry.reference, description: entry.description, category: entry.category, member: entry.member, period: entry.period }); },
    deleteEntry: async (entryId: string) => { await deleteEntry({ entryId: entryId as Id<"entries"> }); },
    importTransactions: (organizationId: string, accountId: string, report: WorkbookReport) => importTransactions({
      organizationId: organizationId as Id<"organizations">, accountId: accountId as Id<"accounts">,
      source: report.source, records: report.records,
    }),
    addOrganization: (name: string) => createOrganization({ name }),
    addAccount: (
      organizationId: string,
      name: string,
      kind: "cash" | "bank",
      openingBalance?: number,
      openingDate?: string,
    ) =>
      createAccount({
        organizationId: organizationId as Id<"organizations">,
        name,
        kind,
        openingBalance,
        openingDate,
      }),
    setOpeningBalance: (
      organizationId: string,
      accountId: string,
      amount: number,
      date: string,
    ) =>
      setOpeningBalance({
        organizationId: organizationId as Id<"organizations">,
        accountId: accountId as Id<"accounts">,
        amount,
        date,
      }),
    addEntry: async (organizationId: string, entry: Omit<Entry, "id">) => {
      if (entry.kind !== "income" && entry.kind !== "expense")
        throw new Error(
          "Opening balances and transfers must use their dedicated actions",
        );
      return createEntry({
        organizationId: organizationId as Id<"organizations">,
        accountId: entry.accountId as Id<"accounts">,
        kind: entry.kind,
        amount: entry.amount,
        date: entry.date,
        description: entry.description,
        category: entry.category,
        reference: entry.reference,
        member: entry.member,
        period: entry.period,
        attachment: entry.attachment
          ? {
              storageId: entry.attachment.storageId as Id<"_storage">,
              name: entry.attachment.name,
              type: entry.attachment.type,
              compressed: entry.attachment.compressed,
            }
          : undefined,
      });
    },
    transfer: (organizationId: string, input: TransferInput) =>
      createTransfer({
        ...input,
        organizationId: organizationId as Id<"organizations">,
        fromAccountId: input.fromAccountId as Id<"accounts">,
        toAccountId: input.toAccountId as Id<"accounts">,
      }),
    upload: async (file: File) => {
      const prepared = await prepareAttachment(file);
      const response = await fetch(await uploadUrl({}), {
        method: "POST",
        headers: { "Content-Type": prepared.blob.type },
        body: prepared.blob,
      });
      if (!response.ok) throw new Error("Upload failed");
      const { storageId } = await response.json();
      await claimUpload({ storageId });
      return {
        storageId,
        name: prepared.name,
        type: prepared.type,
        compressed: prepared.compressed,
      };
    },
  };
}
