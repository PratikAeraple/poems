export function analyticsCsv(rows: Array<Array<string | number>>) {
  const cell = (value: string | number) => {
    let text = String(value);
    if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
