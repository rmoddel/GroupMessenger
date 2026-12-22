package com.groupmessenger.queue

import android.app.*
import android.content.*
import android.os.*
import android.telephony.SmsManager
import androidx.core.app.NotificationCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.groupmessenger.R
import org.json.JSONArray
import org.json.JSONObject

class SmsQueueService : Service() {
    companion object {
        const val CHANNEL_ID = "sms_queue_channel"
        const val NOTIFICATION_ID = 1001
        const val PREFS_NAME = "sms_queue_prefs"
        const val KEY_QUEUE_STATE = "queue_state"
        const val ACTION_CANCEL = "com.groupmessenger.CANCEL_QUEUE"

        @Volatile
        var isRunning = false
            private set

        var reactContext: com.facebook.react.bridge.ReactApplicationContext? = null
    }

    private val handler = Handler(Looper.getMainLooper())
    @Volatile
    private var isCancelled = false

    private var groupId = ""
    private var groupName = ""
    private var message = ""
    private var contacts = mutableListOf<QueueContact>()
    private var batchSize = 5
    private var messageDelay = 2000
    private var batchPause = 3000
    private var currentIndex = 0
    private var successCount = 0
    private var failedCount = 0

    data class QueueContact(
        val id: String,
        val phoneNumber: String,
        val name: String,
        var status: String = "pending",
        var error: String? = null
    )

