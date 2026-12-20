package com.abdelghany.subwise;

import android.Manifest;
import android.content.ContentResolver;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Telephony;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Optional native SMS inbox bridge for sideloaded APK builds.
 *
 * Google Play Policy Note:
 * `android.permission.READ_SMS` is intentionally NOT declared in the default
 * AndroidManifest.xml so Play Store builds remain compliant. Users should use
 * the paste/clipboard SMS import flow in SmsImportSheet by default.
 */
@CapacitorPlugin(name = "SmsReader")
public class SmsReaderPlugin extends Plugin {

    @PluginMethod
    public void readRecentMessages(PluginCall call) {
        int granted = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_SMS);
        if (granted != PackageManager.PERMISSION_GRANTED) {
            call.reject("READ_SMS permission not granted; use paste/clipboard import.");
            return;
        }

        int requestedLimit = call.getInt("limit", 30);
        int limit = Math.max(1, Math.min(requestedLimit, 50));

        JSArray messages = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        Uri uri = Telephony.Sms.Inbox.CONTENT_URI;
        String[] projection = new String[] {
            Telephony.Sms.ADDRESS,
            Telephony.Sms.BODY,
            Telephony.Sms.DATE
        };

        try (Cursor cursor = resolver.query(
            uri,
            projection,
            null,
            null,
            Telephony.Sms.DATE + " DESC"
        )) {
            if (cursor != null) {
                int count = 0;
                int addrIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.ADDRESS);
                int bodyIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.BODY);
                int dateIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.DATE);
                while (cursor.moveToNext() && count < limit) {
                    JSObject item = new JSObject();
                    item.put("address", cursor.getString(addrIdx));
                    item.put("body", cursor.getString(bodyIdx));
                    item.put("dateMs", cursor.getLong(dateIdx));
                    messages.put(item);
                    count++;
                }
            }
            JSObject ret = new JSObject();
            ret.put("messages", messages);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to read SMS inbox: " + e.getMessage());
        }
    }
}
