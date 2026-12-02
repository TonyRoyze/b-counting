import { useMemo, type ReactNode } from "react";
import { DataTableInfinite } from "../data-table/data-table-infinite";
import { useMemoryAdapter } from "@/lib/store/adapters/memory";
import { DataTableStoreProvider } from "@/lib/store/provider/DataTableStoreProvider";
import { field } from "@/lib/store/schema";
import { col, createTableSchema, generateColumns, generateFilterFields, generateFilterSchema } from "@/lib/table-schema";

type DisplayRow<T> = { id: string; original: T };
export type FilterColumn<T> = {
  id: string;
  label: string;
  value?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  facet?: boolean;
  numeric?: boolean;
};
const noMorePages = () => Promise.resolve();

export function FilterTable<T>({ rows, columns, getId, tableId = "members", controls, totalRows }: {
  rows: T[]; columns: FilterColumn<T>[]; getId: (row: T) => string; tableId?: string; controls?: ReactNode; totalRows?: number;
}) {
  const model = useMemo(() => {
    const definition = createTableSchema(Object.fromEntries(columns.map(column => {
      if (column.numeric && column.value) {
        const getValue = column.value;
        const [min, max] = rows.reduce(([low, high], row) => {
          const value = Number(getValue(row));
          return [Math.min(low, value), Math.max(high, value)];
        }, [0, 0]);
        const number = col.number().label(column.label).sortable();
        return [column.id, controls || min === max ? number.notFilterable()
          : number.filterable("slider", { min, max, unit: "LKR" })];
      }
      const descriptor = column.numeric ? col.number().label(column.label) : col.string().label(column.label);
      const options = column.facet && column.value
        ? [...new Set(rows.map(column.value))].sort().map(value => ({ value, label: String(value || "Uncategorized") }))
        : undefined;
      return [column.id, options ? col.enum(options.map(option => String(option.value))).label(column.label).filterable("checkbox", { options }).sortable() :
        column.value ? col.string().label(column.label).filterable("input").sortable() : descriptor.notFilterable()];
    }))).definition;
    const generated = generateColumns<DisplayRow<T>>(definition);
    for (const column of generated) {
      // Generated flat columns use accessorKey and leave the ID to TanStack.
      const key = "accessorKey" in column ? column.accessorKey : column.id;
      const config = columns.find(candidate => candidate.id === key);
      if (config?.render) column.cell = ({ row }) => config.render!(row.original.original);
    }
    return { columns: generated, filters: generateFilterFields<DisplayRow<T>>(definition), schema: generateFilterSchema(definition, { sort: field.sort() }).definition };
  }, [columns, controls, rows]);
  const adapter = useMemoryAdapter(model.schema, { id: tableId });
  const data = useMemo(() => rows.map(row => ({
    ...Object.fromEntries(columns.map(column => [column.id, column.value?.(row)])),
    id: getId(row), original: row,
  })), [rows, columns, getId]);
  return <div className="h-[34rem] min-w-0 overflow-hidden rounded-xl border [&>[data-expanded]]:h-full">
    <DataTableStoreProvider adapter={adapter}>
      <DataTableInfinite className="h-full" tableId={tableId} data={data} columns={model.columns} filterFields={controls ? [] : model.filters}
        controls={controls} totalRows={totalRows}
        getRowId={row => row.id} totalRowsFetched={data.length} hasNextPage={false}
        fetchNextPage={noMorePages} isLoading={false} isFetching={false} />
    </DataTableStoreProvider>
  </div>;
}