    private val cancelReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == ACTION_CANCEL) {
                isCancelled = true
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        registerReceiver(cancelReceiver, IntentFilter(ACTION_CANCEL), Context.RECEIVER_NOT_EXPORTED)
    }

    override fun onDestroy() {
        super.onDestroy()
        try {
            unregisterReceiver(cancelReceiver)
        } catch (e: Exception) {}
        isRunning = false
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        isRunning = true
        isCancelled = false

        val action = intent?.action
        if (action == "RESUME") {
            loadStateAndResume()
        } else {
            groupId = intent?.getStringExtra("groupId") ?: ""
            groupName = intent?.getStringExtra("groupName") ?: ""
            message = intent?.getStringExtra("message") ?: ""
            batchSize = intent?.getIntExtra("batchSize", 5) ?: 5
            messageDelay = intent?.getIntExtra("messageDelay", 2000) ?: 2000
            batchPause = intent?.getIntExtra("batchPause", 3000) ?: 3000

            contacts.clear()
            val contactsJson = intent?.getStringExtra("contacts") ?: "[]"
            val arr = JSONArray(contactsJson)
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                contacts.add(QueueContact(
                    id = obj.getString("id"),
                    phoneNumber = obj.getString("phoneNumber"),
                    name = obj.getString("name")
                ))
            }

            currentIndex = 0
            successCount = 0
            failedCount = 0
        }

        startForeground(NOTIFICATION_ID, createNotification())

        Thread {
            processQueue()
        }.start()

        return START_STICKY
    }

    private fun loadStateAndResume() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val stateJson = prefs.getString(KEY_QUEUE_STATE, null) ?: return

        try {
            val state = JSONObject(stateJson)
            groupId = state.getString("groupId")
            groupName = state.getString("groupName")
            message = state.getString("message")
            batchSize = state.getInt("batchSize")
            messageDelay = state.getInt("messageDelay")
            batchPause = state.getInt("batchPause")
            currentIndex = state.getInt("currentIndex")
            successCount = state.getInt("successCount")
            failedCount = state.getInt("failedCount")

            contacts.clear()
            val items = state.getJSONArray("items")
            for (i in 0 until items.length()) {
                val obj = items.getJSONObject(i)
                contacts.add(QueueContact(
                    id = obj.getString("id"),
                    phoneNumber = obj.getString("phoneNumber"),
                    name = obj.getString("name"),
                    status = obj.getString("status"),
                    error = obj.optString("error", null)
                ))
            }
        } catch (e: Exception) {
            stopSelf()
        }
    }

    private fun processQueue() {
        var batchCount = 0

        while (currentIndex < contacts.size) {
            // Check cancel flag immediately (Review Focus item 3)
            if (isCancelled) {
                handleCancellation()
                return
            }

            val contact = contacts[currentIndex]
            contact.status = "sending"
            persistState()
            sendProgressEvent()
            updateNotification()

            val success = sendSms(contact.phoneNumber, message)
            if (success) {
                contact.status = "sent"
                successCount++
            } else {
                contact.status = "failed"
                contact.error = "Failed to send"
                failedCount++
            }

            currentIndex++
            batchCount++
            persistState()
            sendProgressEvent()
            updateNotification()

            // Check cancel before any delay
            if (isCancelled) {
                handleCancellation()
                return
            }

            // If not done and within batch, wait messageDelay
            if (currentIndex < contacts.size) {
                if (batchCount >= batchSize) {
                    // Batch complete, wait batchPause
                    batchCount = 0
                    if (!waitWithCancelCheck(batchPause)) return
                } else {
                    // Within batch, wait messageDelay
                    if (!waitWithCancelCheck(messageDelay)) return
                }
            }
        }

        // Complete
        handleCompletion()
    }

    private fun waitWithCancelCheck(delayMs: Int): Boolean {
        val interval = 100 // Check every 100ms
        var elapsed = 0
        while (elapsed < delayMs) {
            if (isCancelled) {
                handleCancellation()
                return false
            }
            Thread.sleep(interval.toLong())
            elapsed += interval
        }
        return true
    }

    private fun sendSms(phoneNumber: String, text: String): Boolean {
        return try {
            val smsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                getSystemService(SmsManager::class.java)
            } else {
                @Suppress("DEPRECATION")
                SmsManager.getDefault()
            }

            val parts = smsManager.divideMessage(text)
            if (parts.size > 1) {
                smsManager.sendMultipartTextMessage(phoneNumber, null, parts, null, null)
            } else {
                smsManager.sendTextMessage(phoneNumber, null, text, null, null)
            }
            true
        } catch (e: Exception) {
            false
        }
    }

    private fun handleCancellation() {
        // Mark remaining as pending
        for (i in currentIndex until contacts.size) {
            if (contacts[i].status == "pending") {
                // Keep as pending
            }
        }

        persistState(isInterrupted = true)
        sendCompletionEvent(cancelled = true)
        clearState()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        isRunning = false
    }

    private fun handleCompletion() {
        sendCompletionEvent(cancelled = false)
        clearState()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        isRunning = false
    }

    private fun persistState(isInterrupted: Boolean = false) {
        val state = JSONObject().apply {
            put("isActive", !isInterrupted)
            put("groupId", groupId)
            put("groupName", groupName)
            put("message", message)
            put("batchSize", batchSize)
            put("messageDelay", messageDelay)
            put("batchPause", batchPause)
            put("currentIndex", currentIndex)
            put("successCount", successCount)
            put("failedCount", failedCount)
            put("isInterrupted", isInterrupted)
            put("items", JSONArray().apply {
                contacts.forEach { c ->
                    put(JSONObject().apply {
                        put("id", c.id)
                        put("phoneNumber", c.phoneNumber)
                        put("name", c.name)
                        put("status", c.status)
                        c.error?.let { put("error", it) }
                    })
                }
            })
        }

        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_QUEUE_STATE, state.toString())
            .apply()
    }

    private fun clearState() {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_QUEUE_STATE)
            .apply()
    }

    private fun sendProgressEvent() {
        val params = Arguments.createMap().apply {
            putBoolean("isActive", true)
            putString("groupId", groupId)
            putString("groupName", groupName)
            putString("message", message)
            putInt("currentIndex", currentIndex)
            putInt("successCount", successCount)
            putInt("failedCount", failedCount)
            putBoolean("isInterrupted", false)
            putArray("items", contactsToWritableArray())
        }
        sendEvent("QueueProgress", params)
    }

    private fun sendCompletionEvent(cancelled: Boolean) {
        val params = Arguments.createMap().apply {
            putBoolean("isActive", false)
            putString("groupId", groupId)
            putString("groupName", groupName)
            putString("message", message)
            putInt("currentIndex", currentIndex)
            putInt("successCount", successCount)
            putInt("failedCount", failedCount)
            putBoolean("isInterrupted", cancelled)
            putBoolean("completed", !cancelled)
            putArray("items", contactsToWritableArray())
        }
        sendEvent("QueueComplete", params)
    }

    private fun contactsToWritableArray(): WritableArray {
        return Arguments.createArray().apply {
            contacts.forEach { c ->
                pushMap(Arguments.createMap().apply {
                    putString("id", c.id)
                    putString("phoneNumber", c.phoneNumber)
                    putString("name", c.name)
                    putString("status", c.status)
                    c.error?.let { putString("error", it) }
                })
            }
        }
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        reactContext?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            ?.emit(eventName, params)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Message Queue",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shows progress when sending messages"
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun createNotification(): Notification {
        val cancelIntent = Intent(ACTION_CANCEL)
        val cancelPendingIntent = PendingIntent.getBroadcast(
            this, 0, cancelIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val progress = "${currentIndex + 1}/${contacts.size}"

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Sending to $groupName")
            .setContentText("$progress messages sent")
            .setSmallIcon(android.R.drawable.ic_menu_send)
            .setOngoing(true)
            .setProgress(contacts.size, currentIndex, false)
            .addAction(android.R.drawable.ic_delete, "Cancel", cancelPendingIntent)
            .build()
    }

    private fun updateNotification() {
        val manager = getSystemService(NotificationManager::class.java)
        manager.notify(NOTIFICATION_ID, createNotification())
    }
}
