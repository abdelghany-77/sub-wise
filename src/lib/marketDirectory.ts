import type { MarketSearchResult } from "../types/investments";

export interface DirectoryAsset {
  /** Exact Yahoo Finance symbol used for live charts & quotes (e.g. TMGH.CA or EGS540S1C014.CA). */
  symbol: string;
  /** Short ticker code shown in Thndr / EGX (e.g. TMGH, GOUR, AMES). */
  egxCode?: string;
  nameEn: string;
  nameAr: string;
  aliases?: string[];
  exchange: string;
  currency: string;
  assetClass: "egx_stock" | "global_stock" | "gold" | "crypto";
  quoteType?: string;
}

/**
 * Comprehensive bilingual (Arabic + English) directory of Egyptian Exchange (EGX)
 * stocks (including EGX30, EGX70/100, Thndr favorites, and ISIN-indexed IPOs like GOUR, TAQA, UBEE, ACTF, BONY)
 * plus major global stocks, ETFs, and crypto with Arabic aliases.
 */
export const MARKET_DIRECTORY: DirectoryAsset[] = [
  // ── User Thndr Watchlist / Core EGX Favorites ──────────────────────
  {
    symbol: "TMGH.CA",
    egxCode: "TMGH",
    nameEn: "Talaat Moustafa Group Holding",
    nameAr: "مجموعة طلعت مصطفى القابضة",
    aliases: ["طلعت مصطفى", "طلعت مصطفي", "تلاعت", "talaat mostafa", "tmg", "مدينتي", "الرحاب"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "COMI.CA",
    egxCode: "COMI",
    nameEn: "Commercial International Bank (CIB)",
    nameAr: "البنك التجاري الدولي",
    aliases: ["التجاري الدولي", "سي اي بي", "cib", "البنك التجارى"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "AMES.CA",
    egxCode: "AMES",
    nameEn: "Alexandria New Medical Center",
    nameAr: "المركز الطبي الجديد الإسكندرية",
    aliases: [
      "المركز الطبي الجديد",
      "اسكندرية الطبي",
      "الاسكندرية الطبي",
      "المركز الطبى",
      "alex medical",
    ],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGAL.CA",
    egxCode: "EGAL",
    nameEn: "Egypt Aluminum",
    nameAr: "مصر للألومنيوم",
    aliases: ["مصر للالومنيوم", "الومنيوم مصر", "الالومنيوم", "egypt aluminium", "نجع حمادي"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ETEL.CA",
    egxCode: "ETEL",
    nameEn: "Telecom Egypt (WE)",
    nameAr: "المصرية للاتصالات",
    aliases: ["وي", "we", "المصريه للاتصالات", "تي داتا", "telecom egypt"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "FWRY.CA",
    egxCode: "FWRY",
    nameEn: "Fawry for Banking Technology & E-Payments",
    nameAr: "فوري لتكنولوجيا البنوك والمدفوعات",
    aliases: ["فوري", "فورى", "fawry"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "SVCE.CA",
    egxCode: "SVCE",
    nameEn: "South Valley Cement",
    nameAr: "جنوب الوادي للأسمنت",
    aliases: ["جنوب الوادي", "جنوب الوادى للاسمنت", "اسمنت جنوب الوادي", "south valley"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGS540S1C014.CA",
    egxCode: "GOUR",
    nameEn: "Gourmet Egypt.Com Foods",
    nameAr: "جورميه مصر للأغذية",
    aliases: ["GOUR", "GOUR.CA", "جورميه", "جورمية", "جورميه ايجيبت", "gourmet", "gourmet egypt"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGCH.CA",
    egxCode: "EGCH",
    nameEn: "Egyptian Chemical Industries (KIMA)",
    nameAr: "الصناعات الكيماوية المصرية - كيما",
    aliases: ["كيما", "كيما اسوان", "الصناعات الكيماوية", "kima"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ALUM.CA",
    egxCode: "ALUM",
    nameEn: "Arab Aluminum Company",
    nameAr: "العربية للألومنيوم",
    aliases: ["العربيه للالومنيوم", "العربية للالومنيوم", "arab aluminium"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },

  // ── EGX30 & Major EGX70/100 Stocks ─────────────────────────────────
  {
    symbol: "SWDY.CA",
    egxCode: "SWDY",
    nameEn: "Elsewedy Electric",
    nameAr: "السويدي إليكتريك",
    aliases: ["السويدي", "السويدى", "السويدي للكابلات", "elsewedy", "el sewedy"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ABUK.CA",
    egxCode: "ABUK",
    nameEn: "Abu Qir Fertilizers",
    nameAr: "أبو قير للأسمدة",
    aliases: ["ابو قير", "ابوقير للاسمدة", "أبوقير", "abu qir"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MFPC.CA",
    egxCode: "MFPC",
    nameEn: "Misr Fertilizers Production (MOPCO)",
    nameAr: "مصر لإنتاج الأسمدة - موبكو",
    aliases: ["موبكو", "موبكو للاسمدة", "mopco"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "SKPC.CA",
    egxCode: "SKPC",
    nameEn: "Sidi Kerir Petrochemicals (SIDPEC)",
    nameAr: "سيدي كرير للبتروكيماويات",
    aliases: ["سيدي كرير", "سيدى كرير", "سيدبك", "sidpec"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "AMOC.CA",
    egxCode: "AMOC",
    nameEn: "Alexandria Mineral Oils (AMOC)",
    nameAr: "الإسكندرية للزيوت المعدنية - أموك",
    aliases: ["اموك", "أموك", "الاسكندرية للزيوت", "amoc"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "HRHO.CA",
    egxCode: "HRHO",
    nameEn: "EFG Holding (Hermes)",
    nameAr: "مجموعة إي إف جي القابضة - هيرميس",
    aliases: ["هيرميس", "اي اف جي", "المجموعة المالية هيرميس", "efg hermes", "hermes"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EFIH.CA",
    egxCode: "EFIH",
    nameEn: "e-finance for Digital & Financial Investments",
    nameAr: "إي فاينانس للاستثمارات المالية والرقمية",
    aliases: ["اي فاينانس", "ايفاينانس", "efinance", "e-finance"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "BTFH.CA",
    egxCode: "BTFH",
    nameEn: "Beltone Holding",
    nameAr: "بلتون القابضة",
    aliases: ["بلتون", "بلتون المالية", "beltone"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "PHDC.CA",
    egxCode: "PHDC",
    nameEn: "Palm Hills Developments",
    nameAr: "بالم هيلز للتعمير",
    aliases: ["بالم هيلز", "بالم", "palm hills"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EMFD.CA",
    egxCode: "EMFD",
    nameEn: "Emaar Misr for Development",
    nameAr: "إعمار مصر للتنمية",
    aliases: ["اعمار مصر", "إعمار", "emaar"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MASR.CA",
    egxCode: "MASR",
    nameEn: "Madinet Masr for Housing & Development",
    nameAr: "مدينة مصر للإسكان والتعمير",
    aliases: ["مدينة مصر", "مدينة نصر للاسكان", "MNHD", "madinet masr"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "HELI.CA",
    egxCode: "HELI",
    nameEn: "Heliopolis Company for Housing & Development",
    nameAr: "مصر الجديدة للإسكان والتعمير",
    aliases: ["مصر الجديدة", "مصر الجديده للاسكان", "heliopolis"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "OCDI.CA",
    egxCode: "OCDI",
    nameEn: "SODIC (Sixth of October Development)",
    nameAr: "السادس من أكتوبر للتنمية - سوديك",
    aliases: ["سوديك", "sodic"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EAST.CA",
    egxCode: "EAST",
    nameEn: "Eastern Company",
    nameAr: "الشرقية - إيسترن كومباني",
    aliases: ["الشرقية للدخان", "ايسترن كومباني", "الشرقيه للدخان", "eastern tobacco"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "JUFO.CA",
    egxCode: "JUFO",
    nameEn: "Juhayna Food Industries",
    nameAr: "جهينة للصناعات الغذائية",
    aliases: ["جهينة", "جهينه", "juhayna"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EFID.CA",
    egxCode: "EFID",
    nameEn: "Edita Food Industries",
    nameAr: "إيديتا للصناعات الغذائية",
    aliases: ["ايديتا", "إيديتا", "edita"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "OLFI.CA",
    egxCode: "OLFI",
    nameEn: "Obour Land for Food Industries",
    nameAr: "عبور لاند للصناعات الغذائية",
    aliases: ["عبور لاند", "عبورلاند", "obour land"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "DOMT.CA",
    egxCode: "DOMT",
    nameEn: "Arabian Food Industries (Domty)",
    nameAr: "الصناعات الغذائية العربية - دومتي",
    aliases: ["دومتي", "دومتى", "domty"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ISPH.CA",
    egxCode: "ISPH",
    nameEn: "Ibnsina Pharma",
    nameAr: "ابن سينا فارما",
    aliases: ["ابن سينا", "بن سينا فارما", "ibnsina"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "RMDA.CA",
    egxCode: "RMDA",
    nameEn: "Tenth of Ramadan Pharmaceutical (Rameda)",
    nameAr: "العاشر من رمضان للأدوية - راميدا",
    aliases: ["راميدا", "rameda"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "CLHO.CA",
    egxCode: "CLHO",
    nameEn: "Cleopatra Hospital Company",
    nameAr: "مستشفى كليوباترا",
    aliases: ["كليوباترا", "مستشفي كليوباترا", "cleopatra"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ORAS.CA",
    egxCode: "ORAS",
    nameEn: "Orascom Construction",
    nameAr: "أوراسكوم للإنشاءات",
    aliases: ["اوراسكوم للانشاء", "اوراسكوم كونستراكشن", "orascom construction"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ORHD.CA",
    egxCode: "ORHD",
    nameEn: "Orascom Development Egypt",
    nameAr: "أوراسكوم للتنمية مصر",
    aliases: ["اوراسكوم للتنمية", "اوراسكوم للتنميه", "الجونة", "orascom development"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "OIH.CA",
    egxCode: "OIH",
    nameEn: "Orascom Investment Holding",
    nameAr: "أوراسكوم للاستثمار القابضة",
    aliases: ["اوراسكوم للاستثمار", "orascom investment"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ORWE.CA",
    egxCode: "ORWE",
    nameEn: "Oriental Weavers Carpet",
    nameAr: "النساجون الشرقيون للسجاد",
    aliases: ["النساجون الشرقيون", "النساجون", "oriental weavers"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ALCN.CA",
    egxCode: "ALCN",
    nameEn: "Alexandria Container & Cargo Handling",
    nameAr: "الإسكندرية لتداول الحاويات",
    aliases: [
      "اسكندرية للحاويات",
      "تداول الحاويات",
      "الاسكندريه لتداول الحاويات",
      "alex container",
    ],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "CSAG.CA",
    egxCode: "CSAG",
    nameEn: "Canal Shipping Agencies",
    nameAr: "القناة للتوكيلات الملاحية",
    aliases: ["القناة للتوكيلات", "القناه للتوكيلات الملاحيه", "canal shipping"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ADIB.CA",
    egxCode: "ADIB",
    nameEn: "Abu Dhabi Islamic Bank Egypt",
    nameAr: "مصرف أبو ظبي الإسلامي - مصر",
    aliases: ["ابو ظبي الاسلامي", "أبوظبي الإسلامي", "مصرف ابوظبي", "adib"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "CIEB.CA",
    egxCode: "CIEB",
    nameEn: "Credit Agricole Egypt",
    nameAr: "بنك كريدي أجريكول مصر",
    aliases: ["كريدي اجريكول", "كريدى اجريكول", "credit agricole"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "HDBK.CA",
    egxCode: "HDBK",
    nameEn: "Housing & Development Bank",
    nameAr: "بنك التعمير والإسكان",
    aliases: ["التعمير والاسكان", "بنك التعمير", "housing bank"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "FAIT.CA",
    egxCode: "FAIT",
    nameEn: "Faisal Islamic Bank of Egypt",
    nameAr: "بنك فيصل الإسلامي المصري",
    aliases: ["بنك فيصل", "فيصل الاسلامي", "faisal bank"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EXPA.CA",
    egxCode: "EXPA",
    nameEn: "Export Development Bank of Egypt (EBank)",
    nameAr: "البنك المصري لتنمية الصادرات",
    aliases: ["تنمية الصادرات", "تنميه الصادرات", "ebank"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGBE.CA",
    egxCode: "EGBE",
    nameEn: "Egyptian Gulf Bank (EGBANK)",
    nameAr: "البنك المصري الخليجي",
    aliases: ["المصري الخليجي", "المصرى الخليجى", "egbank"],
    exchange: "EGX",
    currency: "USD",
    assetClass: "egx_stock",
  },
  {
    symbol: "SAUD.CA",
    egxCode: "SAUD",
    nameEn: "Al Baraka Bank Egypt",
    nameAr: "بنك البركة مصر",
    aliases: ["بنك البركة", "البركه", "al baraka"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "CANA.CA",
    egxCode: "CANA",
    nameEn: "Suez Canal Bank",
    nameAr: "بنك قناة السويس",
    aliases: ["قناة السويس", "بنك قناه السويس", "suez canal bank"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGS600M1C017.CA",
    egxCode: "UBEE",
    nameEn: "The United Bank",
    nameAr: "المصرف المتحد",
    aliases: ["UBEE", "UBEE.CA", "المصرف المتحد", "البنك المتحد", "united bank"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGS490S1C014.CA",
    egxCode: "TAQA",
    nameEn: "TAQA Arabia",
    nameAr: "طاقة عربية",
    aliases: ["TAQA", "TAQA.CA", "طاقة عربية", "طاقه عربيه", "طاقة", "taqa arabia"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGS7D5P1C019.CA",
    egxCode: "ACTF",
    nameEn: "Act Financial",
    nameAr: "أكت فاينانشال للاستشارات",
    aliases: ["ACTF", "ACTF.CA", "اكت فاينانشال", "اكت", "act financial"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGS656M1C010.CA",
    egxCode: "BONY",
    nameEn: "Bonyan for Development & Trade",
    nameAr: "بنيان للتنمية والتجارة",
    aliases: ["BONY", "BONY.CA", "بنيان", "bonyan"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "GBCO.CA",
    egxCode: "GBCO",
    nameEn: "GB Corp (Ghabbour Auto)",
    nameAr: "جي بي كورب - غبور أوتو",
    aliases: ["جي بي اوتو", "جي بي كورب", "غبور", "AUTO", "gb auto", "gb corp"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "CCAP.CA",
    egxCode: "CCAP",
    nameEn: "Qalaa Holdings",
    nameAr: "القلعة للاستثمارات المالية",
    aliases: ["القلعة", "القلعه", "qalaa", "citadel"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "RAYA.CA",
    egxCode: "RAYA",
    nameEn: "Raya Holding for Financial Investments",
    nameAr: "راية القابضة للاستثمارات المالية",
    aliases: ["راية", "رايه", "raya"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MTIE.CA",
    egxCode: "MTIE",
    nameEn: "MM Group for Industry & International Trade (MTI)",
    nameAr: "إم إم جروب للصناعة والتجارة - إم تي آي",
    aliases: ["ام ام جروب", "ام تي اي", "mti", "mm group"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "CICH.CA",
    egxCode: "CICH",
    nameEn: "CI Capital Holding",
    nameAr: "سي آي كابيتال القابضة",
    aliases: ["سي اي كابيتال", "سى اى كابيتال", "ci capital"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "CNFN.CA",
    egxCode: "CNFN",
    nameEn: "Contact Financial Holding",
    nameAr: "كونتكت المالية القابضة",
    aliases: ["كونتكت", "ثروة كابيتال", "contact"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "BINV.CA",
    egxCode: "BINV",
    nameEn: "B Investments Holding",
    nameAr: "بي إنفستمنتس القابضة",
    aliases: ["بي انفستمنتس", "بى انفستمنتس", "b investments"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MCQE.CA",
    egxCode: "MCQE",
    nameEn: "Misr Cement (Qena)",
    nameAr: "مصر للأسمنت - قنا",
    aliases: ["اسمنت قنا", "مصر للاسمنت قنا", "misr cement"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ARCC.CA",
    egxCode: "ARCC",
    nameEn: "Arabian Cement Company",
    nameAr: "العربية للأسمنت",
    aliases: ["العربية للاسمنت", "العربيه للاسمنت", "arabian cement"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "SCEM.CA",
    egxCode: "SCEM",
    nameEn: "Sinai Cement",
    nameAr: "أسمنت سيناء",
    aliases: ["اسمنت سيناء", "اسمنت سينا", "sinai cement"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ATQA.CA",
    egxCode: "ATQA",
    nameEn: "Misr National Steel (Ataqa)",
    nameAr: "مصر الوطنية للصلب - عتاقة",
    aliases: ["عتاقة", "عتاقه", "حديد عتاقة", "ataqa"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ISMQ.CA",
    egxCode: "ISMQ",
    nameEn: "Iron & Steel for Mines & Quarries",
    nameAr: "الحديد والصلب للمناجم والمحاجر",
    aliases: ["الحديد والصلب للمناجم", "المناجم والمحاجر", "حديد المناجم"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EFIC.CA",
    egxCode: "EFIC",
    nameEn: "Egyptian Financial & Industrial (EFIC)",
    nameAr: "المالية والصناعية المصرية",
    aliases: ["المالية والصناعية", "الماليه والصناعيه", "efic"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "PHAR.CA",
    egxCode: "PHAR",
    nameEn: "Egyptian International Pharmaceuticals (EIPICO)",
    nameAr: "المصرية الدولية للصناعات الدوائية - إيبيكو",
    aliases: ["ايبيكو", "إيبيكو للادوية", "eipico"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MIPH.CA",
    egxCode: "MIPH",
    nameEn: "Minapharm Pharmaceuticals",
    nameAr: "مينا فارم للأدوية",
    aliases: ["مينا فارم", "مينافارم", "minapharm"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "AXPH.CA",
    egxCode: "AXPH",
    nameEn: "Alexandria Pharmaceuticals",
    nameAr: "الإسكندرية للأدوية",
    aliases: ["اسكندرية للادوية", "الاسكندريه للادويه"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "SPMD.CA",
    egxCode: "SPMD",
    nameEn: "Speed Medical",
    nameAr: "سبيد ميديكال",
    aliases: ["سبيد ميديكال", "سبيد", "speed medical"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MCRO.CA",
    egxCode: "MCRO",
    nameEn: "Macro Group Pharmaceuticals",
    nameAr: "ماكرو جروب للمستحضرات الطبية",
    aliases: ["ماكرو", "ماكرو جروب", "macro"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "DSCW.CA",
    egxCode: "DSCW",
    nameEn: "Dice Sport & Casual Wear",
    nameAr: "دايس للملابس الجاهزة",
    aliases: ["دايس", "دايس للملابس", "dice"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ELEC.CA",
    egxCode: "ELEC",
    nameEn: "Electro Cable Egypt",
    nameAr: "الكابلات الكهربائية المصرية",
    aliases: ["الكابلات الكهربائية", "الكابلات", "electro cable"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "SUGR.CA",
    egxCode: "SUGR",
    nameEn: "Delta Sugar",
    nameAr: "الدلتا للسكر",
    aliases: ["الدلتا للسكر", "سكر الدلتا", "delta sugar"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "POUL.CA",
    egxCode: "POUL",
    nameEn: "Cairo Poultry",
    nameAr: "القاهرة للدواجن",
    aliases: ["القاهرة للدواجن", "القاهره للدواجن", "كوكي", "cairo poultry"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ISMA.CA",
    egxCode: "ISMA",
    nameEn: "Ismailia Misr Poultry",
    nameAr: "الإسماعيلية مصر للدواجن",
    aliases: ["اسماعيلية للدواجن", "الاسماعيليه للدواجن"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MPCO.CA",
    egxCode: "MPCO",
    nameEn: "Mansourah Poultry",
    nameAr: "المنصورة للدواجن",
    aliases: ["المنصورة للدواجن", "المنصوره للدواجن"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "IFAP.CA",
    egxCode: "IFAP",
    nameEn: "International Agricultural Products",
    nameAr: "الدولية للمحاصيل الزراعية",
    aliases: ["الدولية للمحاصيل", "المحاصيل الزراعية"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ZEOT.CA",
    egxCode: "ZEOT",
    nameEn: "Extracted Oils",
    nameAr: "الزيوت المستخلصة ومنتجاتها",
    aliases: ["الزيوت المستخلصة", "الزيوت المستخلصه"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ZMID.CA",
    egxCode: "ZMID",
    nameEn: "Zahraa Maadi Investment & Development",
    nameAr: "زهراء المعادي للاستثمار والتعمير",
    aliases: ["زهراء المعادي", "زهراء المعادى", "zahraa maadi"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ELSH.CA",
    egxCode: "ELSH",
    nameEn: "El Shams Housing & Urbanization",
    nameAr: "الشمس للإسكان والتعمير",
    aliases: ["الشمس للاسكان", "شمس للاسكان"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "UNIT.CA",
    egxCode: "UNIT",
    nameEn: "United Housing & Development",
    nameAr: "المتحدة للإسكان والتعمير",
    aliases: ["المتحدة للاسكان", "المتحده للاسكان"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ARAB.CA",
    egxCode: "ARAB",
    nameEn: "Arab Developers Holding",
    nameAr: "المطورون العرب القابضة",
    aliases: ["المطورون العرب", "بورتو جروب", "arab developers"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "AMER.CA",
    egxCode: "AMER",
    nameEn: "Amer Group Holding",
    nameAr: "مجموعة عامر القابضة",
    aliases: ["عامر جروب", "عامر القابضة", "amer group"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGTS.CA",
    egxCode: "EGTS",
    nameEn: "Egyptian Resorts Company",
    nameAr: "المصرية للمنتجعات السياحية",
    aliases: ["المنتجعات السياحية", "سهل حشيش", "egyptian resorts"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MHOT.CA",
    egxCode: "MHOT",
    nameEn: "Misr Hotels",
    nameAr: "مصر للفنادق",
    aliases: ["مصر للفنادق", "misr hotels"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "KZPC.CA",
    egxCode: "KZPC",
    nameEn: "Kafr El Zayat Pesticides",
    nameAr: "كفر الزيات للمبيدات والكيماويات",
    aliases: ["كفر الزيات للمبيدات", "كفر الزيات"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "LCSW.CA",
    egxCode: "LCSW",
    nameEn: "Lecico Egypt",
    nameAr: "ليسيكو مصر",
    aliases: ["ليسيكو", "ليسيكو مصر", "lecico"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "EGS3C071C015.CA",
    egxCode: "ECAP",
    nameEn: "El Ezz Porcelain (Gemma)",
    nameAr: "العز للسيراميك والبورسلين - الجوهرة",
    aliases: ["ECAP", "ECAP.CA", "الجوهرة", "العز للسيراميك", "gemma"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MEPA.CA",
    egxCode: "MEPA",
    nameEn: "Medical Packaging Company",
    nameAr: "العبوات الطبية",
    aliases: ["العبوات الطبية", "العبوات الطبيه"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ATLC.CA",
    egxCode: "ATLC",
    nameEn: "Al Tawfeek Leasing (AT Lease)",
    nameAr: "التوفيق للتأجير التمويلي",
    aliases: ["التوفيق للتاجير", "ايه تي ليس", "at lease"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "ETRS.CA",
    egxCode: "ETRS",
    nameEn: "Egyptian Transport (EGYTRANS)",
    nameAr: "المصرية لخدمات النقل - إيجيترانس",
    aliases: ["ايجيترانس", "إيجيترانس", "egytrans"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "MOIL.CA",
    egxCode: "MOIL",
    nameEn: "Maridive & Oil Services",
    nameAr: "خدمات الملاحة والبترول - ماريديف",
    aliases: ["ماريديف", "maridive"],
    exchange: "EGX",
    currency: "USD",
    assetClass: "egx_stock",
  },
  {
    symbol: "ACGC.CA",
    egxCode: "ACGC",
    nameEn: "Arab Cotton Ginning",
    nameAr: "العربية لحليج الأقطان",
    aliases: ["العربية لحليج الاقطان", "حليج الاقطان"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "KABO.CA",
    egxCode: "KABO",
    nameEn: "El Nasr Clothes & Textiles (KABO)",
    nameAr: "النصر للملابس والمنسوجات - كابو",
    aliases: ["كابو", "النصر للملابس", "kabo"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "GGCC.CA",
    egxCode: "GGCC",
    nameEn: "Giza General Contracting",
    nameAr: "الجيزة العامة للمقاولات",
    aliases: ["الجيزة العامة للمقاولات", "الجيزه للمقاولات"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },
  {
    symbol: "UEGC.CA",
    egxCode: "UEGC",
    nameEn: "El Saeed Contracting & Real Estate",
    nameAr: "الصعيد العامة للمقاولات",
    aliases: ["الصعيد العامة للمقاولات", "الصعيد للمقاولات"],
    exchange: "EGX",
    currency: "EGP",
    assetClass: "egx_stock",
  },

  // ── Major Global Stocks & ETFs (with Arabic names) ─────────────────
  {
    symbol: "AAPL",
    nameEn: "Apple Inc.",
    nameAr: "أبل",
    aliases: ["ابل", "آبل", "apple"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "MSFT",
    nameEn: "Microsoft Corporation",
    nameAr: "مايكروسوفت",
    aliases: ["مايكروسوفت", "ميكروسوفت", "microsoft"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "NVDA",
    nameEn: "NVIDIA Corporation",
    nameAr: "إنفيديا",
    aliases: ["انفيديا", "نيفيديا", "nvidia"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "TSLA",
    nameEn: "Tesla, Inc.",
    nameAr: "تسلا",
    aliases: ["تسلا", "تيسلا", "tesla"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "AMZN",
    nameEn: "Amazon.com, Inc.",
    nameAr: "أمازون",
    aliases: ["امازون", "amazon"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "GOOGL",
    nameEn: "Alphabet Inc. (Google)",
    nameAr: "جوجل - ألفابت",
    aliases: ["جوجل", "غوغل", "الفابت", "google", "alphabet"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "META",
    nameEn: "Meta Platforms (Facebook)",
    nameAr: "ميتا - فيسبوك",
    aliases: ["ميتا", "فيسبوك", "فيس بوك", "facebook", "meta"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "NFLX",
    nameEn: "Netflix, Inc.",
    nameAr: "نتفليكس",
    aliases: ["نتفليكس", "نتفلكس", "netflix"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
  },
  {
    symbol: "VOO",
    nameEn: "Vanguard S&P 500 ETF",
    nameAr: "صندوق S&P 500 (فانجارد)",
    aliases: ["اس اند بي 500", "sp500", "s&p 500"],
    exchange: "NYSE ARCA",
    currency: "USD",
    assetClass: "global_stock",
    quoteType: "ETF",
  },
  {
    symbol: "QQQ",
    nameEn: "Invesco QQQ Trust (Nasdaq 100)",
    nameAr: "صندوق ناسداك 100",
    aliases: ["ناسداك", "nasdaq 100"],
    exchange: "NASDAQ",
    currency: "USD",
    assetClass: "global_stock",
    quoteType: "ETF",
  },
  {
    symbol: "GLD",
    nameEn: "SPDR Gold Shares ETF",
    nameAr: "صندوق الذهب العالمي GLD",
    aliases: ["ذهب", "صندوق ذهب", "gold etf"],
    exchange: "NYSE ARCA",
    currency: "USD",
    assetClass: "gold",
    quoteType: "ETF",
  },

  // ── Major Cryptocurrencies (with Arabic names) ─────────────────────
  {
    symbol: "BTC-USD",
    nameEn: "Bitcoin",
    nameAr: "بيتكوين",
    aliases: ["بيتكوين", "بتكوين", "btc", "bitcoin"],
    exchange: "CCC",
    currency: "USD",
    assetClass: "crypto",
    quoteType: "CRYPTOCURRENCY",
  },
  {
    symbol: "ETH-USD",
    nameEn: "Ethereum",
    nameAr: "إيثيريوم",
    aliases: ["ايثيريوم", "ايثريوم", "eth", "ethereum"],
    exchange: "CCC",
    currency: "USD",
    assetClass: "crypto",
    quoteType: "CRYPTOCURRENCY",
  },
  {
    symbol: "SOL-USD",
    nameEn: "Solana",
    nameAr: "سولانا",
    aliases: ["سولانا", "sol", "solana"],
    exchange: "CCC",
    currency: "USD",
    assetClass: "crypto",
    quoteType: "CRYPTOCURRENCY",
  },
  {
    symbol: "BNB-USD",
    nameEn: "BNB",
    nameAr: "عملة باينانس BNB",
    aliases: ["باينانس", "bnb", "binance"],
    exchange: "CCC",
    currency: "USD",
    assetClass: "crypto",
    quoteType: "CRYPTOCURRENCY",
  },
  {
    symbol: "XRP-USD",
    nameEn: "XRP (Ripple)",
    nameAr: "ريبل XRP",
    aliases: ["ريبل", "xrp", "ripple"],
    exchange: "CCC",
    currency: "USD",
    assetClass: "crypto",
    quoteType: "CRYPTOCURRENCY",
  },
  {
    symbol: "DOGE-USD",
    nameEn: "Dogecoin",
    nameAr: "دوجكوين",
    aliases: ["دوجكوين", "دوج", "doge", "dogecoin"],
    exchange: "CCC",
    currency: "USD",
    assetClass: "crypto",
    quoteType: "CRYPTOCURRENCY",
  },
  {
    symbol: "ADA-USD",
    nameEn: "Cardano",
    nameAr: "كاردانو",
    aliases: ["كاردانو", "ada", "cardano"],
    exchange: "CCC",
    currency: "USD",
    assetClass: "crypto",
    quoteType: "CRYPTOCURRENCY",
  },
];

/** Normalizes Arabic & Latin text so spelling variants (أ/إ/آ, ى/ي, ة/ه, diacritics) match cleanly. */
export function normalizeSearchText(input: string): string {
  return (
    String(input || "")
      .normalize("NFKC")
      // Remove Arabic diacritics (tashkeel) and tatweel
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      // Normalize Arabic letter variants
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}.\- ]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function stripArabicAl(word: string): string {
  return word.length > 3 && word.startsWith("ال") ? word.slice(2) : word;
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) edit distance.
 * Treats adjacent character transpositions (e.g. "مصفطي" vs "مصطفي") as distance 1.
 */
function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 3) return Math.abs(m - n);

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function tokenMatchScore(qTok: string, targetWords: string[]): number {
  const qClean = stripArabicAl(qTok);
  let best = 0;

  for (const rawW of targetWords) {
    const wClean = stripArabicAl(rawW);
    if (qTok === rawW || qClean === wClean) {
      return 100;
    }
    if (rawW.startsWith(qTok) || (qClean.length >= 2 && wClean.startsWith(qClean))) {
      best = Math.max(best, 85);
      continue;
    }
    if (qClean.length >= 3 && (rawW.includes(qTok) || wClean.includes(qClean))) {
      best = Math.max(best, 72);
      continue;
    }
    // Typo-tolerant match for tokens of length >= 3 (e.g. "مصفطي" -> "مصطفي")
    if (qClean.length >= 3 && wClean.length >= 3) {
      const dist = damerauLevenshtein(qClean, wClean);
      const maxLen = Math.max(qClean.length, wClean.length);
      const allowed = maxLen <= 4 ? 1 : 2;
      if (dist <= allowed) {
        const fuzzyScore = Math.round(70 - dist * 16);
        best = Math.max(best, fuzzyScore);
      }
    }
  }
  return best;
}

function scoreAsset(queryNorm: string, asset: DirectoryAsset): number {
  if (!queryNorm) return 0;

  const symNorm = normalizeSearchText(asset.symbol);
  const symBase = symNorm.replace(/(\.ca|-usd|-usdt)$/i, "");
  const codeNorm = asset.egxCode ? normalizeSearchText(asset.egxCode) : "";

  // 1. Exact ticker / EGX code match
  if (queryNorm === symNorm || queryNorm === symBase || (codeNorm && queryNorm === codeNorm)) {
    return 1000;
  }

  // 2. Prefix ticker match (e.g. "COM" -> "COMI", "GO" -> "GOUR")
  if (
    queryNorm.length >= 2 &&
    (symBase.startsWith(queryNorm) || (codeNorm && codeNorm.startsWith(queryNorm)))
  ) {
    return 860 - Math.abs((codeNorm || symBase).length - queryNorm.length) * 5;
  }

  const searchablePhrases = [
    normalizeSearchText(asset.nameEn),
    normalizeSearchText(asset.nameAr),
    ...(asset.aliases ?? []).map(normalizeSearchText),
  ].filter(Boolean);

  // 3. Exact phrase / substring match
  for (const phrase of searchablePhrases) {
    if (phrase === queryNorm) return 940;
    if (phrase.startsWith(queryNorm)) return 800;
    if (queryNorm.length >= 2 && phrase.includes(queryNorm)) return 700;
  }

  // 4. Token-by-token fuzzy matching (handles Arabic typos like "طلعت مصفطي" -> "طلعت مصطفي")
  const queryTokens = queryNorm.split(" ").filter((t) => t.length >= 2);
  if (queryTokens.length === 0) return 0;

  const targetWords = Array.from(
    new Set(
      [symBase, codeNorm, ...searchablePhrases.flatMap((p) => p.split(" "))].filter(
        (w) => w.length >= 2,
      ),
    ),
  );

  let total = 0;
  let matchedCount = 0;
  for (const qt of queryTokens) {
    const s = tokenMatchScore(qt, targetWords);
    if (s > 0) {
      matchedCount++;
      total += s;
    }
  }

  // Require all tokens to match for 1-2 word queries; >= 65% of tokens for 3+ word queries
  const requiredMatches =
    queryTokens.length <= 2 ? queryTokens.length : Math.ceil(queryTokens.length * 0.65);

  if (matchedCount < requiredMatches) return 0;

  const avgScore = total / queryTokens.length;
  return avgScore >= 42 ? Math.round(avgScore * 6) : 0;
}

export function directoryAssetToSearchResult(asset: DirectoryAsset): MarketSearchResult {
  return {
    symbol: asset.symbol,
    egxCode: asset.egxCode,
    name: asset.nameEn,
    nameAr: asset.nameAr,
    exchange: asset.exchange,
    quoteType: asset.quoteType ?? "EQUITY",
    currency: asset.currency,
    assetClass: asset.assetClass,
  };
}

/**
 * Searches the bilingual EGX / Global / Crypto directory with Arabic normalization
 * and typo-tolerant fuzzy matching.
 */
export function searchMarketDirectory(
  rawQuery: string,
  marketFilter: "egx" | "global" | "crypto" | "all" = "all",
  limit = 12,
): MarketSearchResult[] {
  const queryNorm = normalizeSearchText(rawQuery);
  if (!queryNorm) return [];

  const scored: Array<{ asset: DirectoryAsset; score: number }> = [];

  for (const asset of MARKET_DIRECTORY) {
    if (marketFilter === "egx" && asset.assetClass !== "egx_stock") continue;
    if (marketFilter === "crypto" && asset.assetClass !== "crypto") continue;
    if (
      marketFilter === "global" &&
      asset.assetClass !== "global_stock" &&
      asset.assetClass !== "gold"
    ) {
      continue;
    }

    const score = scoreAsset(queryNorm, asset);
    if (score > 0) {
      scored.push({ asset, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => directoryAssetToSearchResult(s.asset));
}

/**
 * Resolves a known EGX short ticker (like GOUR / GOUR.CA / TAQA.CA / UBEE.CA)
 * to its actual Yahoo Finance symbol (e.g. EGS540S1C014.CA), or returns null if not aliased.
 */
export function resolveDirectorySymbolAlias(rawSymbol: string): DirectoryAsset | null {
  const upper = rawSymbol.trim().toUpperCase();
  const base = upper.replace(/\.CA$/i, "");

  for (const asset of MARKET_DIRECTORY) {
    if (asset.symbol.toUpperCase() === upper) return asset;
    if (asset.egxCode && asset.egxCode.toUpperCase() === base) return asset;
  }
  return null;
}

/** Looks up directory metadata for a Yahoo symbol so live results can display Arabic names & EGX codes. */
export function findDirectoryAssetBySymbol(symbol: string): DirectoryAsset | null {
  const upper = symbol.trim().toUpperCase();
  for (const asset of MARKET_DIRECTORY) {
    if (asset.symbol.toUpperCase() === upper) return asset;
  }
  return null;
}
