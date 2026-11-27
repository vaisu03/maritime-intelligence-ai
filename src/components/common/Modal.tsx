import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#063F40]/30 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className={`relative z-10 flex max-h-[90vh] w-full flex-col rounded-2xl border border-[#D9E6E5] bg-white shadow-xl ${maxWidthClass}`}>
        <div className="flex items-start justify-between border-b border-[#D9E6E5] bg-[#F3F7F7]/60 px-6 py-4 rounded-t-2xl">
          <div>
            <h2 className="text-base font-semibold text-[#102F3B]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#4A6873]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#4A6873] transition-colors hover:bg-[#E8F4F2] hover:text-[#063F40]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};
