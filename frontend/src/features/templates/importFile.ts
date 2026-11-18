/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

/** Reads a .json or .csv template file into loose row objects; the server normalises the column names. */
export async function readTemplateFile(file: File): Promise<Record<string, unknown>[]> {
  const text = (await file.text()).replace(/^\uFEFF/, '');
  if (/\.json$/i.test(file.name)) {
    const j = JSON.parse(text) as unknown;
    const items = Array.isArray(j) ? j : ((j as { templates?: unknown[] }).templates ?? []);
    return items.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
  }
  const rows = parseCSV(text);
  const head = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  return rows.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i] ?? ''])));
}
