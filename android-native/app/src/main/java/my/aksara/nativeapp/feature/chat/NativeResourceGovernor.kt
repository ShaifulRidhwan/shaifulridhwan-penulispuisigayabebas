package my.aksara.nativeapp.feature.chat

import android.app.ActivityManager
import android.content.Context
import android.os.PowerManager

/** Do not block normal chat. Only skip optional learning work under resource pressure. */
internal object NativeResourceGovernor{
    fun streamInterval(context:Context):Long=if(allowExtraWork(context))32L else 80L
    fun allowExtraWork(context:Context):Boolean=runCatching{
        val am=context.getSystemService(ActivityManager::class.java)
        val power=context.getSystemService(PowerManager::class.java)
        val mem=ActivityManager.MemoryInfo()
        am?.getMemoryInfo(mem)
        am!=null&&!mem.lowMemory&&mem.availMem>=384L*1024*1024&&
            power?.isPowerSaveMode!=true&&(power?.currentThermalStatus?:PowerManager.THERMAL_STATUS_NONE)<PowerManager.THERMAL_STATUS_SEVERE
    }.getOrDefault(false)
}
