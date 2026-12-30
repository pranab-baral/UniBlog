import { triggerUrlDownload } from "../utils/fileHelpers.js";

export type CsvCell = string | number;

export interface CsvSection {
  title: string;
  header: string[];
  rows: CsvCell[][];
}

function escapeCell(cell: CsvCell): string {
  const text = String(cell);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toLine(cells: CsvCell[]): string {
  return cells.map(escapeCell).join(",");
}

export function buildCsv(meta: CsvCell[][], sections: CsvSection[]): string {
  const lines: string[] = meta.map(toLine);
  sections.forEach((section) => {
    lines.push("", toLine([section.title]), toLine(section.header));
    if (section.rows.length === 0) {
      lines.push(toLine(["No data for this period"]));
    } else {
      section.rows.forEach((row) => lines.push(toLine(row)));
    }
  });
  return lines.join("\r\n");
}

export function downloadCsv(fileName: string, content: string): void {
  const blob = new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  triggerUrlDownload(url, fileName);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
