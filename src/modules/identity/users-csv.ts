import type { UserListItem } from "./users";

function csvCell(value: string | null): string {
  const text = value ?? "";
  // Spreadsheet applications can execute formulas even after leading whitespace or controls.
  const safe = /^[\s\u0000-\u001f\u007f-\u009f]*[=+@-]/u.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function usersToCsv(items: readonly UserListItem[]): string {
  const rows = [
    ["id", "name", "email", "role", "status"],
    ...items.map(({ id, name, email, role, status }) => [id, name, email, role, status]),
  ];
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
