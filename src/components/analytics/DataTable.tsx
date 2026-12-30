import type { ReactNode } from "react";

export interface DataTableColumn<T> {
  header: string;
  render: (row: T, index: number) => ReactNode;
  align?: "left" | "right";
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  emptyText?: string;
}

export default function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyText = "No data for this period.",
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <p className="analytics-empty">{emptyText}</p>;
  }
  return (
    <div className="analytics-table-wrap">
      <table className="analytics-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.header} scope="col" className={column.align === "right" ? "num" : ""}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={getRowKey(row)}>
              {columns.map((column) => (
                <td key={column.header} className={column.align === "right" ? "num" : ""}>
                  {column.render(row, index)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
