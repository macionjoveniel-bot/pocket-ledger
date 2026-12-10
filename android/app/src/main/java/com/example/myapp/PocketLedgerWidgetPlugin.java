package com.example.myapp;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "PocketLedgerWidget")
public class PocketLedgerWidgetPlugin extends Plugin {

    public static final String ACTION_QUICK_ADD = "com.example.myapp.ACTION_QUICK_ADD";

    static final String PREFS_NAME = "PocketLedgerWidget";
    static final String KEY_MONTH_LABEL = "monthLabel";
    static final String KEY_TOTAL_CENTS = "totalCents";
    static final String KEY_BUDGET_CENTS = "budgetCents";
    static final String KEY_CURRENCY_CODE = "currencyCode";
    static final String KEY_COUNT = "count";
    static final String KEY_UPDATED_AT = "updatedAt";
    static final String KEY_SAFE_TO_SPEND_CENTS = "safeToSpendCents";

    @PluginMethod
    public void updateWidget(PluginCall call) {
        String monthLabel = call.getString("monthLabel", "This month");
        long totalCents = getLong(call, "totalCents", 0);
        long budgetCents = getLong(call, "budgetCents", -1);
        String currencyCode = call.getString("currencyCode", "AED");
        int count = call.getInt("count", 0);
        long safeToSpendCents = getLong(call, "safeToSpendCents", 0);

        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putString(KEY_MONTH_LABEL, monthLabel)
                .putLong(KEY_TOTAL_CENTS, totalCents)
                .putLong(KEY_BUDGET_CENTS, budgetCents)
                .putString(KEY_CURRENCY_CODE, currencyCode)
                .putInt(KEY_COUNT, count)
                .putLong(KEY_UPDATED_AT, System.currentTimeMillis())
                .putLong(KEY_SAFE_TO_SPEND_CENTS, safeToSpendCents)
                .apply();

        PocketLedgerWidgetProvider.updateAll(context);
        call.resolve();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (ACTION_QUICK_ADD.equals(intent.getAction())) {
            int amountCents = intent.getIntExtra(PocketLedgerWidgetProvider.EXTRA_QUICK_ADD_AMOUNT_CENTS, 0);
            JSObject data = new JSObject();
            data.put("amountCents", amountCents);
            notifyListeners("quickAdd", data);
        }
    }

    private long getLong(PluginCall call, String key, long defaultValue) {
        // JS numbers arrive as Integer/Double depending on value
        Object value = call.getData().opt(key);
        if (value instanceof Number) {
            return ((Number) value).longValue();
        }
        return defaultValue;
    }
}
