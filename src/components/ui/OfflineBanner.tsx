import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";

export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-24 md:bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card px-4 py-2 text-xs text-ink"
    >
      <CloudOff size={14} aria-hidden="true" className="flex-shrink-0 text-accent" />
      <span className="truncate">Offline mode — changes are saved on this device</span>
    </div>
  );
}
