/**
 * Local reply matching: keyword hits, module and title words, plus a smarter score
 * built from synonym groups, word stems and rarity weighting. Ported from the original page.
 */

export interface MatchableTemplate {
  id: string;
  title: string;
  keywords: string[];
  module: string;
  type: string;
}

export interface RankedMatch<T extends MatchableTemplate> {
  template: T;
  score: number;
  hits: string[];
  moduleHit: boolean;
}

const SYNONYM_GROUPS: Record<string, string> = {
  slow: 'slow slowly lag laggy hang hangs hanging freeze freezes frozen stuck forever delay delayed sluggish performance timeout timeouts loading',
  login: 'login logins signin signon password passwords locked lockout otp 2fa credentials forgot reset unlock',
  billing: 'charge charged charges refund refunds invoice invoices bill billing payment payments paid pay subscription receipt deducted overcharged',
  access: 'access permission permissions role roles denied authorize authorization rights admin privilege privileges',
  report: 'report reports export exports csv excel download downloads data missing rows totals sync mismatch incorrect',
  broken: 'error errors failed failure fails crash crashes crashing broken bug bugs exception notworking down',
  howto: 'howto request feature features suggestion enhancement possible',
};

const WORD_TO_GROUP: Record<string, string> = {};
for (const [group, words] of Object.entries(SYNONYM_GROUPS)) for (const w of words.split(' ')) WORD_TO_GROUP[w] = group;

const STOP_WORDS = new Set(
  "the and for with that this have has had you your our are was were not but can could would should from they them there what when where which will just very been into than then also any all out get got its it's please hello thanks thank regards dear team support hi hey".split(
    ' ',
  ),
);

export const stem = (w: string) => (w.length > 4 ? w.replace(/(ing|ed|ly|es|s)$/, '') : w);

export function tokens(text: string): string[] {
  const t = String(text ?? '')
    .toLowerCase()
    .replace(/log[\s-]?in/g, 'login')
    .replace(/sign[\s-]?in/g, 'signin')
    .replace(/(not|isn'?t|aren'?t|doesn'?t|don'?t|won'?t|can'?t|cannot|unable to)\s+(be\s+)?(work|working|open|load|access)\w*/g, 'notworking')
    .replace(/how (to|do|can|should)|is it possible/g, 'howto');
  return t.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

interface Profile {
  stems: Set<string>;
  groups: Set<string>;
}

export function profileOf(text: string): Profile {
  const stems = new Set<string>();
  const groups = new Set<string>();
  for (const w of tokens(text)) {
    stems.add(stem(w));
    const g = WORD_TO_GROUP[w] ?? WORD_TO_GROUP[stem(w)];
    if (g) groups.add(g);
  }
  return { stems, groups };
}

const templateProfile = (t: MatchableTemplate) => profileOf(`${t.title} ${t.keywords.join(',')}`);

/** Guesses the affected module/feature from free text, e.g. "Module X", "Reports page". */
export function moduleOf(raw: string): string {
  // Ignore a leading greeting such as "Hi team," so it is not read as part of the module name.
  const text = raw.trim().replace(/^(hi|hello|hey|dear|good\s+(morning|afternoon|evening))\b[^,.!\n]*[,.!\n]+\s*/i, '');
  let m = text.match(/module\s+([\w-]+)/i);
  if (m?.[1]) return `Module ${m[1].toUpperCase()}`;
  m = text.match(/^(.{2,40}?)\s+(is|are|isn'?t|aren'?t)\s+(not\s+)?(working|loading|opening)/i);
  if (m?.[1]) return m[1].trim();
  m = text.match(/(?:the\s+)?([\w ]{2,30}?)\s+(page|report|screen|dashboard)/i);
  if (m) return m[0].trim();
  return 'the affected feature';
}

const NOT_A_NAME =
  /^(Unable|Having|Facing|Trying|Writing|Currently|Not|Getting|Very|Really|Sorry|Hello|Please|Thanks|Regards|Support|Team|Customer|Hope|Reaching|Contacting|Experiencing)$/;

/** Finds the customer's first name in phrases like "My name is Priya" or a "Regards, Priya" sign-off. */
export function customerNameOf(text: string): string {
  const m =
    text.match(/(?:[Mm]y name is|[Tt]his is|\bI am|\bI'm|\bIm)\s+([A-Z][a-z]{2,15})\b/) ??
    text.match(/(?:[Rr]egards|[Tt]hanks|[Tt]hank you|[Cc]heers|[Ss]incerely|[Bb]est)[,.!\s]*\n?\s*([A-Z][a-z]{2,15})\s*$/) ??
    text.match(/[-–—]\s*([A-Z][a-z]{2,15})\s*$/);
  const n = m?.[1] ?? '';
  return n && !NOT_A_NAME.test(n) ? n : '';
}

export function rankTemplates<T extends MatchableTemplate>(templates: T[], message: string, limit = 3): RankedMatch<T>[] {
  const lower = message.toLowerCase();
  const msgProfile = profileOf(message);
  const profiles = new Map(templates.map((t) => [t.id, templateProfile(t)]));

  // Document frequency of each stem, for rarity weighting.
  const df = new Map<string, number>();
  for (const p of profiles.values()) for (const s of p.stems) df.set(s, (df.get(s) ?? 0) + 1);
  const n = templates.length || 1;

  const smartScore = (p: Profile) => {
    if (!msgProfile.stems.size && !msgProfile.groups.size) return 0;
    let score = 0;
    let groupHits = 0;
    for (const g of p.groups) {
      if (msgProfile.groups.has(g) && groupHits < 2) {
        score += 3;
        groupHits++;
      }
    }
    let overlap = 0;
    for (const s of p.stems) if (msgProfile.stems.has(s)) overlap += Math.log(1 + n / (df.get(s) ?? 1));
    return score + Math.min(4, overlap);
  };

  return templates
    .map((t) => {
      let score = 0;
      const hits: string[] = [];
      for (const k of t.keywords) {
        if (k && lower.includes(k.toLowerCase())) {
          score += 3;
          hits.push(k);
        }
      }
      const mod = t.module.trim();
      const moduleHit = !!mod && lower.includes(mod.toLowerCase());
      if (moduleHit) score += 4;
      for (const w of t.title.toLowerCase().split(/\W+/)) if (w.length > 3 && lower.includes(w)) score += 1;
      score += smartScore(profiles.get(t.id)!);
      return { template: t, score, hits, moduleHit };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || Number(a.template.type === 'voice') - Number(b.template.type === 'voice'))
    .slice(0, limit);
}

export const matchLevel = (score: number) =>
  score >= 7 ? ({ key: 's-strong', label: 'Strong match' } as const)
  : score >= 3 ? ({ key: 's-good', label: 'Good match' } as const)
  : ({ key: 's-poss', label: 'Possible match' } as const);
