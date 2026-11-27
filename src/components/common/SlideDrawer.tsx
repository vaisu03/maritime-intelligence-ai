import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface SlideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const SlideDrawer: React.FC<SlideDrawerProps> = ({ open, onClose, title, subtitle, children }) => {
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
    <div className="fixed inset-0 z-50 flex justify-end bg-[#063F40]/30 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#D9E6E5] bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#D9E6E5] bg-[#E8F4F2]/55 px-6 py-5">
          <div className="min-w-0 pr-4">
            <h2 className="text-lg font-semibold text-[#102F3B]">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-[#4A6873]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#4A6873] transition-colors hover:bg-white hover:text-[#063F40] focus-visible:outline-2 focus-visible:outline-[#087F83]"
            aria-label="Close panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
      </div>
    </div>
  );
};
