/** Headings used when a template is stored or shared as one piece of text (legacy `body` format). */
export const H1 = 'Problem? No Problem!';
export const H2 = "Problem? Let's Debug!";

export const joinBody = (np: string, dbg: string) => (np && dbg ? `${H1}\n${np}\n\n${H2}\n${dbg}` : np || dbg);

/** Splits a legacy single-text body into its customer and debug parts. */
export function splitBody(body: string): { np: string; dbg: string } {
  const b = String(body ?? '');
  const i = b.indexOf(H1);
  const j = b.indexOf(H2);
  if (i < 0 && j < 0) return { np: b.trim(), dbg: '' };
  if (i >= 0 && j > i) return { np: b.slice(i + H1.length, j).trim(), dbg: b.slice(j + H2.length).trim() };
  if (i >= 0) return { np: b.slice(i + H1.length).trim(), dbg: '' };
  return { np: b.slice(0, j).trim(), dbg: b.slice(j + H2.length).trim() };
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function normalizeKeywords(input: unknown): string[] {
  const raw = typeof input === 'string' ? input.split(/[,;|]/) : Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const k of raw) {
    const v = String(k ?? '').trim().slice(0, 80);
    if (v && !seen.has(v.toLowerCase())) {
      seen.add(v.toLowerCase());
      out.push(v);
    }
  }
  return out.slice(0, 50);
}
