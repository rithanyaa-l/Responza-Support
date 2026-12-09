import { useRef, useState } from 'react';
import { Combobox } from '@/components/form/Combobox';
import { Dropdown } from '@/components/form/Dropdown';
import { TagInput, type TagInputHandle } from '@/components/form/TagInput';
import { Tx } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import type { NameCount, Severity, TemplateInput, TemplateType } from '@/types/api';
import { useSaveTemplate } from './hooks';

export const SEVERITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical'].map((s) => ({ value: s, label: s }));
export const TYPE_OPTIONS = [{ value: 'text', label: '📝 Text template' }];

export interface FormState {
  module: string;
  severity: string;
  type: string;
  title: string;
  keywords: string[];
  customerReply: string;
  debugNotes: string;
}
// Text is the only template type, so it is pre-selected (the field is still required).
export const emptyForm: FormState = { module: '', severity: '', type: 'text', title: '', keywords: [], customerReply: '', debugNotes: '' };

export type FieldKey = 'module' | 'severity' | 'type' | 'keywords' | 'customerReply' | 'debugNotes';
const LABELS: Record<FieldKey, string> = {
  module: 'Module name',
  severity: 'Severity',
  type: 'Template type',
  keywords: 'Keywords',
  customerReply: 'Problem? No Problem!',
  debugNotes: "Problem? Let's Debug!",
};

/** Fields that may be left empty. */
const OPTIONAL: FieldKey[] = ['debugNotes'];

/** Required-field rules; returns the missing fields in display order. Template type is always required. */
export function missingFields(f: FormState): FieldKey[] {
  return (Object.keys(LABELS) as FieldKey[])
    .filter((k) => !OPTIONAL.includes(k))
    .filter((k) => (k === 'keywords' ? !f.keywords.length : !String(f[k]).trim()));
}
export const requiredMessage = (keys: FieldKey[]) => `Required: ${keys.map((k) => LABELS[k]).join(', ')}`;

export const toInput = (f: FormState): TemplateInput => ({
  title: f.title.trim(),
  keywords: f.keywords,
  module: f.module.trim(),
  severity: f.severity as Severity,
  type: f.type as TemplateType,
  customerReply: f.customerReply.trim(),
  debugNotes: f.debugNotes.trim(),
});

/** The two description boxes (customer reply + internal debug notes), shared by the form and the edit popup. */
export function DescriptionSplit({ idPrefix, f, set, bad }: { idPrefix: 'n' | 'e'; f: FormState; set: (p: Partial<FormState>) => void; bad: Set<FieldKey> }) {
  return (
    <div className="dsplit">
      <div className="dbox ok">
        <label htmlFor={`${idPrefix}b1`}>
          <span className="dtag">
            <Tx>✅ For customer</Tx>
          </span>
          Problem? No Problem!<span className="req" title="Required">*</span>
        </label>
        <p className="dhint">Sent to the customer.</p>
        <textarea
          id={`${idPrefix}b1`}
          className={bad.has('customerReply') ? 'bad' : undefined}
          placeholder="Write the reply to send to the customer"
          value={f.customerReply}
          onChange={(e) => set({ customerReply: e.target.value })}
        />
      </div>
      <div className={`dbox dbg optbox${f.debugNotes.trim() ? ' filled' : ''}`}>
        <label htmlFor={`${idPrefix}b2`}>
          <span className="dtag">🛠 For tech team</span>
          Problem? Let&apos;s Debug! <span className="optpill">Optional</span>
        </label>
        <p className="dhint dh2">Internal only: for the tech team to debug. Not sent to the customer. Leave empty if there is nothing to add.</p>
        <textarea
          id={`${idPrefix}b2`}
          placeholder="Optional: debugging steps for the tech team (internal, not sent to the customer)"
          value={f.debugNotes}
          onChange={(e) => set({ debugNotes: e.target.value })}
        />
      </div>
    </div>
  );
}

export function TemplateForm({ modules }: { modules: NameCount[] }) {
  const { toast } = useToast();
  const save = useSaveTemplate();
  const [f, setF] = useState<FormState>(emptyForm);
  const [bad, setBad] = useState<Set<FieldKey>>(new Set());
  const tags = useRef<TagInputHandle>(null);

  const set = (p: Partial<FormState>) => {
    setF((s) => ({ ...s, ...p }));
    setBad((b) => {
      const n = new Set(b);
      (Object.keys(p) as FieldKey[]).forEach((k) => n.delete(k));
      return n;
    });
  };

  const submit = async () => {
    const keywords = tags.current?.commit() ?? f.keywords;
    const next = { ...f, keywords };
    const missing = missingFields(next);
    setBad(new Set(missing));
    if (missing.length) return toast(requiredMessage(missing));
    try {
      await save.mutateAsync({ input: toInput(next) });
      setF(emptyForm);
      toast('Template saved');
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  return (
    <section className="card create" id="sec-create">
      <div className="sh">
        <h2 id="ft">
          <Tx>➕ Add new template</Tx>
        </h2>
        <span className="mut">Create a reusable answer with tags, module and severity.</span>
      </div>
      <div className="two three">
        <div>
          <label htmlFor="nmod">
            Module name<span className="req" title="Required">*</span>
          </label>
          <Combobox id="nmod" kind="module" allowNew value={f.module} onChange={(v) => set({ module: v })} options={modules} placeholder="Select a module or type a new one" bad={bad.has('module')} />
          <p className="fhint">Pick an existing module, or type a new name and choose “Add as a new module”.</p>
        </div>
        <div>
          <label htmlFor="ns">
            Severity<span className="req" title="Required">*</span>
          </label>
          <Dropdown id="ns" value={f.severity} options={SEVERITY_OPTIONS} placeholder="Select severity" onChange={(v) => set({ severity: v })} bad={bad.has('severity')} />
        </div>
        <div>
          <label htmlFor="nty">
            Template type<span className="req" title="Required">*</span>
          </label>
          <Dropdown id="nty" value={f.type} options={TYPE_OPTIONS} placeholder="Select template type" onChange={(v) => set({ type: v })} bad={bad.has('type')} />
        </div>
      </div>
      <div className="two">
        <div>
          <label htmlFor="nt">
            Template title <span className="opt">(optional)</span>
          </label>
          <input id="nt" placeholder="e.g. Module not working" value={f.title} onChange={(e) => set({ title: e.target.value })} />
        </div>
        <div>
          <label htmlFor="nk">
            Trigger keywords (tags)<span className="req" title="Required">*</span> – press Enter to add
          </label>
          <TagInput ref={tags} id="nk" boxId="tagbox" tags={f.keywords} onChange={(k) => set({ keywords: k })} bad={bad.has('keywords')} />
        </div>
      </div>
      <DescriptionSplit idPrefix="n" f={f} set={set} bad={bad} />
      <div className="acts">
        <button className="p" id="save" onClick={submit} disabled={save.isPending}>
          Save template
        </button>
        <button
          type="button"
          id="clr"
          onClick={() => {
            setF(emptyForm);
            setBad(new Set());
            toast('Form cleared');
          }}
        >
          <Tx>✕ Clear</Tx>
        </button>
      </div>
    </section>
  );
}
