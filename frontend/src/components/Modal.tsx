import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

export function Modal({ title, onClose, children, dismissible = true }: { title: string; onClose: () => void; children: ReactNode; dismissible?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.showModal();
    return () => { ref.current?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); if (dismissible) onClose(); }}>
    <div className="modal-top"><h2 id="dialog-title">{title}</h2><button className="icon-button" disabled={!dismissible} onClick={onClose} aria-label="Đóng hộp thoại"><Icon name="close" /></button></div>{children}
  </dialog>;
}
