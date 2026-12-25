import { createPortal } from "react-dom";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";
import { useToastStore } from "../../store/useToastStore";
import type { Toast as ToastType } from "../../store/useToastStore";

const TOAST_STYLES: Record<
  ToastType["type"],
  { border: string; icon: React.ReactNode; color: string }
> = {
  success: {
    border: "border-up/40",
    icon: <CheckCircle2 size={18} />,
    color: "text-up",
  },
  error: {
    border: "border-down/40",
    icon: <XCircle size={18} />,
    color: "text-down",
  },
  warning: {
    border: "border-down/40",
    icon: <AlertTriangle size={18} />,
    color: "text-down",
  },
  info: {
    border: "border-accent/40",
    icon: <Info size={18} />,
    color: "text-accent",
  },
};

function ToastItem({ toast }: { toast: ToastType }) {
  const removeToast = useToastStore((s) => s.removeToast);
  const style = TOAST_STYLES[toast.type];

  return (
    <div
      className={`bg-card ${style.border} border rounded-card p-3.5 pe-10 animate-slide-up relative flex items-start gap-3 max-w-sm w-full`}
    >
      <span className={`${style.color} flex-shrink-0 mt-0.5`}>{style.icon}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-sm text-ink leading-relaxed">{toast.message}</p>
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              toast.action?.onClick();
              removeToast(toast.id);
            }}
            className="text-xs font-bold text-accent hover:underline"
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button
        onClick={() => removeToast(toast.id)}
        className="absolute top-2.5 end-2.5 p-1 rounded-lg text-muted hover:text-ink hover:bg-bg transition-colors"
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);

  if (toasts.length === 0) return null;

  return createPortal(
    <div
      className="fixed top-4 right-4 z-[200] flex flex-col gap-2 pointer-events-auto"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>,
    document.body,
  );
}
