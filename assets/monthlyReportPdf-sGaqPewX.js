const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./jspdf.es.min-DyNrtksC.js","./index-CoSEaVeF.js","./react-vendor-Eyq9hHMT.js","./index-CVoJ5SG5.css"])))=>i.map(i=>d[i]);
import{_ as m,aH as u}from"./index-CoSEaVeF.js";import"./react-vendor-Eyq9hHMT.js";function r(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function a(e,n){return`${n} ${Math.round(e).toLocaleString("en-US")}`}async function _(e){const[{default:n},{jsPDF:h}]=await Promise.all([m(()=>import("./html2canvas.esm-DXEQVQnt.js"),[],import.meta.url),m(()=>import("./jspdf.es.min-DyNrtksC.js").then(t=>t.j),__vite__mapDeps([0,1,2,3]),import.meta.url)]),i=e.lang==="ar",o=document.createElement("div");o.dir=i?"rtl":"ltr",o.style.position="fixed",o.style.left="-9999px",o.style.top="0",o.style.width="794px",o.style.padding="40px",o.style.background="#ffffff",o.style.color="#0f172a",o.style.fontFamily='"IBM Plex Sans Arabic", "Inter", sans-serif',o.style.boxSizing="border-box";const x=e.topCategories.slice(0,8).map(([t,l])=>`
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${r(t)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:${i?"left":"right"};direction:ltr;font-weight:600;">${r(a(l,e.currency))}</td>
      </tr>`).join(""),b=e.topTags.slice(0,6).map(t=>`
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">#${r(t.tag)} (${t.count})</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:${i?"left":"right"};direction:ltr;font-weight:600;">${r(a(t.amount,e.currency))}</td>
      </tr>`).join(""),y=e.accounts.slice(0,10).map(t=>`
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${r(t.name)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:${i?"left":"right"};direction:ltr;font-weight:600;">${r(a(t.balance,t.currency))}</td>
      </tr>`).join("");o.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #2563eb;padding-bottom:16px;margin-bottom:24px;">
      <div>
        <h1 style="margin:0;font-size:24px;font-weight:700;color:#0f172a;">Walleteer</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#475569;">${i?"التقرير المالي الشهري":"Monthly Financial Report"}</p>
      </div>
      <div style="text-align:${i?"left":"right"};font-size:13px;color:#334155;">
        <div style="font-weight:700;">${r(e.periodLabel)}</div>
        <div>${new Date().toISOString().slice(0,10)}</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:28px;">
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${i?"الدخل":"Income"}</div>
        <div style="font-size:16px;font-weight:700;color:#059669;direction:ltr;">${r(a(e.income,e.currency))}</div>
      </div>
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${i?"المصروفات":"Expenses"}</div>
        <div style="font-size:16px;font-weight:700;color:#e11d48;direction:ltr;">${r(a(e.expenses,e.currency))}</div>
      </div>
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${i?"الصافي":"Net"}</div>
        <div style="font-size:16px;font-weight:700;color:#0f172a;direction:ltr;">${r(a(e.net,e.currency))}</div>
      </div>
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;color:#64748b;">${i?"معدل الادخار":"Savings Rate"}</div>
        <div style="font-size:16px;font-weight:700;color:#2563eb;direction:ltr;">${e.savingsRate}%</div>
      </div>
    </div>

    ${x?`<h2 style="font-size:14px;font-weight:700;margin:0 0 8px;color:#1e293b;">${i?"أعلى فئات المصروفات":"Top Spending Categories"}</h2>
           <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:24px;">${x}</table>`:""}

    ${b?`<h2 style="font-size:14px;font-weight:700;margin:0 0 8px;color:#1e293b;">${i?"المصروفات حسب الوسوم":"Spending by Tags"}</h2>
           <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:24px;">${b}</table>`:""}

    ${y?`<h2 style="font-size:14px;font-weight:700;margin:0 0 8px;color:#1e293b;">${i?"أرصدة الحسابات":"Account Balances"}</h2>
           <table style="width:100%;border-collapse:collapse;font-size:12px;">${y}</table>`:""}
  `,document.body.appendChild(o);try{const t=await n(o,{scale:2,backgroundColor:"#ffffff",useCORS:!0}),l=t.toDataURL("image/png"),d=new h({orientation:"portrait",unit:"mm",format:"a4"}),s=d.internal.pageSize.getWidth(),p=d.internal.pageSize.getHeight(),c=t.height*s/t.width;let f=c,g=0;for(d.addImage(l,"PNG",0,g,s,c),f-=p;f>0;)g-=p,d.addPage(),d.addImage(l,"PNG",0,g,s,c),f-=p;const v=new Uint8Array(d.output("arraybuffer")),$=e.periodLabel.replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g,"-");return u(v,`walleteer-report-${$}.pdf`,"application/pdf")}finally{o.remove()}}export{_ as exportMonthlyReportPdf};
