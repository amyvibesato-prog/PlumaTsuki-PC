import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';

export function ConfirmModal() {
  const { confirmRequest, resolveConfirm } = useApp();
  const { t } = useI18n();
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!confirmRequest) return;

    confirmButtonRef.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.code === 'Escape') {
        e.preventDefault();
        resolveConfirm(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmRequest, resolveConfirm]);

  if (!confirmRequest) {
    return null;
  }

  const isDanger = confirmRequest.tone === 'danger';

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.72)' }}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          resolveConfirm(false);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pt-confirm-title"
        aria-describedby="pt-confirm-message"
        className="w-full max-w-md overflow-hidden"
        style={{
          backgroundColor: 'var(--pt-surface)',
          border: `1px solid ${isDanger ? 'rgba(248, 113, 113, 0.45)' : 'var(--pt-border-strong)'}`,
          borderRadius: 'var(--pt-radius-lg)',
          boxShadow: 'var(--pt-shadow-md)',
        }}
      >
        <div
          className="flex items-start justify-between gap-3 px-5 py-4"
          style={{ borderBottom: '1px solid var(--pt-border)' }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center"
              style={{
                borderRadius: 'var(--pt-radius-sm)',
                backgroundColor: isDanger
                  ? 'rgba(248, 113, 113, 0.14)'
                  : 'var(--pt-accent-soft)',
                border: `1px solid ${
                  isDanger ? 'rgba(248, 113, 113, 0.35)' : 'var(--pt-accent-border)'
                }`,
                color: isDanger ? 'var(--pt-status-dropped)' : 'var(--pt-accent)',
              }}
            >
              {isDanger ? <AlertTriangle size={18} /> : <HelpCircle size={18} />}
            </div>
            <h2
              id="pt-confirm-title"
              className="text-base font-semibold tracking-tight"
              style={{ color: 'var(--pt-text)' }}
            >
              {confirmRequest.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => resolveConfirm(false)}
            aria-label={t('common.closeDialog')}
            className="flex h-8 w-8 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-muted)',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-4">
          <p
            id="pt-confirm-message"
            className="text-sm leading-relaxed"
            style={{ color: 'var(--pt-muted)' }}
          >
            {confirmRequest.message}
          </p>
        </div>

        <div
          className="flex items-center justify-end gap-2.5 px-5 py-3.5"
          style={{
            backgroundColor: 'var(--pt-bg-chrome)',
            borderTop: '1px solid var(--pt-border)',
          }}
        >
          <button
            type="button"
            onClick={() => resolveConfirm(false)}
            className="h-9 px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: '1px solid var(--pt-border)',
              borderRadius: 'var(--pt-radius-sm)',
              color: 'var(--pt-text)',
            }}
          >
            {confirmRequest.cancelLabel ?? t('common.cancel')}
          </button>
          <button
            ref={confirmButtonRef}
            type="button"
            onClick={() => resolveConfirm(true)}
            className="h-9 px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150"
            style={{
              backgroundColor: isDanger
                ? 'var(--pt-status-dropped)'
                : 'var(--pt-accent)',
              color: 'var(--pt-accent-text)',
              borderRadius: 'var(--pt-radius-sm)',
            }}
          >
            {confirmRequest.confirmLabel ?? t('common.confirm')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
