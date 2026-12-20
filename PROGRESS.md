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

### Phase 2 — Code Organization & Quality
- Split `useStore.ts` (1,833 → 53 lines) into `src/store/{types,defaults,migrations}.ts` + 8 slices under `src/store/slices/`, and split `useInvestmentsStore.ts` (900 → 301 lines) into `src/store/investments/{types,migrations,marketActions}.ts` (100% persist/API compatibility).
- Split all 16 oversized components and modules (`InvestmentsPanel`, `AssetDecisionModal`, `AddInvestmentModal`, `IousPanel`, `SettingsPanel`, `AccountsPanel`, `SubscriptionsPanel`, `TransactionHistory`, `SavingsGoalsPanel`, `AddTransactionModal`, `InstallmentsPanel`, `BudgetsPanel`, `ReportsPanel`, `DashboardBentoView`, `technicalAnalysis.ts`, `marketClient.ts`).
- Added `scripts/check-file-lines.mjs` (`npm run check:lines`, limit 650 lines). Largest non-allowlisted file is now **588 lines** (`CommandPalette.tsx`).
- Configured real ESLint (`npm run lint`, 0 errors), Prettier (`npm run format` / `npm run format:check`), Husky + `lint-staged` pre-commit hook.
- Added `vitest.config.ts` (excludes `e2e/**`) and 4 React Testing Library (`jsdom`) component tests (`Skeleton`, `TransactionHistory` 2,000-row virtualization, `AddTransactionModal` submit, `MainContent` lazy Suspense). Tests: **12 test files, 60 passed**.
- Added Playwright config (`playwright.config.ts` — Desktop Chrome + Pixel 7) and `e2e/smoke.spec.ts` (`npm run e2e`).
- Added optional env-driven release signing to `android/app/build.gradle`, extended `.github/workflows/ci.yml` (`lint`, `format:check`, `check:lines`, `e2e`), and added `.github/workflows/android-release.yml` (Java 17, APK artifact + GitHub Release on `v*` tags).

### Phase 3 — Design System, Themes, Mobile UX & Full Arabic
- Added 4 theme modes (`system`, `light`, `dark`, `amoled`) via CSS custom properties (`:root`/`[data-theme]`) and `src/lib/theme.ts`, plus radius/space tokens.
- Swept all 84 component files to remove hard-coded `#hex` literals (0 remaining outside `BrandLogo.tsx` & tests), using semantic theme tokens and `src/hooks/useThemeColors.ts` for Recharts.
- Added `BottomSheet` (mobile drag-to-dismiss, desktop dialog, focus trap, Esc, back handler) and `EmptyState`; refactored `Modal` onto `BottomSheet`.
- Added `@capacitor/haptics` wrapper (`src/lib/haptics.ts`), toast `Undo` action support, RTL-aware `SwipeableRow` edit/delete+Undo on transactions, `usePullToRefresh` on dashboard & investments, and `.animate-page-in` transitions.
- Switched unpersisted store defaults to empty state (`onboardingCompleted: false`) with v4→v5 migration preserving existing users; added 4-step lazy `OnboardingFlow` (language/theme/sample data, currency, account presets, optional PIN).
- Completed Arabic localization (`src/lib/i18n/{en,ar,index}.ts` with key parity test), bundled `@fontsource/ibm-plex-sans-arabic`, added `numerals` (`latin` / `arabic`) preference and `normalizeDigits` across numeric form inputs.
- Added customizable dashboard widget order & visibility (`dashboardLayoutUtils.ts`, `DashboardCustomizeSheet.tsx`, extracted `OverviewPaceRow.tsx`).
- Updated Playwright E2E suite (`e2e/smoke.spec.ts` onboarding helper + test, `e2e/themes.spec.ts` theme switching). Note: Playwright Chromium CDN install stalled locally; E2E runs in CI.
- Metrics at Phase 3 end: **18 test files, 76 passed**, static entry JS **325.91 KB / 350 KB**, `check:lines` PASS, `lint` 0 errors.

### Phase 4 — Security, WebCrypto At-Rest Encryption & Encrypted Backups
- Implemented WebCrypto AES-256-GCM keyring (`src/lib/crypto/keyring.ts`) with `device` and `pin` modes (PBKDF2-SHA256, 310,000 iterations), optional biometric DEK wrap, and transparent Node/`jsdom` cross-realm buffer handling.
- Implemented `src/lib/crypto/encryptedCodec.ts` (`{ __enc: 1, iv, ct }` with plaintext passthrough) and wired `encryptedCodec` + `skipHydration: true` into both Zustand stores (`walleteer-wealth-data`, `walleteer-investments-portfolio`).
- Added `src/components/Boot.tsx` gating app mount on keyring unlock, lazily rehydrating investments, rewriting any pre-Phase-4 plaintext IDB records as ciphertext, and removing legacy plaintext copies from `localStorage`/`Preferences` after read-back verification.
- Added password-encrypted `.wbak` backup/restore (`src/lib/backup/encryptedBackup.ts`, `EncryptedBackupModal.tsx`, `DataSettingsSection.tsx`) and native Android auto-backup to `Documents/Walleteer/` pruned to `keepLast`. Note: direct Google Drive OAuth upload is out of scope; users can share `.wbak` files directly to Google Drive via the native Share sheet.
- Added encryption & `.wbak` Vitest suites (`src/lib/crypto/__tests__/encryption.test.ts`, `src/lib/backup/__tests__/encryptedBackup.test.ts`).

