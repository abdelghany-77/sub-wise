import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-700.css";
import "./index.css";
import { Boot } from "./components/Boot";

// In Native Capacitor, unregister any lingering service worker so WebView directly loads local APK assets
if (Capacitor.isNativePlatform() && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((r) => r.unregister());
    })
    .catch(() => {});
}

// Dev-only synthetic transaction seeder (?seed=5000) for testing virtualized history
if (import.meta.env.DEV) {
  const seedRaw = new URLSearchParams(window.location.search).get("seed");
  const seedCount = seedRaw ? Math.min(20000, Math.max(0, Math.floor(Number(seedRaw)))) : 0;
  if (Number.isFinite(seedCount) && seedCount > 0) {
    Promise.all([import("./store/useStore"), import("./types")]).then(
      ([{ useStore }, { EXPENSE_CATEGORIES, INCOME_CATEGORIES }]) => {
        const seed = () => {
          const state = useStore.getState();
          if (state.transactions.length >= seedCount) return;
          const now = Date.now();
          const accounts =
            state.accounts.length > 0
              ? state.accounts
              : [
                  {
                    id: "seed-cash",
                    name: "Seed Cash",
                    type: "cash" as const,
                    balance: 50000,
                    currency: "EGP",
                    color: "#3B82F6",
                    icon: "wallet",
                    createdAt: new Date(now).toISOString(),
                  },
                ];
          const needed = seedCount - state.transactions.length;
          const generated = Array.from({ length: needed }, (_, idx) => {
            const isIncome = idx % 7 === 0;
            const daysAgo = Math.floor((idx / needed) * 730);
            const d = new Date(now - daysAgo * 864e5);
            const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            const cats = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
            const category = cats[idx % cats.length];
            const acc = accounts[idx % accounts.length];
            return {
              id: `seed-${idx}-${now}`,
              type: isIncome ? ("income" as const) : ("expense" as const),
              amount: isIncome ? 1500 + (idx % 12) * 500 : 25 + (idx % 45) * 15,
              category,
              note: `Sample #${idx + 1} ${category}`,
              date,
              accountId: acc.id,
              createdAt: d.toISOString(),
            };
          });
          useStore.setState({
            accounts,
            transactions: [...state.transactions, ...generated],
          });
          console.info(
            `[Dev Seed] Appended ${generated.length} transactions (total: ${state.transactions.length + generated.length}).`,
          );
        };
        if (useStore.persist.hasHydrated()) {
          seed();
        } else {
          useStore.persist.onFinishHydration(seed);
        }
      },
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boot />
  </StrictMode>,
);
