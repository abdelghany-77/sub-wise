import { useEffect, useMemo, useRef, useState } from "react";
import type { AnalyzeAssetParams } from "./technicalAnalysis";
import type {
  AssetDecisionAnalysis,
  FixedIncomeAnalysis,
  FixedIncomeDetails,
} from "../types/investments";

export type BatchAnalysisJob =
  | { key: string; kind: "market"; input: AnalyzeAssetParams }
  | {
      key: string;
      kind: "fixed";
      fixedIncome: FixedIncomeDetails;
      inflationRatePct: number;
    };

type TAFnMap = {
  analyzeMarketAsset: {
    args: [AnalyzeAssetParams];
    result: AssetDecisionAnalysis;
  };
  analyzeFixedIncome: {
    args: [FixedIncomeDetails, number];
    result: FixedIncomeAnalysis;
  };
  analyzeBatch: {
    args: [BatchAnalysisJob[]];
    result: Record<string, AssetDecisionAnalysis | FixedIncomeAnalysis>;
  };
};

type TAFnName = keyof TAFnMap;

const ALLOWED_FNS = new Set<string>([
  "analyzeMarketAsset",
  "analyzeFixedIncome",
  "analyzeBatch",
]);

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let nextId = 1;
const pending = new Map<number, PendingRequest>();

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === "undefined") return null;
  if (workerInstance) return workerInstance;
  try {
    const w = new Worker(
      new URL("../workers/technicalAnalysis.worker.ts", import.meta.url),
      { type: "module" },
    );
    w.addEventListener("message", (event: MessageEvent) => {
      const msg = event.data as
        | { id: number; ok: true; result: unknown }
        | { id: number; ok: false; error: string };
      const req = pending.get(msg.id);
      if (!req) return;
      pending.delete(msg.id);
      if (msg.ok) req.resolve(msg.result);
      else req.reject(new Error(msg.error));
    });
    w.addEventListener("error", (err) => {
      workerFailed = true;
      for (const req of pending.values()) {
        req.reject(new Error(err.message || "TA worker error"));
      }
      pending.clear();
      workerInstance = null;
    });
    workerInstance = w;
    return w;
  } catch {
    workerFailed = true;
    return null;
  }
}

async function runFallback<K extends TAFnName>(
  fn: K,
  args: TAFnMap[K]["args"],
): Promise<TAFnMap[K]["result"]> {
  const ta = await import("./technicalAnalysis");
  if (fn === "analyzeMarketAsset") {
    return ta.analyzeMarketAsset(
      (args as TAFnMap["analyzeMarketAsset"]["args"])[0],
    ) as TAFnMap[K]["result"];
  }
  if (fn === "analyzeFixedIncome") {
    const [fi, inflation] = args as TAFnMap["analyzeFixedIncome"]["args"];
    return ta.analyzeFixedIncome(fi, inflation) as TAFnMap[K]["result"];
  }
  if (fn === "analyzeBatch") {
    const [jobs] = args as TAFnMap["analyzeBatch"]["args"];
    const out: Record<string, AssetDecisionAnalysis | FixedIncomeAnalysis> = {};
    for (const job of jobs) {
      out[job.key] =
        job.kind === "fixed"
          ? ta.analyzeFixedIncome(job.fixedIncome, job.inflationRatePct)
          : ta.analyzeMarketAsset(job.input);
    }
    return out as TAFnMap[K]["result"];
  }
  throw new Error(`Unsupported TA function: ${String(fn)}`);
}

export function runTA<K extends TAFnName>(
  fn: K,
  ...args: TAFnMap[K]["args"]
): Promise<TAFnMap[K]["result"]> {
  if (!ALLOWED_FNS.has(fn)) {
    return Promise.reject(new Error(`Disallowed TA function: ${String(fn)}`));
  }
  const worker = getWorker();
  if (!worker) {
    return runFallback(fn, args);
  }
  return new Promise<TAFnMap[K]["result"]>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, {
      resolve: (val) => resolve(val as TAFnMap[K]["result"]),
      reject: () => {
        runFallback(fn, args).then(resolve, reject);
      },
    });
    worker.postMessage({ id, fn, args });
  });
}

function marketInputKey(input: AnalyzeAssetParams | null): string {
  if (!input) return "";
  const lastCandle = input.candles[input.candles.length - 1];
  return JSON.stringify([
    input.currentPrice,
    input.fiftyTwoWeekHigh,
    input.fiftyTwoWeekLow,
    input.riskProfile,
    input.isOwned,
    input.avgCost,
    input.portfolioWeightPct,
    input.maxSingleAssetPct,
    input.targetBuyPrice,
    input.targetExitPrice,
    input.candles.length,
    lastCandle?.date,
    lastCandle?.close,
  ]);
}

export function useMarketAnalysis(input: AnalyzeAssetParams | null): {
  data: AssetDecisionAnalysis | null;
  loading: boolean;
} {
  const [data, setData] = useState<AssetDecisionAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const reqRef = useRef(0);
  const key = useMemo(() => marketInputKey(input), [input]);

  useEffect(() => {
    if (!input || !key) {
      setData(null);
      setLoading(false);
      return;
    }
    const id = ++reqRef.current;
    setLoading(true);
    runTA("analyzeMarketAsset", input)
      .then((res) => {
        if (reqRef.current === id) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (reqRef.current === id) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, loading };
}

export function useFixedIncomeAnalysis(
  fixedIncome: FixedIncomeDetails | null | undefined,
  inflationRatePct: number,
): {
  data: FixedIncomeAnalysis | null;
  loading: boolean;
} {
  const [data, setData] = useState<FixedIncomeAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const reqRef = useRef(0);
  const key = useMemo(
    () => (fixedIncome ? JSON.stringify([fixedIncome, inflationRatePct]) : ""),
    [fixedIncome, inflationRatePct],
  );

  useEffect(() => {
    if (!fixedIncome || !key) {
      setData(null);
      setLoading(false);
      return;
    }
    const id = ++reqRef.current;
    setLoading(true);
    runTA("analyzeFixedIncome", fixedIncome, inflationRatePct)
      .then((res) => {
        if (reqRef.current === id) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (reqRef.current === id) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, loading };
}

function batchKey(jobs: BatchAnalysisJob[]): string {
  if (jobs.length === 0) return "";
  return JSON.stringify(
    jobs.map((j) =>
      j.kind === "fixed"
        ? [j.key, "f", j.fixedIncome, j.inflationRatePct]
        : [j.key, "m", marketInputKey(j.input)],
    ),
  );
}

export function useBatchAnalysis(jobs: BatchAnalysisJob[]): {
  data: Record<string, AssetDecisionAnalysis | FixedIncomeAnalysis>;
  loading: boolean;
} {
  const [data, setData] = useState<
    Record<string, AssetDecisionAnalysis | FixedIncomeAnalysis>
  >({});
  const [loading, setLoading] = useState(false);
  const reqRef = useRef(0);
  const key = useMemo(() => batchKey(jobs), [jobs]);

  useEffect(() => {
    if (jobs.length === 0) {
      setData({});
      setLoading(false);
      return;
    }
    const id = ++reqRef.current;
    setLoading(true);
    runTA("analyzeBatch", jobs)
      .then((res) => {
        if (reqRef.current === id) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (reqRef.current === id) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, loading };
}
