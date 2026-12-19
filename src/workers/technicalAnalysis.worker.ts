import {
  analyzeFixedIncome,
  analyzeMarketAsset,
  type AnalyzeAssetParams,
} from "../lib/technicalAnalysis";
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

type WorkerRequest =
  | { id: number; fn: "analyzeMarketAsset"; args: [AnalyzeAssetParams] }
  | { id: number; fn: "analyzeFixedIncome"; args: [FixedIncomeDetails, number] }
  | { id: number; fn: "analyzeBatch"; args: [BatchAnalysisJob[]] };

type WorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const { id, fn, args } = event.data;
  try {
    let result: unknown;
    switch (fn) {
      case "analyzeMarketAsset":
        result = analyzeMarketAsset(args[0]);
        break;
      case "analyzeFixedIncome":
        result = analyzeFixedIncome(args[0], args[1]);
        break;
      case "analyzeBatch": {
        const out: Record<string, AssetDecisionAnalysis | FixedIncomeAnalysis> =
          {};
        for (const job of args[0]) {
          out[job.key] =
            job.kind === "fixed"
              ? analyzeFixedIncome(job.fixedIncome, job.inflationRatePct)
              : analyzeMarketAsset(job.input);
        }
        result = out;
        break;
      }
      default:
        throw new Error(`Unsupported TA worker fn: ${String(fn)}`);
    }
    const reply: WorkerResponse = { id, ok: true, result };
    self.postMessage(reply);
  } catch (err) {
    const reply: WorkerResponse = {
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(reply);
  }
});
