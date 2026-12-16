import { useEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';

interface Props {
  /** id of the element that names the dialog. */
  titleId: string;
  onClose: () => void;
  /** A sheet rises from the bottom on phones; a dialog fills the screen. Both centre on wide screens. */
  variant?: 'dialog' | 'sheet';
  children: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible modal: names itself, traps Tab, closes on Escape or a click on the dimmed area,
 * freezes the page behind and gives focus back to whatever opened it.
 */
export function Modal({ titleId, onClose, variant = 'dialog', children }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  // The latest onClose without re-running the open/close effect on every render.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const preferred = dialog?.querySelector<HTMLElement>('[data-autofocus]');
    (preferred ?? dialog?.querySelector<HTMLElement>(FOCUSABLE) ?? dialog)?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className={`modal-backdrop${variant === 'sheet' ? ' modal-backdrop--sheet' : ''}`}
      data-testid="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
      onKeyDown={onKeyDown}
    >
      <div
        className={`modal${variant === 'sheet' ? ' modal--sheet' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={dialogRef}
      >
        {children}
      </div>
    </div>
  );
}
