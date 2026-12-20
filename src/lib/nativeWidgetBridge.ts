import { Capacitor, registerPlugin } from "@capacitor/core";

interface WidgetBridgePlugin {
  updateSummary(options: {
    netWorth: string;
    safeToSpend: string;
    updatedAt: string;
    privacyMode: boolean;
  }): Promise<void>;
}

const WidgetBridge = registerPlugin<WidgetBridgePlugin>("WidgetBridge");

export async function syncNativeWidget(params: {
  netWorthFormatted: string;
  safeToSpendFormatted: string;
  privacyMode: boolean;
}): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const now = new Date();
    const updatedAt = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    await WidgetBridge.updateSummary({
      netWorth: params.netWorthFormatted,
      safeToSpend: params.safeToSpendFormatted,
      updatedAt,
      privacyMode: params.privacyMode,
    });
  } catch {
    // Ignore on platforms where the native widget plugin is unavailable
  }
}
