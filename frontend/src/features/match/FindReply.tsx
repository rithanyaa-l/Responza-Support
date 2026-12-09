import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { matchApi, templatesApi } from '@/api/endpoints';
import { useAuth } from '@/auth/AuthProvider';
import { Tx } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { copyText } from '@/lib/clipboard';
import { H1, H2, copyBoth, joinBody, splitBody } from '@/lib/text';
import { useDebounced } from '@/lib/useDebounced';
import { useInvalidateTemplates } from '@/features/templates/hooks';
import type { AiResponse, FeedbackStats, MatchLevel, Template } from '@/types/api';
import { aiLevel, buildReply, defaultDebug, fillPlaceholders, imageToJpegBase64, matchLevel } from './reply';
import { useScreenshot } from './useScreenshot';

const CPI = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="8" y="2" width="8" height="4" rx="1" />
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
  </svg>
);
const CHK = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12l5 5L20 7" />
  </svg>
);
const REASONS = ['Wrong template', 'Wrong tone', 'Missing details', 'Other'];

interface Row {
  template: Template;
  score: number;
  hits: string[];
  moduleHit: boolean;
}
type AiState =
  | { status: 'loading'; sig: string }
  | { status: 'error'; sig: string; msg: string }
  | { status: 'done'; sig: string; res: AiResponse; fb?: { v: 'up' | 'down'; reason: string }; stats: FeedbackStats };

/** Copy button that briefly shows a tick after copying. */
function CopyBtn({ title, onCopy }: { title: string; onCopy: () => Promise<boolean> }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`msrc${done ? ' done' : ''}`}
      title={title}
      aria-label={title}
      onClick={async () => {
        if (await onCopy()) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
    >
      {done ? CHK : CPI}
    </button>
  );
}

