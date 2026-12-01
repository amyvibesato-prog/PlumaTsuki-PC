import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { useApp, type ToastVariant } from '../../context/AppContext';

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    color: string;
    border: string;
    bgTint: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    color: 'var(--pt-accent)',
    border: 'var(--pt-accent-border)',
    bgTint: 'var(--pt-accent-soft)',
    Icon: CheckCircle2,
  },
  info: {
    color: 'var(--pt-status-in-progress)',
    border: 'rgba(56, 189, 248, 0.42)',
    bgTint: 'rgba(56, 189, 248, 0.12)',
    Icon: Info,
  },
  warning: {
    color: 'var(--pt-status-paused)',
    border: 'rgba(251, 146, 60, 0.42)',
    bgTint: 'rgba(251, 146, 60, 0.12)',
    Icon: AlertTriangle,
  },
  error: {
    color: 'var(--pt-status-dropped)',
    border: 'rgba(248, 113, 113, 0.45)',
    bgTint: 'rgba(248, 113, 113, 0.12)',
    Icon: XCircle,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) {
    return null;
  }

  return createPortal(
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      aria-live="polite"
      aria-label="Сповіщення"
    >
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.variant];
        const Icon = style.Icon;

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 px-3.5 py-3 shadow-xl"
            style={{
              backgroundColor: 'var(--pt-surface-2)',
              border: `1px solid ${style.border}`,
              borderRadius: 'var(--pt-radius-md)',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center"
              style={{
                borderRadius: 'var(--pt-radius-sm)',
                backgroundColor: style.bgTint,
                color: style.color,
              }}
            >
              <Icon size={14} />
            </div>

            <div className="min-w-0 flex-1">
              <p
                className="text-sm font-semibold leading-snug"
                style={{ color: 'var(--pt-text)' }}
              >
                {toast.title}
              </p>
              {toast.description ? (
                <p
                  className="mt-0.5 text-xs leading-relaxed"
                  style={{ color: 'var(--pt-muted)' }}
                >
                  {toast.description}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Закрити сповіщення"
              className="flex h-6 w-6 shrink-0 items-center justify-center transition-colors duration-150 hover:bg-[var(--pt-surface-3)]"
              style={{
                borderRadius: 'var(--pt-radius-sm)',
                color: 'var(--pt-muted)',
              }}
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}
