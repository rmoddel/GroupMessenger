package com.groupmessenger.queue

import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule

class SmsQueueModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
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
        // Delegates to SmsQueueService - implemented in Task 5
        promise.resolve(null)
    }

    @ReactMethod
    fun cancelQueue(promise: Promise) {
        // Test for Review Focus item 3: cancel must work during batch pause
        promise.resolve(null)
    }

    @ReactMethod
    fun getQueueState(promise: Promise) {
        promise.resolve(null)
    }

    @ReactMethod
    fun resumeQueue(promise: Promise) {
        promise.resolve(null)
    }

    @ReactMethod
    fun dismissInterrupted(promise: Promise) {
        promise.resolve(null)
    }

    @ReactMethod
    fun isQueueActive(promise: Promise) {
        promise.resolve(false)
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}
}
