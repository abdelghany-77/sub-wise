export interface EgxMarketStatus {
  isOpen: boolean;
  label: string;
  labelAr: string;
  detail: string;
  detailAr: string;
  cairoTimeStr: string;
}

/**
 * Determines whether the Egyptian Exchange (EGX) regular trading session is open.
 * Regular EGX trading hours: Sunday – Thursday, 10:00 AM – 2:30 PM Cairo time (Africa/Cairo).
 */
export function getEgxMarketStatus(now: Date = new Date()): EgxMarketStatus {
  let weekday = "";
  let hour = 0;
  let minute = 0;

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);

    for (const p of parts) {
      if (p.type === "weekday") weekday = p.value;
      if (p.type === "hour") hour = Number(p.value) % 24;
      if (p.type === "minute") minute = Number(p.value);
    }
  } catch {
    // Fallback to UTC+2 if Intl timezone is unavailable
    const cairo = new Date(now.getTime() + 2 * 3600 * 1000);
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    weekday = days[cairo.getUTCDay()];
    hour = cairo.getUTCHours();
    minute = cairo.getUTCMinutes();
  }

  const totalMinutes = hour * 60 + minute;
  const isTradingDay = ["Sun", "Mon", "Tue", "Wed", "Thu"].includes(weekday);
  const openMinutes = 10 * 60; // 10:00
  const closeMinutes = 14 * 60 + 30; // 14:30
  const isOpen = isTradingDay && totalMinutes >= openMinutes && totalMinutes < closeMinutes;

  const h12 = hour % 12 || 12;
  const ampm = hour >= 12 ? "PM" : "AM";
  const cairoTimeStr = `${h12}:${String(minute).padStart(2, "0")} ${ampm} CLT`;

  if (isOpen) {
    const minsLeft = closeMinutes - totalMinutes;
    const hrs = Math.floor(minsLeft / 60);
    const mins = minsLeft % 60;
    const leftText = hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
    const leftTextAr = hrs > 0 ? `متبقي ${hrs} س ${mins} د` : `متبقي ${mins} دقيقة`;
    return {
      isOpen: true,
      label: "EGX Open",
      labelAr: "البورصة مفتوحة",
      detail: `Closes 2:30 PM · ${leftText}`,
      detailAr: `تغلق 2:30 م · ${leftTextAr}`,
      cairoTimeStr,
    };
  }

  let nextText = "Opens 10:00 AM CLT";
  let nextTextAr = "تفتح 10:00 ص بتوقيت القاهرة";
  if (
    weekday === "Fri" ||
    weekday === "Sat" ||
    (weekday === "Thu" && totalMinutes >= closeMinutes)
  ) {
    nextText = "Opens Sun 10:00 AM CLT";
    nextTextAr = "تفتح الأحد 10:00 ص";
  } else if (isTradingDay && totalMinutes >= closeMinutes) {
    nextText = "Opens tomorrow 10:00 AM CLT";
    nextTextAr = "تفتح غداً 10:00 ص";
  } else if (isTradingDay && totalMinutes < openMinutes) {
    nextText = "Opens today 10:00 AM CLT";
    nextTextAr = "تفتح اليوم 10:00 ص";
  }

  return {
    isOpen: false,
    label: "EGX Closed",
    labelAr: "البورصة مغلقة",
    detail: nextText,
    detailAr: nextTextAr,
    cairoTimeStr,
  };
}
