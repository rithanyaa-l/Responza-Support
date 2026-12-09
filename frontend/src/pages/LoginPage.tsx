import { useState, type FormEvent } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { PasswordInput } from '@/components/form/PasswordInput';
import { Tx } from '@/components/Icon';
import { useToast } from '@/components/Toast';

/** Uses the original sign-in overlay (.login/.lbox), now with email and password. */
export function LoginPage() {
  const { login, loggedOut } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bad, setBad] = useState({ email: false, password: false });
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const b = { email: !email.trim(), password: !password };
    setBad(b);
    if (b.email || b.password) return toast(`Required: ${[b.email && 'Email', b.password && 'Password'].filter(Boolean).join(', ')}`);
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      toast((err as Error).message, 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login" id="login">
      <form className="lbox" role="dialog" aria-modal="true" aria-labelledby="lh" onSubmit={submit} noValidate>
        <div className="lbrand">
          <Tx>🎧 Responza</Tx>
        </div>
        <h2 id="lh">{loggedOut ? "You've been logged out" : 'Sign in to Responza'}</h2>
        <p className="mut">Sign in with the account your admin created for you.</p>
        <label htmlFor="ln">
          Email<span className="req" title="Required">*</span>
        </label>
        <input id="ln" type="email" autoComplete="username" placeholder="you@company.com" className={bad.email ? 'bad' : undefined} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        <label htmlFor="le">
          Password<span className="req" title="Required">*</span>
        </label>
        <PasswordInput id="le" autoComplete="current-password" className={bad.password ? 'bad' : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="acts">
          <button className="p" id="lgo" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
      </form>
    </div>
  );
}
