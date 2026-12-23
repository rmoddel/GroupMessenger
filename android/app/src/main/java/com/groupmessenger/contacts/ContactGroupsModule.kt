package com.groupmessenger.contacts

import android.provider.ContactsContract
import com.facebook.react.bridge.*

class ContactGroupsModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ContactGroups"

    @ReactMethod
    fun getContactGroups(promise: Promise) {
        try {
            val contactGroups = mutableMapOf<String, MutableList<String>>()
            val groupNames = mutableMapOf<String, String>()

            // First, get all group names
            val groupsCursor = reactApplicationContext.contentResolver.query(
                ContactsContract.Groups.CONTENT_URI,
                arrayOf(
                    ContactsContract.Groups._ID,
                    ContactsContract.Groups.TITLE
                ),
                "${ContactsContract.Groups.DELETED} = 0",
                null,
                null
            )

            groupsCursor?.use { cursor ->
                val idIndex = cursor.getColumnIndex(ContactsContract.Groups._ID)
                val titleIndex = cursor.getColumnIndex(ContactsContract.Groups.TITLE)

                while (cursor.moveToNext()) {
                    val groupId = cursor.getString(idIndex)
                    val title = cursor.getString(titleIndex)
                    if (!title.isNullOrBlank() &&
                        title != "My Contacts" &&
                        title != "Starred in Android" &&
                        !title.startsWith("System Group:")) {
                        groupNames[groupId] = title
                    }
                }
            }

            // Now get contact-to-group memberships
            val membershipCursor = reactApplicationContext.contentResolver.query(
                ContactsContract.Data.CONTENT_URI,
                arrayOf(
                    ContactsContract.Data.CONTACT_ID,
                    ContactsContract.CommonDataKinds.GroupMembership.GROUP_ROW_ID
                ),
                "${ContactsContract.Data.MIMETYPE} = ?",
                arrayOf(ContactsContract.CommonDataKinds.GroupMembership.CONTENT_ITEM_TYPE),
                null
            )

            membershipCursor?.use { cursor ->
                val contactIdIndex = cursor.getColumnIndex(ContactsContract.Data.CONTACT_ID)
                val groupIdIndex = cursor.getColumnIndex(ContactsContract.CommonDataKinds.GroupMembership.GROUP_ROW_ID)

                while (cursor.moveToNext()) {
                    val contactId = cursor.getString(contactIdIndex)
                    val groupId = cursor.getString(groupIdIndex)

                    val groupName = groupNames[groupId]
                    if (groupName != null && contactId != null) {
                        val labels = contactGroups.getOrPut(contactId) { mutableListOf() }
                        if (!labels.contains(groupName)) {
                            labels.add(groupName)
                        }
                    }
                }
            }

            // Convert to WritableMap for React Native
            val result = Arguments.createMap()
            contactGroups.forEach { (contactId, labels) ->
                val labelsArray = Arguments.createArray()
                labels.forEach { labelsArray.pushString(it) }
                result.putArray(contactId, labelsArray)
            }

            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("ERROR", "Failed to get contact groups: ${e.message}", e)
        }
    }
}