export function FindReply() {
  const { user } = useAuth();
  const { toast } = useToast();
  const invalidate = useInvalidateTemplates();
  const section = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [message, setMessage] = useState('');
  const [ticket, setTicket] = useState('');
  const [customer, setCustomer] = useState('');
  const [pick, setPick] = useState<string | null>(null);
  const [edited, setEdited] = useState(false);
  const [draft, setDraft] = useState({ np: '', dbg: '' });
  const [ai, setAi] = useState<AiState | null>(null);
  const [drag, setDrag] = useState(false);

  const resetPick = useCallback(() => {
    setPick(null);
    setEdited(false);
  }, []);
  const warn = useCallback((m: string) => toast(m, 'warn'), [toast]);
  const added = useCallback(() => {
    resetPick();
    toast('Screenshot added – reading it now');
  }, [toast, resetPick]);
  const { shot, set: setShot, clear: clearShot } = useScreenshot(warn, added);

  const typed = message.trim();
  const ocr = shot?.text ?? '';
  const msg = `${typed} ${ocr}`.trim();
  const sig = `${typed}|${shot?.tok ?? ''}`;

  /* ---- local keyword match (fast, while typing) ---- */
  const dMsg = useDebounced(typed, 200);
  const suggest = useQuery({
    queryKey: ['match', 'suggest', dMsg, ocr],
    queryFn: ({ signal }) => matchApi.suggest(dMsg, ocr, signal),
    enabled: !!`${dMsg}${ocr}`.trim(),
    staleTime: 30_000,
  });

  /* ---- AI suggestion: runs automatically after typing stops (or a screenshot is added) ---- */
  const aiStatus = useQuery({ queryKey: ['match', 'ai-status'], queryFn: matchApi.aiStatus, staleTime: 5 * 60_000 });
  const aiEnabled = !!aiStatus.data?.enabled;
  const aiSig = useDebounced(sig, shot ? 150 : 1000);
  useEffect(() => {
    if (!aiEnabled || aiSig !== sig) return;
    if (typed.length < 8 && !shot) return;
    if (ai && ai.sig === sig) return;
    const ctl = new AbortController();
    setAi({ status: 'loading', sig });
    resetPick();
    (async () => {
      try {
        const imageBase64 = shot ? await imageToJpegBase64(shot.file).catch(() => undefined) : undefined;
        const res = await matchApi.ai({ message: typed, ocrText: ocr, ticket, imageBase64 }, ctl.signal);
        setAi((a) => (a?.sig === sig ? { status: 'done', sig, res, stats: res.feedback } : a));
      } catch (e) {
        if (ctl.signal.aborted) return;
        setAi((a) => (a?.sig === sig ? { status: 'error', sig, msg: (e as Error).message } : a));
      }
    })();
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per message/screenshot signature
  }, [aiSig, aiEnabled]);

  /* ---- paste / drag a screenshot anywhere on the page ---- */
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tg = e.target as HTMLElement;
      const inside = section.current?.contains(tg);
      if (!inside && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === 'file' && /^image\//.test(i.type));
      const f = item?.getAsFile();
      if (!f) return;
      e.preventDefault();
      setShot(f);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [setShot]);

  /* ---- build the suggestion ---- */
  const aiS = ai && ai.sig === sig ? ai : null;
  const aiDone = aiS?.status === 'done' ? aiS : null;
  const s = suggest.data;

  const view = useMemo(() => {
    if (!msg && !shot) return null;
    let rows: Row[];
    let detected: string[];
    if (aiDone) {
      const r = aiDone.res;
      const lv = (c: number) => (c >= 75 ? 7 : c >= 45 ? 3 : 1);
      rows = [
        ...(r.bestTemplate ? [{ template: r.bestTemplate, score: lv(r.data.confidence), hits: [], moduleHit: false }] : []),
        ...r.alternatives.map((a) => ({ template: a.template, score: lv(a.confidence), hits: [], moduleHit: false })),
      ];
      detected = r.data.module ? [r.data.module] : [];
    } else {
      rows = s?.matches ?? [];
      detected = s?.detectedModules ?? [];
    }
    const best = aiDone?.res.bestTemplate?.id ?? '';
    const cur = (pick && rows.find((x) => x.template.id === pick)) || (aiDone ? (best ? rows[0] : null) : rows[0]) || null;
    // Module mentioned in the message, else the matched template's module, else a guess from the text.
    const mod = detected[0] || cur?.template.module.trim() || (typed ? (s?.guessedModule ?? 'the affected feature') : 'the affected feature');
    const base = cur?.template ?? s?.fallback ?? null;
    const aiLive = !!aiDone && (!pick || pick === best);
    const detectedName = (aiDone?.res.data.customer_name || s?.customerName) ?? '';
    const fill = { customer: customer.trim() || detectedName, module: mod, agent: user?.name ?? '', ticket };

    const reply = aiLive && aiDone
      ? { text: fillPlaceholders(joinBody(aiDone.res.data.reply_no_problem.trim(), aiDone.res.data.reply_debug.trim()), fill), removed: false }
      : buildReply(base, !!shot, fill);
    const parts = splitBody(reply.text);
    const genDbg = !parts.dbg.trim();
    if (genDbg) parts.dbg = defaultDebug(!!shot);
    const level: MatchLevel | null = aiLive && aiDone ? aiLevel(aiDone.res.data.confidence) : cur ? matchLevel(cur.score) : null;
    return { rows, detected, cur, base, aiLive, best, reply, parts, genDbg, level, detectedName };
  }, [msg, shot, aiDone, s, typed, pick, customer, user?.name, ticket]);

  const shown = edited ? draft : (view?.parts ?? { np: '', dbg: '' });
  const recordUse = async (t: Template | null | undefined) => {
    if (!t) return;
    await templatesApi.use(t.id).catch(() => undefined);
    void invalidate();
  };
  const copyPart = async (part: 'np' | 'dbg') => {
    const v = shown[part].trim();
    if (!v) {
      toast('Nothing to copy', 'warn');
      return false;
    }
    const ok = await copyText(v);
    toast(ok ? (part === 'np' ? 'Customer reply copied!' : 'Debug notes copied!') : 'Press Ctrl+C to copy');
    void recordUse(view?.base);
    return ok;
  };
  /** Copies both parts with their headings; an empty part is copied as NIL. */
  const copyAll = async () => {
    const ok = await copyText(copyBoth(shown.np, shown.dbg));
    toast(ok ? 'Reply copied (No Problem + Debug)!' : 'Press Ctrl+C to copy');
    void recordUse(view?.base);
    return ok;
  };
  const sendFeedback = async (v: 'up' | 'down', reason?: string) => {
    if (!aiDone) return;
    setAi({ ...aiDone, fb: { v, reason: reason ?? '' } });
    try {
      const r = await matchApi.feedback({
        suggestionId: aiDone.res.suggestionId,
        templateId: aiDone.res.bestTemplate?.id,
        vote: v,
        reason,
        confidence: aiDone.res.data.confidence,
      });
      setAi((a) => (a?.status === 'done' && a.sig === aiDone.sig ? { ...a, stats: r.feedback } : a));
      if (v === 'up' || reason) toast('Thanks for the feedback');
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  /* ---- render ---- */
  const aiBanner = (
    <div className="aibanner" role="status" aria-live="polite">
      <span className="aisp" />
      <Tx>✨ AI is improving this suggestion…</Tx>
    </div>
  );

  const renderResult = () => {
    if (!msg && !shot) return null;
    const aiLoad = aiS?.status === 'loading';
    if (aiLoad && !msg) {
      return (
        <>
          {aiBanner}
          <div className="msug aiload">
            {[92, 78, 86, 54].map((w) => (
              <div key={w} className="skl" style={{ width: `${w}%` }} />
            ))}
          </div>
        </>
      );
    }
    if (!msg && shot?.status === 'reading') return <div className="mhint"><Tx>⏳ Reading the screenshot… the suggested reply will appear here in a moment.</Tx></div>;
    if (!view) return null;
    const { rows, detected, cur, base, aiLive, reply, genDbg, level } = view;
    const others = rows.filter((x) => !cur || x.template.id !== cur.template.id);
    const st = aiDone?.stats;
    const sum = st && st.up + st.down ? <span className="mut">This template: <Tx>{`👍 ${st.up} · 👎 ${st.down}`}</Tx></span> : null;

    return (
      <>
        {aiLoad && aiBanner}
        {aiS?.status === 'error' && <div className="mhint warn"><Tx>{`⚠ ${aiS.msg} Showing keyword matches instead.`}</Tx></div>}
        {detected.length > 0 && (
          <div className="dm">
            <Tx>📦 Detected module: </Tx>
            <b>{detected.join(', ')}</b>
          </div>
        )}
        <div className="msug">
          <div className="mrh">
            <b><Tx>{aiLive ? '✨ AI suggested reply' : '💡 Suggested reply'}</Tx></b>
            {level ? <span className={`mst ${level.key}`}>{level.label}</span> : <span className="mst s-poss">General reply</span>}
            {base?.title && !(aiLive && !view.best) && <span className="mut">from “{base.title}”</span>}
            <CopyBtn title="Copy both parts (No Problem + Debug)" onCopy={copyAll} />
          </div>
          {aiLive && aiDone && (
            <div className="aimeta">
              <div>
                <Tx>🔎 </Tx>
                <b>Issue:</b> {aiDone.res.data.issue_summary}
              </div>
              {aiDone.res.data.reason && <div className="mut">Why this reply: {aiDone.res.data.reason}</div>}
            </div>
          )}
          <div className="msplit">
            <div className="dbox ok">
              <div className="dbh">
                <label htmlFor="msr1">
                  <span className="dtag"><Tx>✅ For customer</Tx></span>
                  {H1}
                </label>
                <CopyBtn title="Copy customer reply" onCopy={() => copyPart('np')} />
              </div>
              <p className="dhint">Sent to the customer.</p>
              <textarea
                id="msr1"
                className="msr"
                aria-label="No Problem reply – you can edit it before copying"
                value={shown.np}
                onChange={(e) => {
                  setDraft({ ...shown, np: e.target.value });
                  setEdited(true);
                }}
              />
            </div>
            <div className="dbox dbg">
              <div className="dbh">
                <label htmlFor="msr2">
                  <span className="dtag">🛠 For tech team</span>
                  {H2}
                </label>
                <CopyBtn title="Copy debug notes" onCopy={() => copyPart('dbg')} />
              </div>
              <p className="dhint dh2">Internal only: for the tech team to debug. Not sent to the customer.</p>
              <textarea
                id="msr2"
                className="msr"
                aria-label="Debug reply – you can edit it before copying"
                value={shown.dbg}
                onChange={(e) => {
                  setDraft({ ...shown, dbg: e.target.value });
                  setEdited(true);
                }}
              />
            </div>
          </div>
          {aiLive && <div className="mnote"><Tx>✨ Written by AI from your templates. Please review it before sending.</Tx></div>}
          {aiLive && aiDone && (
            !aiDone.fb ? (
              <div className="aifb">
                <span>Was this reply helpful?</span>
                <button type="button" className="sm" onClick={() => sendFeedback('up')}><Tx>👍 Yes</Tx></button>
                <button type="button" className="sm" onClick={() => sendFeedback('down')}><Tx>👎 No</Tx></button>
                {sum}
              </div>
            ) : aiDone.fb.v === 'up' ? (
              <div className="aifb ok"><Tx>👍 Thanks, marked as helpful. </Tx>{sum}</div>
            ) : aiDone.fb.reason ? (
              <div className="aifb ok"><Tx>{`👎 Thanks, noted: ${aiDone.fb.reason}. `}</Tx>{sum}</div>
            ) : (
              <div className="aifb">
                <span><Tx>👎 What was wrong?</Tx></span>
                {REASONS.map((r) => (
                  <button key={r} type="button" className="sm" onClick={() => sendFeedback('down', r)}>{r}</button>
                ))}
              </div>
            )
          )}
          {genDbg && <div className="mnote">ℹ This template has no debug part saved, so a general tech-team checklist is suggested. Edit the template to add its own.</div>}
          {reply.removed && <div className="mnote">ℹ The line asking for a screenshot was removed because you already have one.</div>}
        </div>
        {others.length > 0 && (
          <>
            <div className="mmore">Other matching {others.length === 1 ? 'template' : 'templates'}</div>
            <div className="mgrid">
              {others.map((x) => {
                const t = x.template;
                const v = matchLevel(x.score);
                return (
                  <div className="mr" key={t.id}>
                    <div className="mrh">
                      <b>{t.title || <span className="mut">Untitled template</span>}</b>
                      <span className={`pill ${t.severity || 'Medium'}`}>{t.severity || 'Medium'}</span>
                      <span className="ty"><Tx>📝 Text</Tx></span>
                    </div>
                    <div className="mrh">
                      <span className={`mst ${v.key}`}>{v.label}</span>
                      {t.module && <span className="mut"><Tx>{`📦 ${t.module}`}</Tx></span>}
                    </div>
                    <div className="mt2">
                      {x.moduleHit && <span className="chip">module: {t.module}</span>}
                      {x.hits.map((h) => <span key={h} className="chip">{h}</span>)}
                    </div>
                    <div className="mp">
                      {t.customerReply.slice(0, 150)}
                      {t.customerReply.length > 150 ? '…' : ''}
                    </div>
                    <div className="acts">
                      <button
                        className="p sm"
                        onClick={() => {
                          setPick(t.id);
                          setEdited(false);
                          document.getElementById('msr1')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }}
                      >
                        <Tx>✍️ Use this reply</Tx>
                      </button>
                      <button
                        className="sm"
                        onClick={async () => {
                          toast((await copyText(copyBoth(t.customerReply, t.debugNotes))) ? 'Template copied (No Problem + Debug)!' : 'Press Ctrl+C to copy');
                          void recordUse(t);
                        }}
                      >
                        <Tx>📋 Copy</Tx>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </>
    );
  };

  const shotStatus = !shot
    ? ''
    : shot.status === 'reading'
      ? `⏳ Reading text from the screenshot… ${shot.pct}%`
      : shot.status === 'fail'
        ? '⚠ Could not read text from this screenshot (an internet connection is needed). Type a few words about the issue in the box above and the reply will update.'
        : shot.text
          ? '✔ Text found in the screenshot and used to find a reply.'
          : '⚠ No readable text found. Type a few words about the issue in the box above.';

  return (
    <section
      ref={section}
      className={`card match${drag ? ' drag' : ''}`}
      id="sec-match"
      onDragOver={(e) => {
        if ([...e.dataTransfer.types].includes('Files')) {
          e.preventDefault();
          setDrag(true);
        }
      }}
      onDragLeave={(e) => {
        if (!section.current?.contains(e.relatedTarget as Node)) setDrag(false);
      }}
      onDrop={(e) => {
        const f = e.dataTransfer.files[0];
        setDrag(false);
        if (!f) return;
        e.preventDefault();
        setShot(f);
      }}
    >
      <div className="sh">
        <h2><Tx>🧠 Find a reply from the customer&apos;s message</Tx></h2>
        <span className="mut">Paste what the customer wrote, or a screenshot of the issue, and get a reply you can send.</span>
      </div>
      <div className="cm">
        <span className="cm-av"><Tx>👤</Tx></span>
        <div className="cm-body">
          <div className="cm-top">
            <b>Customer message</b>
            <span>Type or paste what the customer wrote</span>
          </div>
          <textarea
            id="mq"
            placeholder="e.g. Module X is not working and shows an error after login"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              resetPick();
            }}
          />
          <div className="mshot">
            <button type="button" className="sm" id="mup" onClick={() => fileInput.current?.click()}>
              <Tx>📎 Upload screenshot</Tx>
            </button>
            <input
              ref={fileInput}
              type="file"
              id="mupf"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                setShot(f);
              }}
            />
            <span>
              or paste one with <kbd>Ctrl</kbd>+<kbd>V</kbd>, or drag it here
            </span>
          </div>
          <div className="mfill">
            <div>
              <label htmlFor="mcust">Customer name <span className="opt">(optional)</span></label>
              <input id="mcust" placeholder={view?.detectedName ? `${view.detectedName} (detected)` : 'e.g. Priya'} value={customer} onChange={(e) => setCustomer(e.target.value)} />
            </div>
            <div>
              <label htmlFor="mtk">Ticket number <span className="opt">(optional)</span></label>
              <input id="mtk" placeholder="e.g. 10452" value={ticket} onChange={(e) => setTicket(e.target.value)} />
            </div>
          </div>
        </div>
      </div>
      <div id="mimg">
        {shot && (
          <div className="shot">
            <img src={shot.url} alt="Screenshot you added" />
            <div className="shotinfo">
              <b>Screenshot added</b>
              <span className="mut" id="sstat"><Tx>{shotStatus}</Tx></span>
              {shot.text && (
                <details>
                  <summary><Tx>📝 Text read from the screenshot</Tx></summary>
                  <p>{shot.text}</p>
                  <span className="mut">Automatic reading can contain mistakes.</span>
                </details>
              )}
            </div>
            <button
              type="button"
              className="sm"
              onClick={() => {
                clearShot();
                resetPick();
              }}
            >
              <Tx>✕ Remove</Tx>
            </button>
          </div>
        )}
      </div>
      <div id="mres">{renderResult()}</div>
    </section>
  );
}
