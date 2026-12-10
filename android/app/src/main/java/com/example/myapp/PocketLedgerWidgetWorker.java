package com.example.myapp;

import android.content.Context;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/**
 * Periodically refreshes the home screen widget with the last known ledger data
 * so widgets added to the home screen stay fresh without the app being opened.
 */
public class PocketLedgerWidgetWorker extends Worker {

    public PocketLedgerWidgetWorker(Context context, WorkerParameters params) {
        super(context, params);
    }

    @Override
    public Result doWork() {
        PocketLedgerWidgetProvider.updateAll(getApplicationContext());
        return Result.success();
    }
}
