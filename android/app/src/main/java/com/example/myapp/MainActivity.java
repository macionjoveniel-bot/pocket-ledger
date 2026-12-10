package com.example.myapp;

import android.graphics.Color;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.BridgeActivity;
import java.util.concurrent.TimeUnit;

public class MainActivity extends BridgeActivity {

    private static final String WIDGET_REFRESH_WORK_NAME = "PocketLedgerWidgetRefresh";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PocketLedgerExportPlugin.class);
        registerPlugin(PocketLedgerWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(
            this,
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
        );
        scheduleWidgetRefresh();
    }

    private void scheduleWidgetRefresh() {
        // Keep the widget fresh even when the app is not in the foreground.
        // The worker re-renders the widget from the last cached widget data.
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
                WIDGET_REFRESH_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                new PeriodicWorkRequest.Builder(PocketLedgerWidgetWorker.class, 12, TimeUnit.HOURS).build()
        );
    }
}
