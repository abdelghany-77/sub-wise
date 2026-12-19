# Midnight Pro Restyle Progress

## Tokens & Typography
- CSS vars defined in `src/index.css` (`--bg`, `--card`, `--border`, `--text`, `--muted`, `--accent`, `--on-accent`, `--up`, `--down`, `--radius: 16px`) and mapped in `tailwind.config.js` (`bg`, `card`, `border`, `ink`, `muted`, `accent`, `on-accent`, `up`, `down`, `rounded-card`).
- Local offline `Inter` bundled via `@fontsource/inter` in `src/main.tsx`.

## Completed (Phase 1 — Awaiting Review)
- [x] **1. Tokens + shared UI**: `src/index.css`, `tailwind.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `Card`, `Button`, `MoneyValue`, `HeroStat`, `ListRow`, `SectionTitle`, `Progress`.
- [x] **2. Navigation & Brand**: `Sidebar` (220px desktop rail with accent-fill active; mobile bottom bar: Home, Portfolio, Activity, Accounts, More with Plan inside More), `MainContent` (flat header, 44px touch targets), and custom SVG `BrandLogo` applied across UI, PWA icons, notifications, and Android launcher/splash assets.
- [x] **3. Dashboard**: `DashboardBentoView` (stat row, 2/3 `HeroStat` area chart + 1/3 `ListRow` activity), `RecentTransactions`, `InsightsStrip`, `UpcomingBillsWidget`, `SpendingDonut`, `transactionMeta`.

## Pending (After User Review)
- [ ] **4. Accounts & Transactions**: `AccountsPanel`, `TransactionsHubPanel`, `TransactionHistory`, `TransactionDetailModal`.
- [ ] **5. Commitments & Planning**: `CommitmentsPanel`, `RecurringPanel`, `InstallmentsPanel`, `IousPanel`, `PlanningPanel`, `BudgetsPanel`, `SavingsGoalsPanel`, `InvestmentsPanel`.
- [ ] **6. Reports, Settings, Lock Screen & Modals**: `ReportsPanel`, `SettingsPanel`, `AppLockScreen`, `CommandPalette`, `Modal`, `ConfirmDialog`, `AddTransactionModal`, `FormFields`.

## Roadmap 2026-12

### Phase 0 — Baseline & Cleanup
- Disk space (`C:`): 110.74 GB free / 127.62 GB used.
- Baseline tests: 6 test files, 48 passed.
- Baseline `dist/assets/*.js` sizes:
  | Chunk | Bytes | KB |
  | --- | ---: | ---: |
  | `index-CKXdzMWJ.js` | 788,852 | 770.36 |
  | `charts-vendor-Dy20t_O-.js` | 435,331 | 425.13 |
  | `icons-vendor-CioUM9m8.js` | 33,286 | 32.51 |
  | `web-DOmpz5ch.js` | 8,672 | 8.47 |
  | `web-Sqeol461.js` | 3,533 | 3.45 |
  | `react-vendor-BYCE4yjA.js` | 3,234 | 3.16 |
  | `web-BziJ2Kjo.js` | 1,351 | 1.32 |
  | `web-Cb-UOSI4.js` | 780 | 0.76 |
  | `web-B167N7-b.js` | 467 | 0.46 |
  - Total static entry chunks (`index` + `charts-vendor` + `icons-vendor` + `react-vendor`): **1,231.16 KB** (gzip ~355 KB).
- Untracked `APK/SubWise.apk`, `android/app/src/main/assets/public/`, `android/app/src/main/assets/capacitor.{config,plugins}.json` (kept local APK file), and deleted unreferenced `public/assets/aistudio/*`.
- Note: git history still contains the APK (~48.8 MiB pack). Rewriting history (`git filter-repo`) is left to the user.
- Moved `express`, `tsx`, `@types/express` to `devDependencies`.
- Re-enabled Vite HMR by default (`DISABLE_HMR=true` opt-out for WebSocket-free environments).

### Phase 1 — Performance
- **Entry static JS bundle**: **1,230.41 KB → 316.09 KB** (**-74.3%**, PASS `< 350 KB` gate via `npm run size`).
  - `assets/index-*.js`: 301.73 KB (gzip ~99 KB)
  - `assets/react-vendor-*.js`: 14.37 KB (gzip ~5.4 KB)
  - Key lazy chunks: `generateCategoricalChart` (recharts) 359.73 kB, `InvestmentsPanel` 153.49 kB, `TransactionsHubPanel` (with `@tanstack/react-virtual`) 81.88 kB, `CommitmentsPanel` 67.45 kB, `marketClient` 48.41 kB, `DashboardBentoView` 35.84 kB, `PlanningPanel` 35.12 kB, `SettingsPanel` 34.21 kB, `AccountsPanel` 26.32 kB, `technicalAnalysis.worker` 24.42 kB.
- Added bundle visualizer (`npm run analyze`) and entry size gate (`npm run size`).
- Lazy-loaded all screens, `CommandPalette`, `AddTransactionModal`, `HeroStatChart`, `SpendingDonut`, `IncomeExpenseChart`, `BalanceTrendChart`, and decoupled `useInvestmentsStore` / `marketClient` / `technicalAnalysis` from the entry chunk.
- Replaced all 24 bare `useStore()` / `useInvestmentsStore()` / `useToastStore()` calls across 23 files with `useShallow` / narrow selectors (0 remaining).
- Virtualized `TransactionHistory` with `@tanstack/react-virtual` (no pagination slicing; renders visible rows + overscan) and added dev-only `?seed=N` generator in `src/main.tsx`.
- Offloaded technical analysis calculations to a dedicated ES Web Worker (`src/workers/technicalAnalysis.worker.ts`) via `src/lib/taWorkerClient.ts` with Node/no-Worker fallback and extracted `src/lib/taVerdictMeta.ts`.
- Migrated both Zustand stores to debounced split-key IndexedDB storage (`src/lib/storage/splitStorage.ts`, `idb-keyval`) with reference-diff partial writes, lifecycle flush hooks, legacy `safeStorage` migration (plaintext kept until Phase 4), and startup async-hydration PIN lock check in `App.tsx`.
- Added `lighthouserc.json` and `.github/workflows/ci.yml` (typecheck, test, build, size gate, Lighthouse CI).
- Tests: **8 test files, 55 passed** (up from 6 files, 48 passed).
- Note: 5,000-row scroll was verified via build + virtualization implementation (headless browser test comes in Phase 2 Playwright / Lighthouse CI).
