import { useAuth } from '@/auth/AuthProvider';
import { Tx } from '@/components/Icon';

export function Footer({ onProfile }: { onProfile: () => void }) {
  const { user } = useAuth();
  return (
    <footer className="foot">
      <span className="flogo">
        <img id="flogo" src="/logo.png" alt="PSG logo" />
      </span>
      <span>PSG Software Technologies © 2017-2026</span>
      <span className="fme" hidden={!user}>
        <Tx>👤 </Tx>
        <b id="meN">{user?.name ?? 'not set'}</b> ·{' '}
        <a
          href="#"
          id="meChg"
          onClick={(e) => {
            e.preventDefault();
            onProfile();
          }}
        >
          change name
        </a>
      </span>
    </footer>
  );
}
