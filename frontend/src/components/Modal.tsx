import {useEffect, useRef, type ReactNode} from 'react';
import {X} from 'lucide-react';

interface ModalProps {
  title: string;
  onClose: () => void;
  dismissible?: boolean;
  children: ReactNode;
}

/** Accessible native `<dialog>` modal aligned with CLMS design tokens. */
export function Modal({title, onClose, dismissible = true, children}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    const handleCancel = (event: Event) => {
      if (!dismissible) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [dismissible, onClose]);

  return (
    <dialog
      ref={dialogRef}
      className="clms-dialog"
      aria-modal="true"
      aria-labelledby="clms-dialog-title"
      onClick={(event) => {
        if (dismissible && event.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="dialog-head">
        <h2 id="clms-dialog-title">{title}</h2>
        {dismissible && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}
