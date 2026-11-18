import { useEffect, useRef, type ReactNode } from 'react';
import { Tx } from './Icon';

let openCount = 0;

/** Locks page scroll while any modal is open, keeping the scrollbar gap (same as the original page). */
function lockScroll() {
  const h = document.documentElement;
  if (openCount++ === 0) {
    const w = window.innerWidth - h.clientWidth;
    h.style.paddingRight = w > 0 ? `${w}px` : '';
    h.classList.add('modal-open');
  }
  return () => {
    if (--openCount === 0) {
      h.classList.remove('modal-open');
      h.style.paddingRight = '';
    }
  };
}

interface Props {
  open: boolean;
  onClose: () => void;
  id?: string;
  boxClass?: string;
  labelledBy: string;
  role?: 'dialog' | 'alertdialog';
  children: ReactNode;
}

export function Modal({ open, onClose, id, boxClass = '', labelledBy, role = 'dialog', children }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const unlock = lockScroll();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    return () => {
      unlock();
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="modal" id={id} hidden={!open} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && (
        <div className={`mbox ${boxClass}`.trim()} role={role} aria-modal="true" aria-labelledby={labelledBy}>
          {children}
        </div>
      )}
    </div>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal open={open} onClose={onCancel} id="modal" labelledBy="mt">
      <h3 id="mt">
        <Tx>{title}</Tx>
      </h3>
      <p id="mp" className="mut">
        {message}
      </p>
      <div className="acts" style={{ justifyContent: 'flex-end' }}>
        <button onClick={onCancel}>Cancel</button>
        <button className="d sure" onClick={onConfirm} autoFocus>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
