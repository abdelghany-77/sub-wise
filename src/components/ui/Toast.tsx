import { createPortal } from "react-dom";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";
import { useToastStore } from "../../store/useToastStore";
import type { Toast as ToastType } from "../../store/useToastStore";

const TOAST_STYLES: Record<
  ToastType["type"],
  { border: string; iconWrap: string; icon: React.ReactNode }
> = {
  success: {
    border: "border-up/35",
    iconWrap: "bg-up/12 text-up border-up/25",
    icon: <CheckCircle2 size={16} />,
  },
  error: {
    border: "border-down/35",
    iconWrap: "bg-down/12 text-down border-down/25",
    icon: <XCircle size={16} />,
  },
  warning: {
    border: "border-warn/35",
    iconWrap: "bg-warn/12 text-warn border-warn/25",
    icon: <AlertTriangle size={16} />,
  },
  info: {
    border: "border-accent/35",
    iconWrap: "bg-accent/12 text-accent border-accent/25",
    icon: <Info size={16} />,
  },
};

function ToastItem({ toast }: { toast: ToastType }) {
  const removeToast = useToastStore((s) => s.removeToast);
  const style = TOAST_STYLES[toast.type];

  return (
    <div
      className={`bg-card ${style.border} border rounded-card shadow-modal p-3.5 pe-10 animate-slide-up relative flex items-start gap-3 max-w-sm w-full`}
    >
      <span
        className={`w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 ${style.iconWrap}`}
      >
        {style.icon}
      </span>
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
        className="absolute top-2.5 end-2.5 p-1 rounded-lg text-muted hover:text-ink hover:bg-card-elevated transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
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
