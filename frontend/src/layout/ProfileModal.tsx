import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { useAuth } from '@/auth/AuthProvider';
import { PasswordInput } from '@/components/form/PasswordInput';
import { Tx } from '@/components/Icon';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import type { Role } from '@/types/api';

const ROLE_LABEL: Record<Role, string> = { admin: 'Admin', agent: 'Agent', support: 'Support' };

export function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, setUser, setToken, logout } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [team, setTeam] = useState('');
  const [bad, setBad] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [busy, setBusy] = useState(false);

  const stats = useQuery({ queryKey: ['me', 'stats'], queryFn: authApi.stats, enabled: open });

  useEffect(() => {
    if (open && user) {
      setName(user.name);
      setDesignation(user.designation);
      setTeam(user.team);
      setBad(false);
      setPw({ current: '', next: '', confirm: '' });
    }
  }, [open, user]);

  const initial = (user?.name ?? '').trim().charAt(0).toUpperCase() || '👤';

  const save = async () => {
    if (!name.trim()) {
      setBad(true);
      return toast('Required: Full name');
    }
    // Only a typed new password means "change my password". The browser may auto-fill Current password,
    // and that alone must not stop someone saving their name or team.
    const changing = !!(pw.next || pw.confirm);
    if (changing && !pw.current) return toast('To change your password, also fill Current password', 'warn');
    if (changing && !pw.next) return toast('Type the new password', 'warn');
    if (changing && pw.next !== pw.confirm) return toast('The new passwords do not match', 'warn');
    setBusy(true);
    try {
      setUser((await authApi.updateProfile({ name: name.trim(), designation: designation.trim(), team: team.trim() })).user);
      if (changing) {
        const s = await authApi.changePassword(pw.current, pw.next);
        setToken(s.accessToken);
        setUser(s.user);
      }
      toast('Profile updated successfully');
      onClose();
    } catch (e) {
      toast((e as Error).message, 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal open={open} onClose={onClose} id="pmodal" boxClass="pbox" labelledBy="pth">
        <div className="phead">
          <span className="pavl" id="pav">
            <Tx>{initial}</Tx>
          </span>
          <div>
            <h3 id="pth">My profile</h3>
            <span className="mut" id="psub">
              {[ROLE_LABEL[user?.role ?? 'agent'], user?.designation].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
        <div className="pstats" id="pstats">
          <div>
            <b>{stats.data?.created ?? 0}</b>
            <span>Created</span>
          </div>
          <div>
            <b>{stats.data?.updated ?? 0}</b>
            <span>Updated</span>
          </div>
        </div>
        <div className="two2">
          <div>
            <label htmlFor="pn">
              Full name<span className="req" title="Required">*</span>
            </label>
            <input id="pn" className={bad ? 'bad' : undefined} placeholder="e.g. Priya Sharma" value={name} onChange={(e) => { setName(e.target.value); setBad(false); }} />
          </div>
          <div>
            <label htmlFor="pe">Email</label>
            <input id="pe" type="email" value={user?.email ?? ''} readOnly title="Ask an admin to change your sign-in email" />
          </div>
        </div>
        <div className="two2">
          <div>
            <label htmlFor="pr">Role / designation</label>
            <input id="pr" placeholder="e.g. Support Executive" value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </div>
          <div>
            <label htmlFor="pt">Team / department</label>
            <input id="pt" placeholder="e.g. Customer Support" value={team} onChange={(e) => setTeam(e.target.value)} />
          </div>
        </div>
        <fieldset className="pwsec">
          <legend>
            <Tx>🔒 Password</Tx>
          </legend>
          <p className="mut">Fill these only to change your password. Use the eye icon to show or hide what you type.</p>
          <label htmlFor="pcur">Current password</label>
          <PasswordInput id="pcur" name="profile-current-password" autoComplete="off" data-lpignore="true" placeholder="Your current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <div className="two2">
            <div>
              <label htmlFor="pnew">New password</label>
              <PasswordInput id="pnew" autoComplete="new-password" placeholder="8+ characters, letters and numbers" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </div>
            <div>
              <label htmlFor="pcon">Confirm new password</label>
              <PasswordInput
                id="pcon"
                autoComplete="new-password"
                placeholder="Type the new password again"
                className={pw.confirm && pw.confirm !== pw.next ? 'bad' : undefined}
                value={pw.confirm}
                onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
              />
            </div>
          </div>
          {pw.confirm && pw.confirm !== pw.next && <p className="pwmis">The new passwords do not match.</p>}
        </fieldset>
        <div className="acts">
          <button className="d" id="plogout" onClick={() => setConfirmLogout(true)}>
            <Tx>⎋ Log out</Tx>
          </button>
          <button className="p" id="psave" disabled={busy} onClick={save}>
            <Tx>💾 Save profile</Tx>
          </button>
        </div>
      </Modal>

      <Modal open={confirmLogout} onClose={() => setConfirmLogout(false)} id="lmodal" labelledBy="lmh">
        <h3 id="lmh">⎋ Log out of Responza?</h3>
        <p className="mut">You will be signed out of this browser. Your templates stay saved. You can sign in again anytime.</p>
        <div className="acts" style={{ justifyContent: 'flex-end' }}>
          <button onClick={() => setConfirmLogout(false)}>Cancel</button>
          <button
            className="d sure"
            autoFocus
            onClick={async () => {
              setConfirmLogout(false);
              onClose();
              await logout();
            }}
          >
            Yes, log out
          </button>
        </div>
      </Modal>
    </>
  );
}
