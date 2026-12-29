import React, { useState, useEffect, useMemo, useRef } from "react";
import { registerBackHandler } from "../../lib/backButtonManager";
import {
  Search,
  LayoutDashboard,
  CreditCard,
  ArrowLeftRight,
  CalendarClock,
  PieChart,
  Target,
  BarChart3,
  Settings,
  Plus,
  Eye,
  EyeOff,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  Lock,
  Layers,
  Users,
  TrendingUp,
  X,
} from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "../../store/useStore";
import { formatCurrency, formatDate, getAccountBalanceCurrency, todayISO } from "../../lib/utils";
import { parseQuickAdd } from "../../lib/quickAdd/parseQuickAdd";
import { useToastStore } from "../../store/useToastStore";
import { translateCategory, useT } from "../../lib/i18n";
import type { Page } from "../layout/Sidebar";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (page: Page) => void;
  onOpenAddModal: () => void;
  onLockApp?: () => void;
}

interface CommandItem {
  id: string;
  title: string;
  subtitle?: string;
  amountText?: string;
  icon: React.ReactNode;
  action: () => void;
  category: string;
}

export function CommandPalette({
  isOpen,
  onClose,
  onNavigate,
  onOpenAddModal,
  onLockApp,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const {
    transactions,
    accounts,
    recurring,
    ious,
    installments,
    savingsGoals,
    privacyMode,
    togglePrivacyMode,
    settings,
    customCategories,
    addTransaction,
    getAccountById,
  } = useStore(
    useShallow((s) => ({
      transactions: s.transactions,
      accounts: s.accounts,
      recurring: s.recurring,
      ious: s.ious,
      installments: s.installments,
      savingsGoals: s.savingsGoals,
      privacyMode: s.privacyMode,
      togglePrivacyMode: s.togglePrivacyMode,
      settings: s.settings,
      customCategories: s.customCategories,
      addTransaction: s.addTransaction,
      getAccountById: s.getAccountById,
    })),
  );
  const addToast = useToastStore((s) => s.addToast);
  const { tr, lang } = useT();

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global keydown handler for Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Android hardware back button handler
  useEffect(() => {
    if (!isOpen) return;
    const unregister = registerBackHandler(() => {
      onClose();
      return true;
    });
    return unregister;
  }, [isOpen, onClose]);

  // Quick navigation items
  const navItems: CommandItem[] = useMemo(
    () => [
      {
        id: "nav-dash",
        title: tr("Go to Dashboard", "الانتقال إلى الرئيسية"),
        subtitle: tr("Overview of wealth & metrics", "نظرة عامة على الثروة والمصروفات"),
        icon: <LayoutDashboard size={16} />,
        action: () => onNavigate("dashboard"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-acc",
        title: tr("Go to Accounts & Vault", "الانتقال إلى الحسابات"),
        subtitle: tr(
          `View ${accounts.length} linked accounts & vaults`,
          `عرض ${accounts.length} حساب ومحفظة`,
        ),
        icon: <CreditCard size={16} />,
        action: () => onNavigate("accounts"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-tx",
        title: tr("Go to Transactions", "الانتقال إلى المعاملات"),
        subtitle: tr(
          `View ${transactions.length} ledger records`,
          `عرض ${transactions.length} معاملة مسجلة`,
        ),
        icon: <ArrowLeftRight size={16} />,
        action: () => onNavigate("transactions"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-comm",
        title: tr("Go to Bills, Installments & IOUs", "الانتقال إلى الفواتير والأقساط والديون"),
        subtitle: tr(
          "Subscriptions, installments & lent/borrowed debts",
          "الاشتراكات والأقساط والديون والسلف",
        ),
        icon: <CalendarClock size={16} />,
        action: () => onNavigate("commitments"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-bud",
        title: tr("Go to Budgets & Goals", "الانتقال إلى الميزانيات والأهداف"),
        subtitle: tr("Spending limits, targets & savings milestones", "حدود الصرف وأهداف الادخار"),
        icon: <PieChart size={16} />,
        action: () => onNavigate("budgets"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-goal",
        title: tr("Go to Savings Goals", "الانتقال إلى أهداف الادخار"),
        subtitle: tr("Track progress towards targets", "متابعة التقدم نحو الأهداف"),
        icon: <Target size={16} />,
        action: () => onNavigate("goals"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-rep",
        title: tr("Go to Reports & Analytics", "الانتقال إلى التقارير والتحليلات"),
        subtitle: tr("Income vs expense analysis", "تحليل الدخل والمصروفات"),
        icon: <BarChart3 size={16} />,
        action: () => onNavigate("reports"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-inv",
        title: tr("Go to Investments Portfolio", "الانتقال إلى محفظة الاستثمارات"),
        subtitle: tr(
          "Standalone stocks, EGX, gold, CDs & live analysis",
          "الأسهم المصرية والذهب والشهادات والأسعار الحية",
        ),
        icon: <TrendingUp size={16} />,
        action: () => onNavigate("investments"),
        category: tr("Navigation", "التنقل"),
      },
      {
        id: "nav-set",
        title: tr("Go to Settings & Backup", "الانتقال إلى الإعدادات والنسخ الاحتياطي"),
        subtitle: tr("Preferences, PIN lock & backup", "اللغة والقفل والنسخ الاحتياطي"),
        icon: <Settings size={16} />,
        action: () => onNavigate("settings"),
        category: tr("Navigation", "التنقل"),
      },
    ],
    [onNavigate, accounts.length, transactions.length, tr],
  );

  // Quick actions
  const quickActions: CommandItem[] = useMemo(() => {
    const items: CommandItem[] = [
      {
        id: "act-add",
        title: tr("Add New Transaction", "إضافة معاملة جديدة"),
        subtitle: tr("Create an income, expense, or transfer", "تسجيل دخل أو مصروف أو تحويل"),
        icon: <Plus size={16} className="text-accent" />,
        action: () => {
          onClose();
          onOpenAddModal();
        },
        category: tr("Actions", "إجراءات"),
      },
      {
        id: "act-privacy",
        title: privacyMode
          ? tr("Disable Privacy Mode", "إيقاف وضع الخصوصية")
          : tr("Enable Privacy Mode", "تفعيل وضع الخصوصية"),
        subtitle: privacyMode
          ? tr("Show real balances and amounts", "إظهار الأرصدة والأرقام الحقيقية")
          : tr(
              "Blur all financial numbers across the app",
              "إخفاء جميع الأرقام المالية في التطبيق",
            ),
        icon: privacyMode ? (
          <Eye size={16} className="text-accent" />
        ) : (
          <EyeOff size={16} className="text-accent" />
        ),
        action: () => {
          togglePrivacyMode();
          onClose();
        },
        category: tr("Actions", "إجراءات"),
      },
    ];

    if (settings.pinHash && onLockApp) {
      items.push({
        id: "act-lock",
        title: tr("Lock App Now", "قفل التطبيق الآن"),
        subtitle: tr("Require PIN to access Walleteer", "طلب الرمز أو البصمة للدخول"),
        icon: <Lock size={16} className="text-warn" />,
        action: () => {
          onClose();
          onLockApp();
        },
        category: tr("Security", "الأمان"),
      });
    }
    return items;
  }, [privacyMode, togglePrivacyMode, settings.pinHash, onClose, onOpenAddModal, onLockApp, tr]);

  // Dynamic search across Accounts, Transactions, Bills, Installments, IOUs, Goals
  const matchedEntities: CommandItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: CommandItem[] = [];

    accounts
      .filter((a) => a.name.toLowerCase().includes(q) || a.currency.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((a) => {
        const cur = getAccountBalanceCurrency(a);
        results.push({
          id: `acc-${a.id}`,
          title: a.name,
          subtitle: a.type.replace("_", " "),
          amountText: `${a.balance < 0 ? "-" : ""}${formatCurrency(a.balance, cur)}`,
          icon: <CreditCard size={16} className="text-accent" />,
          action: () => onNavigate("accounts"),
          category: "Accounts",
        });
      });

    transactions
      .filter((tx) => {
        const acc = getAccountById(tx.accountId);
        return (
          tx.note.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          acc?.name.toLowerCase().includes(q) ||
          String(tx.amount).includes(q)
        );
      })
      .slice(0, 5)
      .forEach((tx) => {
        const acc = getAccountById(tx.accountId);
        const cur = getAccountBalanceCurrency(acc);
        results.push({
          id: `tx-${tx.id}`,
          title: tx.note || tx.category,
          subtitle: `${acc?.name ?? "Account"} · ${formatDate(tx.date)}`,
          amountText: formatCurrency(tx.amount, cur),
          icon:
            tx.type === "income" ? (
              <ArrowDownLeft size={16} className="text-up" />
            ) : tx.type === "expense" ? (
              <ArrowUpRight size={16} className="text-down" />
            ) : (
              <ArrowLeftRight size={16} className="text-info" />
            ),
          action: () => onNavigate("transactions"),
          category: "Transactions",
        });
      });

    recurring
      .filter((b) => b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((b) => {
        const cur = getAccountBalanceCurrency(getAccountById(b.accountId));
        results.push({
          id: `bill-${b.id}`,
          title: b.name,
          subtitle: `Due ${formatDate(b.nextDueDate)} · ${b.frequency}`,
          amountText: formatCurrency(b.amount, cur),
          icon: <CalendarClock size={16} className="text-warn" />,
          action: () => onNavigate("commitments"),
          category: "Bills",
        });
      });

    (installments ?? [])
      .filter(
        (inst) =>
          inst.name.toLowerCase().includes(q) ||
          (inst.provider && inst.provider.toLowerCase().includes(q)),
      )
      .slice(0, 3)
      .forEach((inst) => {
        const cur = getAccountBalanceCurrency(getAccountById(inst.accountId));
        results.push({
          id: `inst-${inst.id}`,
          title: inst.name,
          subtitle: `${inst.paidMonths}/${inst.totalMonths} paid${inst.provider ? ` · ${inst.provider}` : ""}`,
          amountText: `${formatCurrency(inst.monthlyAmount, cur)}/mo`,
          icon: <Layers size={16} className="text-info" />,
          action: () => onNavigate("commitments"),
          category: "Installments",
        });
      });

    ious
      .filter(
        (i) =>
          i.personName.toLowerCase().includes(q) || (i.note && i.note.toLowerCase().includes(q)),
      )
      .slice(0, 3)
      .forEach((i) => {
        const cur = getAccountBalanceCurrency(getAccountById(i.accountId));
        results.push({
          id: `iou-${i.id}`,
          title: i.personName,
          subtitle: `${i.type === "lent" ? "Owed to you" : "You owe"} · ${i.status}`,
          amountText: formatCurrency(i.amount, cur),
          icon: <Users size={16} className="text-up" />,
          action: () => onNavigate("ious"),
          category: "IOUs",
        });
      });

    savingsGoals
      .filter((g) => g.name.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((g) => {
        results.push({
          id: `goal-${g.id}`,
          title: g.name,
          subtitle: `Savings Goal`,
          amountText: `${formatCurrency(g.currentAmount, g.currency)} / ${formatCurrency(g.targetAmount, g.currency)}`,
          icon: <Target size={16} className="text-up" />,
          action: () => onNavigate("goals"),
          category: "Goals",
        });
      });

    return results;
  }, [
    query,
    accounts,
    transactions,
    recurring,
    installments,
    ious,
    savingsGoals,
    getAccountById,
    onNavigate,
  ]);

  // Combined searchable items (with natural-language quick add suggestion)
  const filteredItems: CommandItem[] = useMemo(() => {
    if (!query.trim()) {
      return [...quickActions, ...navItems];
    }
    const q = query.toLowerCase();
    const parsedQuick =
      accounts.length > 0 ? parseQuickAdd(query, { accounts, customCategories }) : null;
    const quickItem: CommandItem[] = parsedQuick
      ? [
          {
            id: "cmd-quick-add",
            title: tr(
              `Add ${parsedQuick.type === "income" ? "income" : "expense"}: ${parsedQuick.note}`,
              `إضافة ${parsedQuick.type === "income" ? "دخل" : "مصروف"}: ${parsedQuick.note}`,
            ),
            subtitle: `${translateCategory(parsedQuick.category, lang)} · ${accounts.find((a) => a.id === (parsedQuick.accountId ?? accounts[0].id))?.name ?? ""}`,
            amountText: formatCurrency(
              parsedQuick.amount,
              getAccountBalanceCurrency(
                accounts.find((a) => a.id === (parsedQuick.accountId ?? accounts[0].id)),
              ),
            ),
            icon: (
              <Plus size={16} className={parsedQuick.type === "income" ? "text-up" : "text-down"} />
            ),
            category: tr("Quick Add", "إضافة سريعة"),
            action: () => {
              const targetAccId = parsedQuick.accountId ?? accounts[0].id;
              addTransaction({
                type: parsedQuick.type,
                amount: parsedQuick.amount,
                category: parsedQuick.category,
                note: parsedQuick.note,
                date: todayISO(),
                accountId: targetAccId,
              });
              addToast({
                type: "success",
                message: tr(`Logged "${parsedQuick.note}"`, `تم تسجيل "${parsedQuick.note}"`),
              });
            },
          },
        ]
      : [];
    const actions = quickActions.filter(
      (a) =>
        a.title.toLowerCase().includes(q) || (a.subtitle && a.subtitle.toLowerCase().includes(q)),
    );
    const navs = navItems.filter(
      (n) =>
        n.title.toLowerCase().includes(q) || (n.subtitle && n.subtitle.toLowerCase().includes(q)),
    );
    return [...quickItem, ...matchedEntities, ...actions, ...navs];
  }, [
    query,
    quickActions,
    navItems,
    matchedEntities,
    accounts,
    customCategories,
    addTransaction,
    addToast,
    lang,
    tr,
  ]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex(
        (prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length),
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
        onClose();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  useEffect(() => {
    if (listRef.current) {
      const selectedEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center p-3 sm:p-6 md:p-20 pt-[calc(1rem+env(safe-area-inset-top))]">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity animate-fade-in"
        onClick={onClose}
      />

      {/* Palette Modal */}
      <div className="relative w-full max-w-xl bg-card border border-border rounded-card-lg shadow-modal overflow-hidden z-10 animate-slide-up flex flex-col max-h-[82dvh]">
        {/* Search input header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-surface">
          <Search size={18} className="text-muted flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            className="w-full bg-transparent text-sm text-ink placeholder-muted focus:outline-none min-h-[32px]"
            placeholder={tr(
              "Search transactions, accounts, bills, IOUs, installments...",
              "ابحث في المعاملات، الحسابات، الفواتير، الديون، والأقساط...",
            )}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-card-elevated"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="sm:hidden text-xs text-muted hover:text-ink px-2 py-1"
          >
            {tr("Done", "تم")}
          </button>
          <span className="hidden sm:inline-block text-[10px] text-muted border border-border bg-card px-1.5 py-0.5 rounded font-mono">
            ESC
          </span>
        </div>

        {/* Results List */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2 space-y-1 max-h-[60dvh]">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-muted text-sm">
              <Coins size={28} className="mx-auto mb-2 opacity-30" />
              {tr(`No results found for "${query}"`, `لا توجد نتائج لـ "${query}"`)}
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-index={index}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[48px] rounded-xl text-start transition-colors duration-150 ${
                    isSelected
                      ? "bg-accent/12 text-ink border border-accent/30"
                      : "text-muted hover:bg-surface border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 border ${
                        isSelected
                          ? "bg-accent/15 border-accent/30 text-accent"
                          : "bg-surface border-border text-muted"
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate text-ink">{item.title}</p>
                      {(item.subtitle || item.amountText) && (
                        <p className="text-xs text-muted truncate flex items-center gap-1.5">
                          {item.subtitle && <span className="truncate">{item.subtitle}</span>}
                          {item.amountText && (
                            <span
                              className={`font-semibold text-muted ltr-nums flex-shrink-0 ${
                                privacyMode ? "privacy-blur" : ""
                              }`}
                            >
                              · {item.amountText}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-muted font-medium uppercase tracking-wider px-2 py-0.5 rounded-md bg-surface border border-border flex-shrink-0">
                    {item.category}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="hidden sm:flex px-4 py-2.5 border-t border-border bg-surface items-center justify-between text-[11px] text-muted">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="bg-card border border-border px-1.5 py-0.5 rounded text-[10px] font-mono text-muted">
                ↑
              </kbd>
              <kbd className="bg-card border border-border px-1.5 py-0.5 rounded text-[10px] font-mono text-muted">
                ↓
              </kbd>{" "}
              to navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="bg-card border border-border px-1.5 py-0.5 rounded text-[10px] font-mono text-muted">
                ↵
              </kbd>{" "}
              to select
            </span>
          </div>
          <span className="text-accent font-semibold">Walleteer Command</span>
        </div>
      </div>
    </div>
  );
}
