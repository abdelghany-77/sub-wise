package com.abdelghany.subwise;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridges Walleteer web summary metrics into SharedPreferences for the
 * Android home-screen BalanceWidgetProvider. Respects privacyMode by storing
 * a flag that masks financial numbers when privacy mode is enabled.
 */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    static final String PREFS_NAME = "walleteer_widget";
    static final String KEY_NET_WORTH = "net_worth";
    static final String KEY_SAFE_TO_SPEND = "safe_to_spend";
    static final String KEY_UPDATED_AT = "updated_at";
    static final String KEY_PRIVACY_MODE = "privacy_mode";

    @PluginMethod
    public void updateSummary(PluginCall call) {
        String netWorth = call.getString("netWorth", "EGP 0");
        String safeToSpend = call.getString("safeToSpend", "EGP 0 / day");
        String updatedAt = call.getString("updatedAt", "");
        boolean privacyMode = Boolean.TRUE.equals(call.getBoolean("privacyMode", false));

        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_NET_WORTH, netWorth)
            .putString(KEY_SAFE_TO_SPEND, safeToSpend)
            .putString(KEY_UPDATED_AT, updatedAt)
            .putBoolean(KEY_PRIVACY_MODE, privacyMode)
            .apply();

        BalanceWidgetProvider.refreshAllWidgets(ctx);
        call.resolve();
    }
}
