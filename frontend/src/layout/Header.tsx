import { useEffect, useState, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useCan } from '@/auth/useCan';
import { Tx } from '@/components/Icon';
import { tn } from '@/lib/text';
import { useTheme } from '@/lib/theme';

const SUN = (
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
const MOON = (
  <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

interface Props {
  templateCount: number;
  onHelp: () => void;
  onProfile: () => void;
}

export function Header({ templateCount, onHelp, onProfile }: Props) {
  const { user } = useAuth();
  const { can } = useCan();
  const { theme, toggle: toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  /** Jumps to a section of the home page, switching back to it first if needed. */
  const go = (target: string) => (e: MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    const scroll = () => {
      const el = target === 'top' ? null : document.getElementById(target);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    if (loc.pathname !== '/') {
      nav('/');
      setTimeout(scroll, 60);
    } else scroll();
  };
  const page = (path: string) => (e: MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    nav(path);
    window.scrollTo(0, 0);
  };
  const on = (path: string) => (loc.pathname === path ? ' on' : '');
  const initial = user?.name.trim().charAt(0).toUpperCase() || '👤';

  return (
    <nav className={`hmenu${open ? ' open' : ''}`} id="hmenu" aria-label="Main menu">
      <div className="wrap">
        <a className="hm-brand" href="#top" onClick={go('top')}>
          <Tx>🎧 Responza</Tx>
        </a>
        <button
          type="button"
          className="hm-burger"
          aria-label="Toggle menu"
          aria-expanded={open}
          aria-controls="hmList"
          onClick={() => setOpen((o) => !o)}
        >
          <Tx>☰</Tx>
        </button>
        <ul className="hm-list" id="hmList">
          <li>
            <a className="hmi" href="#sec-match" onClick={go('sec-match')}>
              <Tx>🧠 Find a reply</Tx>
            </a>
          </li>
          {can('templates.create') && (
            <li>
              <a className="hmi" href="#sec-create" onClick={go('sec-create')}>
                <Tx>➕ Add template</Tx>
              </a>
            </li>
          )}
          <li>
            <a className="hmi" href="#sec-list" onClick={go('sec-list')} id="navSaved">
              <Tx>{`📄 Saved ${tn(templateCount).toLowerCase()}`}</Tx>
            </a>
          </li>
          <li>
            <a className={`hmi${on('/videos')}`} href="/videos" onClick={page('/videos')}>
              <Tx>🎬 Videos</Tx>
            </a>
          </li>
          <li>
            <a className={`hmi${on('/documents')}`} href="/documents" onClick={page('/documents')}>
              <Tx>📚 Documents</Tx>
            </a>
          </li>
          {user?.role === 'admin' && (
            <li>
              <a className={`hmi${on('/admin/access')}`} href="/admin/access" onClick={page('/admin/access')}>
                <Tx>🧑 Manage access</Tx>
              </a>
            </li>
          )}
          <li>
            <button
              type="button"
              className="hmi"
              id="profBtn"
              aria-haspopup="dialog"
              onClick={() => {
                setOpen(false);
                onProfile();
              }}
            >
              <i className="pav" id="navAv">
                <Tx>{initial}</Tx>
              </i>{' '}
              My profile
            </button>
          </li>
          <li>
            <button
              type="button"
              className="hmi thm"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? SUN : MOON}
              <span className="thm-l">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </li>
          <li>
            <button
              type="button"
              className="hmi help"
              id="helpBtn"
              aria-haspopup="dialog"
              onClick={() => {
                setOpen(false);
                onHelp();
              }}
            >
              <Tx>❓ Help</Tx>
            </button>
          </li>
        </ul>
      </div>
    </nav>
  );
}
