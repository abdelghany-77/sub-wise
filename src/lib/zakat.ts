import { tryAccountBalanceInBase } from "./utils";
import type { Account, ExchangeRates, Installment, Iou } from "../types";
import type { GoldFxSnapshot, InvestmentHolding } from "../types/investments";

export const NISAB_GOLD_24K_GRAMS = 85;
export const ZAKAT_RATE = 0.025;

export interface ZakatOptions {
  manualGold24kEgp?: number | null;
  includeStocksAndFunds: boolean;
  includeFixedIncome: boolean;
  includeCrypto: boolean;
  includeReceivables: boolean;
  deductShortTermDebts: boolean;
  hawlCompleted: boolean;
  extraCashEgp?: number;
}

export const DEFAULT_ZAKAT_OPTIONS: ZakatOptions = {
  manualGold24kEgp: null,
  includeStocksAndFunds: true,
  includeFixedIncome: true,
  includeCrypto: true,
  includeReceivables: true,
  deductShortTermDebts: true,
  hawlCompleted: true,
  extraCashEgp: 0,
};

export interface ComputeZakatInput {
  accounts: Account[];
  exchangeRates: ExchangeRates;
  holdings?: InvestmentHolding[];
  resolveHoldingLivePrice?: (h: InvestmentHolding) => number;
  goldFx?: GoldFxSnapshot | null;
  ious?: Iou[];
  installments?: Installment[];
  options: ZakatOptions;
}

export interface ZakatResult {
  gold24kPerGramEgp: number;
  nisabEgp: number;
  cashAndBankEgp: number;
  goldEgp: number;
  investmentsEgp: number;
  fixedIncomeEgp: number;
  cryptoEgp: number;
  receivablesEgp: number;
  shortTermDebtsEgp: number;
  grossZakatableEgp: number;
  deductibleDebtsEgp: number;
  netZakatableEgp: number;
  aboveNisab: boolean;
  zakatDueEgp: number;
}

function currencyToEgp(
  amount: number,
  currency: string,
  exchangeRates: ExchangeRates,
  goldFx?: GoldFxSnapshot | null,
): number {
  const c = currency.toUpperCase();
  if (c === "EGP") return amount;
  if (c === "USD" && goldFx?.usdEgp) return amount * goldFx.usdEgp;
  if (c === "EUR" && goldFx?.eurEgp) return amount * goldFx.eurEgp;
  if (c === "SAR" && goldFx?.sarEgp) return amount * goldFx.sarEgp;
  const rate = exchangeRates[c];
  return rate && rate > 0 ? amount * rate : amount;
}

export function computeZakat({
  accounts,
  exchangeRates,
  holdings = [],
  resolveHoldingLivePrice,
  goldFx,
  ious = [],
  installments = [],
  options,
}: ComputeZakatInput): ZakatResult {
  const liveGold24k =
    goldFx?.gold24kEgp && goldFx.gold24kEgp > 0 ? goldFx.gold24kEgp : exchangeRates.GOLD_24K;
  const gold24kPerGramEgp =
    options.manualGold24kEgp && options.manualGold24kEgp > 0
      ? options.manualGold24kEgp
      : liveGold24k;
  const liveGold21k =
    options.manualGold24kEgp && options.manualGold24kEgp > 0
      ? (options.manualGold24kEgp * 21) / 24
      : goldFx?.gold21kEgp && goldFx.gold21kEgp > 0
        ? goldFx.gold21kEgp
        : exchangeRates.GOLD_21K;

  const nisabEgp = NISAB_GOLD_24K_GRAMS * gold24kPerGramEgp;

  let cashAndBankEgp = Math.max(0, options.extraCashEgp ?? 0);
  let goldEgp = 0;
  let shortTermDebtsEgp = 0;

  for (const acc of accounts) {
    if (acc.assetType === "gold_24k") {
      const val = acc.unitBalance !== undefined ? acc.unitBalance * gold24kPerGramEgp : acc.balance;
      if (val > 0) goldEgp += val;
      continue;
    }
    if (acc.assetType === "gold_21k") {
      const val = acc.unitBalance !== undefined ? acc.unitBalance * liveGold21k : acc.balance;
      if (val > 0) goldEgp += val;
      continue;
    }
    const baseVal = tryAccountBalanceInBase(acc, exchangeRates) ?? acc.balance;
    if (baseVal >= 0) {
      cashAndBankEgp += baseVal;
    } else {
      shortTermDebtsEgp += Math.abs(baseVal);
    }
  }

  let investmentsEgp = 0;
  let fixedIncomeEgp = 0;
  let cryptoEgp = 0;

  for (const h of holdings) {
    const unitPrice = resolveHoldingLivePrice
      ? resolveHoldingLivePrice(h)
      : (h.manualPrice ?? h.avgCost);
    const rawVal = Math.max(0, h.quantity * unitPrice);
    const valEgp = currencyToEgp(rawVal, h.currency, exchangeRates, goldFx);

    if (h.assetClass === "gold") {
      goldEgp += valEgp;
    } else if (h.assetClass === "egx_stock" || h.assetClass === "global_stock") {
      if (options.includeStocksAndFunds) investmentsEgp += valEgp;
    } else if (h.assetClass === "fixed_income") {
      if (options.includeFixedIncome) fixedIncomeEgp += valEgp;
    } else if (h.assetClass === "crypto") {
      if (options.includeCrypto) cryptoEgp += valEgp;
    }
  }

  let receivablesEgp = 0;
  for (const iou of ious) {
    if (iou.status !== "pending") continue;
    const acc = accounts.find((a) => a.id === iou.accountId);
    const valEgp = currencyToEgp(iou.amount, acc?.currency ?? "EGP", exchangeRates, goldFx);
    if (iou.type === "lent") {
      if (options.includeReceivables) receivablesEgp += valEgp;
    } else {
      shortTermDebtsEgp += valEgp;
    }
  }

  for (const inst of installments) {
    if (inst.status === "completed" || inst.paidMonths >= inst.totalMonths) continue;
    const acc = accounts.find((a) => a.id === inst.accountId);
    shortTermDebtsEgp += currencyToEgp(
      inst.monthlyAmount,
      acc?.currency ?? "EGP",
      exchangeRates,
      goldFx,
    );
  }

  const grossZakatableEgp =
    cashAndBankEgp + goldEgp + investmentsEgp + fixedIncomeEgp + cryptoEgp + receivablesEgp;
  const deductibleDebtsEgp = options.deductShortTermDebts ? shortTermDebtsEgp : 0;
  const netZakatableEgp = Math.max(0, grossZakatableEgp - deductibleDebtsEgp);
  const aboveNisab = netZakatableEgp >= nisabEgp;
  const zakatDueEgp = aboveNisab && options.hawlCompleted ? netZakatableEgp * ZAKAT_RATE : 0;

  return {
    gold24kPerGramEgp,
    nisabEgp,
    cashAndBankEgp,
    goldEgp,
    investmentsEgp,
    fixedIncomeEgp,
    cryptoEgp,
    receivablesEgp,
    shortTermDebtsEgp,
    grossZakatableEgp,
    deductibleDebtsEgp,
    netZakatableEgp,
    aboveNisab,
    zakatDueEgp,
  };
}
