import { useEffect, useRef, useState } from 'react';
import { Combobox } from '@/components/form/Combobox';
import { Dropdown } from '@/components/form/Dropdown';
import { TagInput, type TagInputHandle } from '@/components/form/TagInput';
import { Tx } from '@/components/Icon';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import type { NameCount, Template } from '@/types/api';
import { useSaveTemplate } from './hooks';
import {
  DescriptionSplit,
  SEVERITY_OPTIONS,
  TYPE_OPTIONS,
  missingFields,
  requiredMessage,
  toInput,
  type FieldKey,
  type FormState,
} from './TemplateForm';

const fromTemplate = (t: Template): FormState => ({
  module: t.module,
  severity: t.severity,
  type: TYPE_OPTIONS.some((o) => o.value === t.type) ? t.type : 'text',
  title: t.title,
  keywords: [...t.keywords],
  customerReply: t.customerReply,
  debugNotes: t.debugNotes,
});

export function EditTemplateModal({ template, modules, onClose }: { template: Template | null; modules: NameCount[]; onClose: () => void }) {
  const { toast } = useToast();
  const save = useSaveTemplate();
  const [f, setF] = useState<FormState | null>(null);
  const [bad, setBad] = useState<Set<FieldKey>>(new Set());
  const tags = useRef<TagInputHandle>(null);
  const title = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setF(template ? fromTemplate(template) : null);
    setBad(new Set());
    if (template) setTimeout(() => title.current?.focus(), 30);
  }, [template]);

  const set = (p: Partial<FormState>) => {
    setF((s) => (s ? { ...s, ...p } : s));
    setBad((b) => {
      const n = new Set(b);
      (Object.keys(p) as FieldKey[]).forEach((k) => n.delete(k));
      return n;
    });
  };

  const submit = async () => {
    if (!template || !f) return;
    const next = { ...f, keywords: tags.current?.commit() ?? f.keywords };
    const missing = missingFields(next);
    setBad(new Set(missing));
    if (missing.length) return toast(requiredMessage(missing));
    try {
      await save.mutateAsync({ id: template.id, input: toInput(next) });
      onClose();
      toast('Template updated');
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  return (
    <Modal open={!!template} onClose={onClose} id="emodal" boxClass="ebox" labelledBy="eh">
      {f && (
        <>
          <h3 id="eh">
            <Tx>✏️ Edit template</Tx>
          </h3>
          <div className="two2">
            <div>
              <label htmlFor="em">
                Module name<span className="req" title="Required">*</span>
              </label>
              <Combobox id="em" kind="module" allowNew value={f.module} onChange={(v) => set({ module: v })} options={modules} placeholder="Select a module or type a new one" bad={bad.has('module')} />
            </div>
            <div>
              <label htmlFor="es">
                Severity<span className="req" title="Required">*</span>
              </label>
              <Dropdown id="es" value={f.severity} options={SEVERITY_OPTIONS} onChange={(v) => set({ severity: v })} bad={bad.has('severity')} />
            </div>
          </div>
          <div className="two2">
            <div>
              <label htmlFor="ety">
                Template type<span className="req" title="Required">*</span>
              </label>
              <Dropdown id="ety" value={f.type} options={TYPE_OPTIONS} placeholder="Select template type" onChange={(v) => set({ type: v })} bad={bad.has('type')} />
            </div>
            <div>
              <label htmlFor="et">
                Template title <span className="opt">(optional)</span>
              </label>
              <input id="et" ref={title} placeholder="Optional" value={f.title} onChange={(e) => set({ title: e.target.value })} />
            </div>
          </div>
          <label htmlFor="ek">
            Tags<span className="req" title="Required">*</span>
          </label>
          <TagInput ref={tags} id="ek" boxId="etags" tags={f.keywords} onChange={(k) => set({ keywords: k })} bad={bad.has('keywords')} />
          <DescriptionSplit idPrefix="e" f={f} set={set} bad={bad} />
          <div className="acts" style={{ justifyContent: 'flex-end' }}>
            <button id="ecancel" onClick={onClose}>
              Cancel
            </button>
            <button className="p" id="esave" onClick={submit} disabled={save.isPending}>
              <Tx>💾 Save changes</Tx>
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
