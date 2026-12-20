import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";
import { useT } from "../../lib/i18n";

export function OfflineBanner() {
  const { t } = useT();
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
      className="fixed bottom-24 md:bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 max-w-[calc(100vw-2rem)] rounded-full border border-amber-400/20 bg-card/95 px-4 py-2 text-xs text-amber-600 dark:text-amber-200 shadow-xl shadow-black/30 backdrop-blur-md"
    >
      <CloudOff size={14} aria-hidden="true" className="flex-shrink-0" />
      <span className="truncate">{t("offline.message")}</span>
    </div>
  );
}