### Phase 5 — Smart Features
- **Egyptian Bank & Wallet SMS Parser**: Added `src/lib/sms/` supporting `cib`, `nbe`, `banque_misr`, `vodafone_cash`, `instapay`, and `generic` (EN + AR + Arabic-Indic digits) with **60 synthetic realistic fixtures** (>= 10 per source; add real redacted samples over time), plus lazy `SmsImportSheet.tsx` with dedupe (`settings.importedSmsHashes`) and persisted account mapping (`settings.smsAccountMap`).
- **Natural-Language Quick Add**: Added `src/lib/quickAdd/parseQuickAdd.ts` (28 tests across AR/EN/mixed inputs like `"قهوة 85 كاش"`) wired into `QuickFillBar.tsx` inside `AddTransactionModal.tsx` and inline quick-add in `CommandPalette.tsx`.
- **30/90-Day Cash Balance Forecast**: Added `src/lib/forecast.ts` (`forecast.test.ts`), `ForecastCard.tsx`, and lazy Recharts `ForecastChart.tsx` as a customizable dashboard widget with negative-balance alerts and variable-spend toggle.
- **Zakat Calculator**: Added `src/lib/zakat.ts` (`zakat.test.ts`) using 85g × live 24K gold Nisab with manual override, asset/debt toggles, and 2.5% calculation inside a new `Zakat` tab in `PlanningPanel.tsx`.
- **Transaction Tags & Monthly PDF Report**: Added optional `tags?: string[]` with `TagChipsInput.tsx`, row/detail badges, tag filter & CSV export, and `TagBreakdownCard.tsx`; added lazy Arabic-ready monthly PDF export (`src/lib/pdf/monthlyReportPdf.ts` dynamically importing `html2canvas` + `jspdf` so entry JS stays under 350 KB).

### Phase 6 — Capacitor 7, Mobile Extras & Sync Architecture
- Upgraded Capacitor and all official plugins (plus `@capacitor/camera`) to **v7** (`minSdkVersion 23`, `compileSdk/targetSdk 35`, AGP `8.7.2`, Gradle `8.11.1`, Java **21** in `.github/workflows/android-release.yml`). Local Windows machine has no Java/Android SDK installed, so APK builds run in CI.
- Added encrypted receipt photo attachments (`src/lib/receipts/receiptStorage.ts`, `TransactionReceiptSection.tsx`, `receiptStorage.test.ts`) compressing images to `<= 1280px` JPEG `0.7`, encrypting with AES-256-GCM at `receipt::<txId>`, and auto-deleting with transactions / `startFresh` / `clearAll`.
- Added Android home-screen balance widget (`BalanceWidgetProvider.java`, `WidgetBridgePlugin.java`, layouts/XML/manifest receiver, `privacyMode` masking, lazy `src/lib/nativeWidgetBridge.ts`) and optional `SmsReaderPlugin.java` (`READ_SMS` intentionally NOT declared in `AndroidManifest.xml` to stay Google Play compliant; paste/clipboard remains the default import flow).
- Documented deferred multi-device zero-knowledge E2E encrypted sync architecture in `docs/sync-design.md`.
- **Final verified metrics (all checks green)**:
  - Static entry JS: **336.94 KB / 350 KB** (down from 1,231.16 KB baseline — **-72.6%**), with `recharts`, `jspdf`, `html2canvas`, `encryptedBackup`, `SmsImportSheet`, `parseQuickAdd`, `ForecastChart`, `monthlyReportPdf`, and `@capacitor/camera` loaded lazily on demand.
  - Tests: **26 test files, 129 passed** (`vitest run`), plus Playwright E2E smoke & theme specs (`e2e/smoke.spec.ts`, `e2e/themes.spec.ts`).
  - Code quality: ESLint **0 errors** (36 warnings), Prettier PASS, `check:lines` PASS (max 645 / 650 lines), `typecheck` PASS, **0 `#hex` literals** in `src/components/` (outside `BrandLogo.tsx` & tests), `npx cap sync android` synced 8 Capacitor 7 plugins cleanly.
