import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '@/api/endpoints';
import { useAuth } from '@/auth/AuthProvider';
import { Dropdown } from '@/components/form/Dropdown';
import { Tx } from '@/components/Icon';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { ago } from '@/lib/text';
import type { Permission, PermissionInfo, Role, User } from '@/types/api';

const ROLE_OPTIONS = [
  { value: 'agent', label: 'Agent' },
  { value: 'admin', label: 'Admin' },
];
const emptyNew = { name: '', email: '', password: '', role: 'agent' as Role, designation: '', team: '' };

/** Popup where an admin ticks what one agent may do. */
function PermissionsModal({
  user,
  catalog,
  defaults,
  onClose,
  onSaved,
}: {
  user: User | null;
  catalog: PermissionInfo[];
  defaults: Permission[];
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const { toast } = useToast();
  const [picked, setPicked] = useState<Set<Permission>>(new Set());
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Start from the user's current permissions each time the popup opens for someone.
  if (user && loadedFor !== user.id) {
    setLoadedFor(user.id);
    setPicked(new Set(user.permissions));
  }
  if (!user && loadedFor) setLoadedFor(null);

  const groups = useMemo(() => {
    const m = new Map<string, PermissionInfo[]>();
    catalog.forEach((p) => m.set(p.group, [...(m.get(p.group) ?? []), p]));
    return [...m.entries()];
  }, [catalog]);

  const sameAsDefaults = picked.size === defaults.length && defaults.every((p) => picked.has(p));
  const toggle = (p: Permission, on: boolean) =>
    setPicked((s) => {
      const n = new Set(s);
      if (on) n.add(p);
      else n.delete(p);
      return n;
    });

  const save = async (permissions: Permission[] | null) => {
    if (!user) return;
    setBusy(true);
    try {
      await usersApi.update(user.id, { permissions });
      await onSaved();
      toast(permissions ? `Access updated for ${user.name}` : `${user.name} is back on Agent defaults`);
      onClose();
    } catch (e) {
      toast((e as Error).message, 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!user} onClose={onClose} id="permModal" boxClass="ebox" labelledBy="permh">
      {user && (
        <>
          <h3 id="permh">
            <Tx>{`🏷️ Access for ${user.name}`}</Tx>
          </h3>
          <p className="mut">
            {user.email} · Agent. Changes apply on their next action; they don&apos;t need to sign in again.
          </p>
          {groups.map(([group, perms]) => (
            <div key={group} style={{ marginTop: 12 }}>
              <label>{group}</label>
              {perms.map((p) => (
                <label key={p.key} className="sa" style={{ alignItems: 'flex-start', fontWeight: 500, margin: '6px 0' }}>
                  <input type="checkbox" className="chk" style={{ marginTop: 3 }} checked={picked.has(p.key)} onChange={(e) => toggle(p.key, e.target.checked)} />
                  <span>
                    <b style={{ fontWeight: 600 }}>{p.label}</b>
                    {defaults.includes(p.key) && <span className="mut"> · default</span>}
                    <br />
                    <span className="mut">{p.description}</span>
                  </span>
                </label>
              ))}
            </div>
          ))}
          <div className="acts" style={{ justifyContent: 'space-between' }}>
            <button disabled={busy || (!user.customPermissions && sameAsDefaults)} onClick={() => save(null)} title="Use the standard Agent permissions">
              <Tx>↩ Reset to Agent defaults</Tx>
            </button>
            <div className="fbtn">
              <button onClick={onClose}>Cancel</button>
              <button className="p" disabled={busy} onClick={() => save(sameAsDefaults ? null : [...picked])}>
                <Tx>💾 Save access</Tx>
              </button>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}

/** Admin screen: add people, set Admin/Agent access, per-user permissions, disable, reset password. */
export function UsersPage() {
  const { user: me } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ['users'], queryFn: async () => (await usersApi.list()).items });
  const catalog = useQuery({ queryKey: ['users', 'catalog'], queryFn: usersApi.accessCatalog, staleTime: Infinity });
  const [form, setForm] = useState(emptyNew);
  const [reset, setReset] = useState<{ user: User; password: string } | null>(null);
  const [editing, setEditing] = useState<User | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['users'] });

  const total = catalog.data?.permissions.length ?? 0;
  const labelOf = (p: Permission) => catalog.data?.permissions.find((x) => x.key === p)?.label ?? p;

  const create = useMutation({
    mutationFn: () => usersApi.create(form),
    onSuccess: async (r) => {
      await refresh();
      setForm(emptyNew);
      toast(`Account created for ${r.user.name}`);
    },
    onError: (e: Error) => toast(e.message, 'warn'),
  });

  const update = async (u: User, patch: Partial<Pick<User, 'role' | 'active'>>) => {
    try {
      await usersApi.update(u.id, patch);
      await refresh();
      toast(`${u.name} updated`);
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  const submitNew = () => {
    const missing = [!form.name.trim() && 'Full name', !form.email.trim() && 'Email', !form.password && 'Password'].filter(Boolean);
    if (missing.length) return toast(`Required: ${missing.join(', ')}`);
    create.mutate();
  };

  return (
    <main className="wrap" id="pg-users">
      <section className="card create" style={{ marginTop: 28 }}>
        <div className="sh">
          <h2>
            <Tx>➕ Add a team member</Tx>
          </h2>
          <span className="mut">People sign in with this email and password. Ask them to change the password from My profile.</span>
        </div>
        <div className="two three">
          <div>
            <label htmlFor="un">
              Full name<span className="req" title="Required">*</span>
            </label>
            <input id="un" placeholder="e.g. Priya Sharma" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label htmlFor="ue">
              Email<span className="req" title="Required">*</span>
            </label>
            <input id="ue" type="email" placeholder="you@company.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label htmlFor="ur">Access</label>
            <Dropdown id="ur" value={form.role} options={ROLE_OPTIONS} onChange={(v) => setForm({ ...form, role: v as Role })} />
          </div>
        </div>
        <div className="two three">
          <div>
            <label htmlFor="up">
              Temporary password<span className="req" title="Required">*</span>
            </label>
            <input id="up" type="password" autoComplete="new-password" placeholder="8+ characters, letters and numbers" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div>
            <label htmlFor="ud">Role / designation</label>
            <input id="ud" placeholder="e.g. Support Executive" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
          </div>
          <div>
            <label htmlFor="ut">Team / department</label>
            <input id="ut" placeholder="e.g. Customer Support" value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value })} />
          </div>
        </div>
        <div className="acts">
          <button className="p" onClick={submitNew} disabled={create.isPending}>
            Create account
          </button>
        </div>
      </section>

      <section className="card">
        <div className="sh">
          <h2>
            <Tx>{`🧑 Manage access (${users.data?.length ?? 0})`}</Tx>
          </h2>
          <span className="mut">
            Admins can do everything, including managing access. Agents get the standard Agent permissions; use Permissions to change them for one person.
          </span>
        </div>
        <div className="acc-wrap">
          <table className="cvt acc">
            <colgroup>
              <col className="c-name" />
              <col className="c-role" />
              <col className="c-perm" />
              <col className="c-stat" />
              <col className="c-seen" />
              <col className="c-act" />
            </colgroup>
            <thead>
              <tr>
                <th>Person</th>
                <th>Access</th>
                <th>Permissions</th>
                <th>Status</th>
                <th>Last sign-in</th>
                <th className="r">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(users.data ?? []).map((u) => {
                const self = u.id === me?.id;
                return (
                  <tr key={u.id} className={u.active ? undefined : 'off'}>
                    <td>
                      <div className="acc-who">
                        <i className="acc-av" aria-hidden="true">
                          {u.name.trim().charAt(0).toUpperCase()}
                        </i>
                        <div className="acc-nm" title={`${u.name}${u.designation ? ` · ${u.designation}` : ''}\n${u.email}`}>
                          <span className="acc-l1">
                            <b>{u.name}</b>
                            {u.designation && <span className="mut"> · {u.designation}</span>}
                          </span>
                          <span className="acc-mail">{u.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      {self ? (
                        <span className="acc-role">{u.role === 'admin' ? 'Admin' : 'Agent'}</span>
                      ) : (
                        <Dropdown
                          value={u.role}
                          options={ROLE_OPTIONS}
                          onChange={(v) => v !== u.role && update(u, { role: v as Role })}
                        />
                      )}
                    </td>
                    <td title={u.permissions.map(labelOf).join('\n')}>
                      {u.role === 'admin' ? (
                        <span className="mst s-strong">All permissions</span>
                      ) : u.customPermissions ? (
                        <span className="mst s-poss">
                          Custom · {u.permissions.length}/{total}
                        </span>
                      ) : (
                        <span className="mst s-good">
                          Default · {u.permissions.length}/{total}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`acc-st ${u.active ? 'on' : 'off'}`}>{u.active ? 'Active' : 'Disabled'}</span>
                    </td>
                    <td className="acc-seen">{u.lastLoginAt ? ago(u.lastLoginAt) : <span className="z">Never</span>}</td>
                    <td className="r">
                      {self ? (
                        <span className="mst s-good">You</span>
                      ) : (
                        <div className="acc-acts">
                          {u.role === 'agent' && (
                            <button className="sm p" onClick={() => setEditing(u)} disabled={!catalog.data}>
                              Permissions
                            </button>
                          )}
                          <button className="sm" onClick={() => setReset({ user: u, password: '' })}>
                            Reset password
                          </button>
                          <button className={`sm${u.active ? ' d' : ''}`} onClick={() => update(u, { active: !u.active })}>
                            {u.active ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <PermissionsModal
        user={editing}
        catalog={catalog.data?.permissions ?? []}
        defaults={catalog.data?.defaults.agent ?? []}
        onClose={() => setEditing(null)}
        onSaved={refresh}
      />

      <Modal open={!!reset} onClose={() => setReset(null)} id="rpModal" labelledBy="rph">
        <h3 id="rph">Reset password for {reset?.user.name}</h3>
        <p className="mut">They will be signed out everywhere and must use the new password.</p>
        <label htmlFor="rpv">New password</label>
        <input id="rpv" type="password" autoComplete="new-password" value={reset?.password ?? ''} onChange={(e) => reset && setReset({ ...reset, password: e.target.value })} />
        <div className="acts" style={{ justifyContent: 'flex-end' }}>
          <button onClick={() => setReset(null)}>Cancel</button>
          <button
            className="p"
            onClick={async () => {
              if (!reset) return;
              try {
                await usersApi.resetPassword(reset.user.id, reset.password);
                toast(`Password reset for ${reset.user.name}`);
                setReset(null);
              } catch (e) {
                toast((e as Error).message, 'warn');
              }
            }}
          >
            Reset password
          </button>
        </div>
      </Modal>
    </main>
  );
}
