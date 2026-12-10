package com.example.myapp;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import java.text.NumberFormat;
import java.util.Locale;

public class PocketLedgerWidgetProvider extends AppWidgetProvider {

    public static final String ACTION_REFRESH = "com.example.myapp.ACTION_REFRESH_WIDGET";

    static final String EXTRA_QUICK_ADD_AMOUNT_CENTS = "com.example.myapp.extra.QUICK_ADD_AMOUNT_CENTS";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_REFRESH.equals(intent.getAction()) || AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(intent.getAction())) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(context, PocketLedgerWidgetProvider.class));
            onUpdate(context, mgr, ids);
        }
    }

    static void updateAll(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(context, PocketLedgerWidgetProvider.class));
        if (ids != null && ids.length > 0) {
            Intent intent = new Intent(context, PocketLedgerWidgetProvider.class);
            intent.setAction(ACTION_REFRESH);
            context.sendBroadcast(intent);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.pocket_ledger_widget);

        SharedPreferences prefs = context.getSharedPreferences(PocketLedgerWidgetPlugin.PREFS_NAME, Context.MODE_PRIVATE);
        boolean hasData = prefs.contains(PocketLedgerWidgetPlugin.KEY_UPDATED_AT);

        String monthLabel = prefs.getString(PocketLedgerWidgetPlugin.KEY_MONTH_LABEL, "This month");
        long totalCents = prefs.getLong(PocketLedgerWidgetPlugin.KEY_TOTAL_CENTS, 0);
        long budgetCents = prefs.getLong(PocketLedgerWidgetPlugin.KEY_BUDGET_CENTS, -1);
        String currencyCode = prefs.getString(PocketLedgerWidgetPlugin.KEY_CURRENCY_CODE, "AED");
        int count = prefs.getInt(PocketLedgerWidgetPlugin.KEY_COUNT, 0);
        long safeToSpendCents = prefs.getLong(PocketLedgerWidgetPlugin.KEY_SAFE_TO_SPEND_CENTS, 0);

        String totalFormatted = formatCurrency(totalCents, currencyCode);
        String entriesLine = count == 1 ? "1 entry this month" : count + " entries this month";
        String budgetLine;
        boolean overBudget = budgetCents > 0 && totalCents > budgetCents;
        if (!hasData) {
            totalFormatted = "—";
            budgetLine = "Open app to sync data";
            entriesLine = "";
            safeToSpendCents = 0;
        } else if (budgetCents > 0) {
            long remaining = budgetCents - totalCents;
            if (remaining >= 0) {
                budgetLine = formatCurrency(remaining, currencyCode) + " left of " + formatCurrency(budgetCents, currencyCode);
            } else {
                budgetLine = "Over budget by " + formatCurrency(Math.abs(remaining), currencyCode);
            }
        } else {
            budgetLine = "No budget set";
        }

        String safeToSpendLine;
        if (!hasData) {
            safeToSpendLine = "—";
        } else if (budgetCents <= 0) {
            safeToSpendLine = "No budget set";
        } else if (overBudget) {
            safeToSpendLine = "Over budget";
        } else {
            safeToSpendLine = formatCurrency(safeToSpendCents, currencyCode) + " safe to spend today";
        }

        views.setTextViewText(R.id.widget_month, monthLabel);
        views.setTextViewText(R.id.widget_total, totalFormatted);
        views.setTextViewText(R.id.widget_budget, budgetLine);
        views.setTextViewText(R.id.widget_safe_to_spend, safeToSpendLine);
        views.setTextViewText(R.id.widget_entries, entriesLine);

        // Quick-add: hands off to the running WebView layer via the PocketLedgerWidget plugin.
        Intent quickAddIntent = new Intent(context, MainActivity.class);
        quickAddIntent.setAction(PocketLedgerWidgetPlugin.ACTION_QUICK_ADD);
        quickAddIntent.putExtra(EXTRA_QUICK_ADD_AMOUNT_CENTS, safeToSpendCents);
        quickAddIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent quickAddPendingIntent = PendingIntent.getActivity(
                context,
                1,
                quickAddIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_quick_add, quickAddPendingIntent);

        // Open the app itself.
        Intent launchIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launchIntent == null) {
            launchIntent = new Intent(context, MainActivity.class);
        }
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
                context,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static String formatCurrency(long cents, String currencyCode) {
        double amount = cents / 100.0;
        String symbol = symbolFor(currencyCode);
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.US);
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        boolean prefixSpace = "AED".equals(currencyCode) || "SAR".equals(currencyCode) || "MYR".equals(currencyCode);
        return prefixSpace ? (symbol + " " + nf.format(amount)) : (symbol + nf.format(amount));
    }

    private static String symbolFor(String code) {
        if (code == null) return "AED";
        switch (code) {
            case "PHP": return "₱";
            case "USD": return "$";
            case "EUR": return "€";
            case "GBP": return "£";
            case "SGD": return "S$";
            case "AUD": return "A$";
            case "CAD": return "C$";
            case "INR": return "₹";
            case "SAR": return "SAR";
            case "MYR": return "RM";
            case "HKD": return "HK$";
            case "AED":
            default: return "AED";
        }
    }
}
