import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';

export type ConfirmTone = 'danger' | 'warning' | 'emerald';

interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  tone = 'danger',
  loading = false,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen || loading) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  const iconWrapperClass =
    tone === 'emerald'
      ? 'bg-emerald-50 text-emerald-600'
      : tone === 'warning'
        ? 'bg-amber-50 text-amber-600'
        : 'bg-red-50 text-red-600';

  const confirmBtnClass =
    tone === 'emerald'
      ? 'bg-emerald-600 hover:bg-emerald-700'
      : tone === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700'
        : 'bg-red-600 hover:bg-red-700';

  const Icon =
    tone === 'emerald'
      ? CheckCircle2
      : tone === 'warning'
        ? AlertTriangle
        : ShieldAlert;

  return (
    <div
      className="fixed inset-0 z-80 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          aria-label="Đóng hộp thoại"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
        >
          <X className="w-4 h-4" strokeWidth={1.85} />
        </button>

        <div className={`w-11 h-11 rounded-full flex items-center justify-center mb-4 ${iconWrapperClass}`}>
          <Icon className="w-5 h-5" strokeWidth={1.85} />
        </div>

        <h2 id="confirm-action-title" className="text-base font-bold text-slate-900">
          {title}
        </h2>
        <div className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          {message}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-xs transition-colors inline-flex items-center gap-2 disabled:opacity-50 ${confirmBtnClass}`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
