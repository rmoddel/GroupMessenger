package com.groupmessenger.queue

import android.content.Context
import android.content.Intent
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject

class SmsQueueModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    init {
        SmsQueueService.reactContext = reactContext
    }

    override fun getName() = "SmsQueueModule"

    private fun sendEvent(eventName: String, params: WritableMap) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }

    @ReactMethod
    fun startQueue(groupId: String, groupName: String, message: String,
                   contacts: ReadableArray, batchSize: Int, messageDelay: Int,
                   batchPause: Int, promise: Promise) {
        try {
            val contactsJson = JSONArray()
            for (i in 0 until contacts.size()) {
                val contact = contacts.getMap(i)
                contactsJson.put(JSONObject().apply {
                    put("id", contact?.getString("id") ?: "")
                    put("phoneNumber", contact?.getString("phoneNumber") ?: "")
                    put("name", contact?.getString("name") ?: "")
                })
            }

            val intent = Intent(reactContext, SmsQueueService::class.java).apply {
                putExtra("groupId", groupId)
                putExtra("groupName", groupName)
                putExtra("message", message)
                putExtra("contacts", contactsJson.toString())
                putExtra("batchSize", batchSize)
                putExtra("messageDelay", messageDelay)
                putExtra("batchPause", batchPause)
            }

            reactContext.startService(intent)
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("START_QUEUE_ERROR", e.message)
        }
    }

    @ReactMethod
    fun cancelQueue(promise: Promise) {
        try {
            val intent = Intent(SmsQueueService.ACTION_CANCEL)
            reactContext.sendBroadcast(intent)
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("CANCEL_ERROR", e.message)
        }
    }

    @ReactMethod
    fun getQueueState(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(SmsQueueService.PREFS_NAME, Context.MODE_PRIVATE)
            val stateJson = prefs.getString(SmsQueueService.KEY_QUEUE_STATE, null)

            if (stateJson == null) {
                promise.resolve(null)
                return
            }

            val state = JSONObject(stateJson)
            val result = Arguments.createMap().apply {
                putBoolean("isActive", SmsQueueService.isRunning)
                putString("groupId", state.getString("groupId"))
                putString("groupName", state.getString("groupName"))
                putString("message", state.getString("message"))
                putInt("currentIndex", state.getInt("currentIndex"))
                putInt("successCount", state.getInt("successCount"))
                putInt("failedCount", state.getInt("failedCount"))
                putBoolean("isInterrupted", state.optBoolean("isInterrupted", false))

                val items = state.getJSONArray("items")
                val itemsArray = Arguments.createArray()
                for (i in 0 until items.length()) {
                    val item = items.getJSONObject(i)
                    itemsArray.pushMap(Arguments.createMap().apply {
                        putString("id", item.getString("id"))
                        putString("phoneNumber", item.getString("phoneNumber"))
                        putString("name", item.getString("name"))
                        putString("status", item.getString("status"))
                        if (item.has("error")) {
                            putString("error", item.getString("error"))
                        }
                    })
                }
                putArray("items", itemsArray)
            }

            promise.resolve(result)
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun resumeQueue(promise: Promise) {
        try {
            val intent = Intent(reactContext, SmsQueueService::class.java).apply {
                action = "RESUME"
            }
            reactContext.startService(intent)
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("RESUME_ERROR", e.message)
        }
    }

    @ReactMethod
    fun dismissInterrupted(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(SmsQueueService.PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().remove(SmsQueueService.KEY_QUEUE_STATE).apply()
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("DISMISS_ERROR", e.message)
        }
    }

    @ReactMethod
    fun isQueueActive(promise: Promise) {
        promise.resolve(SmsQueueService.isRunning)
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}
}
