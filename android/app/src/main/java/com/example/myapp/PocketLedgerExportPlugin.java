package com.example.myapp;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "PocketLedgerExport")
public class PocketLedgerExportPlugin extends Plugin {

    @PluginMethod
    public void shareFile(PluginCall call) {
        String rawFilename = call.getString("filename");
        String content = call.getString("content");
        String mimeType = call.getString("mimeType", "text/plain");
        String title = call.getString("title", "Export file");

        if (rawFilename == null || rawFilename.trim().isEmpty() || content == null) {
            call.reject("Missing filename or content");
            return;
        }

        String safeFilename = new File(rawFilename).getName();
        try {
            File outFile = new File(getContext().getCacheDir(), safeFilename);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(content.getBytes(StandardCharsets.UTF_8));
            }

            Uri contentUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                outFile
            );

            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType(mimeType);
            sendIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
            sendIntent.putExtra(Intent.EXTRA_SUBJECT, safeFilename);
            sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(sendIntent, title);
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Failed to share exported file", ex);
        }
    }
}
