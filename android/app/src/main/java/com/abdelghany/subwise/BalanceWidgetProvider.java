package com.abdelghany.subwise;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Android home-screen widget displaying Walleteer net worth and daily
 * safe-to-spend allowance. Respects privacyMode by masking amounts.
 */
public class BalanceWidgetProvider extends AppWidgetProvider {

    static void updateAppWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(
            WidgetBridgePlugin.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        boolean privacyMode = prefs.getBoolean(WidgetBridgePlugin.KEY_PRIVACY_MODE, false);
        String netWorth = privacyMode
            ? "EGP ••••"
            : prefs.getString(WidgetBridgePlugin.KEY_NET_WORTH, "EGP 0");
        String safeToSpend = privacyMode
            ? "•••• / day"
            : prefs.getString(WidgetBridgePlugin.KEY_SAFE_TO_SPEND, "EGP 0 / day");
        String updatedAt = prefs.getString(WidgetBridgePlugin.KEY_UPDATED_AT, "");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.walleteer_balance_widget);
        views.setTextViewText(R.id.widget_net_worth_value, netWorth);
        views.setTextViewText(R.id.widget_safe_value, safeToSpend);
        views.setTextViewText(
            R.id.widget_updated_label,
            updatedAt.isEmpty() ? "Tap to open Walleteer" : "Updated " + updatedAt
        );

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        manager.updateAppWidget(appWidgetId, views);
    }

    public static void refreshAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, BalanceWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        for (int id : ids) {
            updateAppWidget(context, manager, id);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }
}
