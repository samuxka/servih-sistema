import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-xl'
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-950/60"
        onClick={onClose}
      />

      {/* Content */}
      <div 
        className={`relative bg-white rounded-lg border border-slate-300 w-full ${maxWidth} overflow-hidden z-10`}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6 border-b border-slate-200 bg-slate-50">
          <h3 className="font-bold text-base text-slate-800">{title}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain p-4 sm:max-h-[80vh] sm:p-6">
          {children}
        </div>
      </div>
    </div>
  );
};
