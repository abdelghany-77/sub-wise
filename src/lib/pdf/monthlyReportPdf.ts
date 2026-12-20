import { shareOrDownloadBinaryFile } from "../utils";
import type { AppLanguage } from "../../types";

export interface MonthlyReportPdfInput {
  periodLabel: string;
  lang: AppLanguage;
  currency: string;
  income: number;
  expenses: number;
  net: number;
  savingsRate: number;
  topCategories: Array<[string, number]>;
  topTags: Array<{ tag: string; amount: number; count: number }>;
  accounts: Array<{ name: string; balance: number; currency: string }>;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmt(val: number, cur: string): string {
  return `${cur} ${Math.round(val).toLocaleString("en-US")}`;
}

export async function exportMonthlyReportPdf(
  input: MonthlyReportPdfInput,
): Promise<"shared" | "downloaded"> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);

  const isRtl = input.lang === "ar";
  const wrapper = document.createElement("div");
  wrapper.dir = isRtl ? "rtl" : "ltr";
  wrapper.style.position = "fixed";
  wrapper.style.left = "-9999px";
  wrapper.style.top = "0";
  wrapper.style.width = "794px";
  wrapper.style.padding = "40px";
  wrapper.style.background = "#ffffff";
  wrapper.style.color = "#0f172a";
  wrapper.style.fontFamily = '"IBM Plex Sans Arabic", "Inter", sans-serif';
  wrapper.style.boxSizing = "border-box";

  const catRows = input.topCategories
    .slice(0, 8)
    .map(
      ([cat, amt]) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(cat)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:${isRtl ? "left" : "right"};direction:ltr;font-weight:600;">${escapeHtml(fmt(amt, input.currency))}</td>
      </tr>`,
    )
    .join("");

  const tagRows = input.topTags
    .slice(0, 6)
    .map(
      (t) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">#${escapeHtml(t.tag)} (${t.count})</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:${isRtl ? "left" : "right"};direction:ltr;font-weight:600;">${escapeHtml(fmt(t.amount, input.currency))}</td>
      </tr>`,
    )
    .join("");

  const accRows = input.accounts
    .slice(0, 10)
    .map(
      (a) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(a.name)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:${isRtl ? "left" : "right"};direction:ltr;font-weight:600;">${escapeHtml(fmt(a.balance, a.currency))}</td>
      </tr>`,
    )
    .join("");

  wrapper.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #2563eb;padding-bottom:16px;margin-bottom:24px;">
      <div>
        <h1 style="margin:0;font-size:24px;font-weight:700;color:#0f172a;">Walleteer</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#475569;">${isRtl ? "التقرير المالي الشهري" : "Monthly Financial Report"}</p>
      </div>
      <div style="text-align:${isRtl ? "left" : "right"};font-size:13px;color:#334155;">
        <div style="font-weight:700;">${escapeHtml(input.periodLabel)}</div>
        <div>${new Date().toISOString().slice(0, 10)}</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:28px;">
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${isRtl ? "الدخل" : "Income"}</div>
        <div style="font-size:16px;font-weight:700;color:#059669;direction:ltr;">${escapeHtml(fmt(input.income, input.currency))}</div>
      </div>
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${isRtl ? "المصروفات" : "Expenses"}</div>
        <div style="font-size:16px;font-weight:700;color:#e11d48;direction:ltr;">${escapeHtml(fmt(input.expenses, input.currency))}</div>
      </div>
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${isRtl ? "الصافي" : "Net"}</div>
        <div style="font-size:16px;font-weight:700;color:#0f172a;direction:ltr;">${escapeHtml(fmt(input.net, input.currency))}</div>
      </div>
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${isRtl ? "معدل الادخار" : "Savings Rate"}</div>
        <div style="font-size:16px;font-weight:700;color:#2563eb;direction:ltr;">${input.savingsRate}%</div>
      </div>
    </div>

    ${
      catRows
        ? `<h2 style="font-size:14px;font-weight:700;margin:0 0 8px;color:#1e293b;">${isRtl ? "أعلى فئات المصروفات" : "Top Spending Categories"}</h2>
           <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:24px;">${catRows}</table>`
        : ""
    }

    ${
      tagRows
        ? `<h2 style="font-size:14px;font-weight:700;margin:0 0 8px;color:#1e293b;">${isRtl ? "المصروفات حسب الوسوم" : "Spending by Tags"}</h2>
           <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:24px;">${tagRows}</table>`
        : ""
    }

    ${
      accRows
        ? `<h2 style="font-size:14px;font-weight:700;margin:0 0 8px;color:#1e293b;">${isRtl ? "أرصدة الحسابات" : "Account Balances"}</h2>
           <table style="width:100%;border-collapse:collapse;font-size:12px;">${accRows}</table>`
        : ""
    }
  `;

  document.body.appendChild(wrapper);
  try {
    const canvas = await html2canvas(wrapper, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
    });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgHeight = (canvas.height * pageWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;
    pdf.addImage(imgData, "PNG", 0, position, pageWidth, imgHeight);
    heightLeft -= pageHeight;
    while (heightLeft > 0) {
      position -= pageHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, pageWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    const bytes = new Uint8Array(pdf.output("arraybuffer"));
    const safeLabel = input.periodLabel.replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, "-");
    return shareOrDownloadBinaryFile(bytes, `walleteer-report-${safeLabel}.pdf`, "application/pdf");
  } finally {
    wrapper.remove();
  }
}
