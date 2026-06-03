package com.groupmessenger.sms;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telephony.SmsManager;
import androidx.core.content.ContextCompat;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import java.util.ArrayList;
import java.util.concurrent.atomic.AtomicInteger;

public class SmsModule extends ReactContextBaseJavaModule {
    private final ReactApplicationContext reactContext;
    private static final String SMS_SENT = "SMS_SENT";
    private static final String SMS_DELIVERED = "SMS_DELIVERED";
    private final AtomicInteger requestCode = new AtomicInteger(0);

    public SmsModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
    }

    @Override
    public String getName() {
        return "SmsModule";
    }

    @ReactMethod
    public void sendSms(String phoneNumber, String message, Promise promise) {
        try {
            if (ContextCompat.checkSelfPermission(reactContext, Manifest.permission.SEND_SMS)
                    != PackageManager.PERMISSION_GRANTED) {
                promise.reject("PERMISSION_DENIED", "SMS permission not granted");
                return;
            }

            int code = requestCode.incrementAndGet();
            String sentAction = SMS_SENT + code;
            String deliveredAction = SMS_DELIVERED + code;

            // Create pending intents for sent and delivered callbacks
            Intent sentIntent = new Intent(sentAction);
            Intent deliveredIntent = new Intent(deliveredAction);

            int flags = PendingIntent.FLAG_ONE_SHOT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }

            PendingIntent sentPI = PendingIntent.getBroadcast(reactContext, code, sentIntent, flags);
            PendingIntent deliveredPI = PendingIntent.getBroadcast(reactContext, code, deliveredIntent, flags);

            // Register receiver for sent status
            BroadcastReceiver sentReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    try {
                        reactContext.unregisterReceiver(this);
                    } catch (Exception ignored) {}

                    int resultCode = getResultCode();
                    if (resultCode == Activity.RESULT_OK) {
                        promise.resolve("sent");
                    } else {
                        String error;
                        switch (resultCode) {
                            case SmsManager.RESULT_ERROR_GENERIC_FAILURE:
                                error = "Generic failure";
                                break;
                            case SmsManager.RESULT_ERROR_NO_SERVICE:
                                error = "No service";
                                break;
                            case SmsManager.RESULT_ERROR_NULL_PDU:
                                error = "Null PDU";
                                break;
                            case SmsManager.RESULT_ERROR_RADIO_OFF:
                                error = "Radio off";
                                break;
                            default:
                                error = "Unknown error: " + resultCode;
                        }
                        promise.reject("SMS_SEND_FAILED", error);
                    }
                }
            };

            IntentFilter sentFilter = new IntentFilter(sentAction);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                reactContext.registerReceiver(sentReceiver, sentFilter, Context.RECEIVER_NOT_EXPORTED);
            } else {
                reactContext.registerReceiver(sentReceiver, sentFilter);
            }

            // Get SMS manager and send
            SmsManager smsManager;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                smsManager = reactContext.getSystemService(SmsManager.class);
            } else {
                smsManager = SmsManager.getDefault();
            }

            // Handle long messages by splitting them
            ArrayList<String> parts = smsManager.divideMessage(message);
            if (parts.size() > 1) {
                ArrayList<PendingIntent> sentIntents = new ArrayList<>();
                ArrayList<PendingIntent> deliveredIntents = new ArrayList<>();
                for (int i = 0; i < parts.size(); i++) {
                    sentIntents.add(i == parts.size() - 1 ? sentPI : null);
                    deliveredIntents.add(null);
                }
                smsManager.sendMultipartTextMessage(phoneNumber, null, parts, sentIntents, deliveredIntents);
            } else {
                smsManager.sendTextMessage(phoneNumber, null, message, sentPI, deliveredPI);
            }

        } catch (Exception e) {
            promise.reject("SMS_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void checkSmsPermission(Promise promise) {
        boolean hasPermission = ContextCompat.checkSelfPermission(reactContext, Manifest.permission.SEND_SMS)
                == PackageManager.PERMISSION_GRANTED;
        promise.resolve(hasPermission);
    }

    // Open default SMS app with pre-filled message (alternative method)
    @ReactMethod
    public void openSmsApp(String phoneNumber, String message, Promise promise) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setData(android.net.Uri.parse("sms:" + phoneNumber));
            intent.putExtra("sms_body", message);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            reactContext.startActivity(intent);
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("SMS_APP_ERROR", e.getMessage());
        }
    }
}
