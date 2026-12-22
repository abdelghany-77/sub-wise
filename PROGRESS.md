# Midnight Pro Restyle Progress

## Tokens & Typography
- CSS vars defined in `src/index.css` (`--bg`, `--card`, `--border`, `--text`, `--muted`, `--accent`, `--on-accent`, `--up`, `--down`, `--radius: 16px`) and mapped in `tailwind.config.js` (`bg`, `card`, `border`, `ink`, `muted`, `accent`, `on-accent`, `up`, `down`, `rounded-card`).
- Local offline `Inter` bundled via `@fontsource/inter` in `src/main.tsx`.

## Completed
- [x] **1. Tokens + shared UI**: `src/index.css`, `tailwind.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `Card`, `Button`, `MoneyValue`, `HeroStat`, `ListRow`, `SectionTitle`, `Progress`.
- [x] **2. Navigation & Brand**: `Sidebar` (220px desktop rail with accent-fill active; mobile bottom bar: Home, Portfolio, Activity, Accounts, More with Plan inside More), `MainContent` (flat header, 44px touch targets), and custom SVG `BrandLogo` applied across UI, PWA icons, notifications, and Android launcher/splash assets.
- [x] **3. Dashboard**: `DashboardBentoView` (compact demo banner, unified stat card, 2/3 `HeroStat` area chart + 1/3 `ListRow` activity), `RecentTransactions`, `InsightsStrip`, `UpcomingBillsWidget`, `SpendingDonut`, `transactionMeta`.
- [x] **4. Portfolio & Investments**: `InvestmentsPanel` (unified Hero Card + embedded chart, clean asset rows, Holdings / Gold / Watchlist / Analytics tabs), `PortfolioEquityChart`, `EgyptGoldBreakdownCard`, `AddInvestmentModal`, `AssetDecisionModal`.
- [x] **5. Commitments & Planning**: `CommitmentsPanel`, `SubscriptionsPanel`, `InstallmentsPanel`, `IousPanel`, `PlanningPanel`, `BudgetsPanel`, `SavingsGoalsPanel`.
- [x] **6. Reports, Settings, Lock Screen & Modals**: `ReportsPanel`, `IncomeExpenseChart`, `BalanceTrendChart`, `SettingsPanel`, `AppLockScreen`, `CommandPalette`, `Modal`, `ConfirmDialog`, `AddTransactionModal`, `TransactionDetailModal`, `TransactionHistory`, `FormFields`, `Toast`, `OfflineBanner`.
