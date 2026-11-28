package my.aksara.nativeapp

import android.Manifest
import org.junit.Assert.*
import org.junit.Test

class AksaraEntryPermissionsTest {
    @Test fun modernAndroidRequiresAllFiveRuntimeGroups(){
        val all=AksaraEntryPermissions.requirements(35)
        assertEquals(5,all.size)
        assertEquals(setOf(Manifest.permission.POST_NOTIFICATIONS,Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.READ_CALENDAR,Manifest.permission.RECORD_AUDIO,
            Manifest.permission.BLUETOOTH_CONNECT),AksaraEntryPermissions.missing(35){false}.toSet())
        val granted=setOf(Manifest.permission.POST_NOTIFICATIONS,Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.READ_CALENDAR,Manifest.permission.RECORD_AUDIO,Manifest.permission.BLUETOOTH_CONNECT)
        assertTrue(AksaraEntryPermissions.missing(35){it in granted}.isEmpty())
        assertEquals(listOf(Manifest.permission.READ_CALENDAR),AksaraEntryPermissions.missing(35){it in granted&&it!=Manifest.permission.READ_CALENDAR})
    }
    @Test fun olderAndroidDoesNotRequestUnsupportedPermissions(){
        val missing=AksaraEntryPermissions.missing(30){false}
        assertFalse(Manifest.permission.POST_NOTIFICATIONS in missing)
        assertFalse(Manifest.permission.BLUETOOTH_CONNECT in missing)
        assertTrue(Manifest.permission.READ_CALENDAR in missing)
        assertTrue(Manifest.permission.RECORD_AUDIO in missing)
    }
}
