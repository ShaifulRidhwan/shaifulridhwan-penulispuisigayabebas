package my.aksara.nativeapp

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.widget.RemoteViews
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

internal data class NativeLaunch(val target:String="chat",val text:String="",val uris:List<Uri> = emptyList(),val id:String=UUID.randomUUID().toString())

internal object NativeEntry {
    private const val TARGET="aksara_destination"
    private val targets=setOf("chat","today","linux","voice","settings")
    fun intent(context:Context,target:String)=Intent(context,MainActivity::class.java)
        .setAction(Intent.ACTION_VIEW).putExtra(TARGET,target).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    @Suppress("DEPRECATION")
    fun parse(intent:Intent?):NativeLaunch? {
        if(intent==null)return null
        if(intent.action==Intent.ACTION_SEND||intent.action==Intent.ACTION_SEND_MULTIPLE){
            val text=intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.take(16000).orEmpty()
            val streams=if(intent.action==Intent.ACTION_SEND_MULTIPLE)
                intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM).orEmpty()
            else listOfNotNull(intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM))
            val clip=intent.clipData
            val uris=(streams+(0 until minOf(clip?.itemCount?:0,4)).mapNotNull{clip?.getItemAt(it)?.uri})
                .filter{it.scheme=="content"}.distinct().take(4)
            return if(text.isBlank()&&uris.isEmpty())null else NativeLaunch(text=text,uris=uris)
        }
        return intent.getStringExtra(TARGET)?.takeIf{it in targets}?.let{NativeLaunch(target=it)}
    }
    fun shortcuts(context:Context){
        val manager=context.getSystemService(ShortcutManager::class.java)?:return
        manager.setDynamicShortcuts(listOf("chat" to "Chat Aksara","voice" to "Voice Live","linux" to "Aksara Linux","today" to "Aksara Today")
            .take(manager.maxShortcutCountPerActivity).map{(target,label)->
                ShortcutInfo.Builder(context,"aksara_"+target).setShortLabel(label)
                    .setIcon(Icon.createWithResource(context,R.drawable.aksara_icon_transparent))
                    .setIntent(intent(context,target)).build()
            })
    }
}

class AksaraQuickTile : TileService(){
    override fun onStartListening(){
        super.onStartListening()
        qsTile?.apply{label="Aksara A.I.";state=Tile.STATE_INACTIVE;updateTile()}
    }
    @Suppress("DEPRECATION")
    override fun onClick(){
        super.onClick()
        val target=NativeEntry.intent(this,"chat")
        if(Build.VERSION.SDK_INT>=34)startActivityAndCollapse(PendingIntent.getActivity(this,51,target,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        else startActivityAndCollapse(target)
    }
}

class AksaraTodayWidget:AppWidgetProvider(){
    override fun onUpdate(context:Context,manager:AppWidgetManager,ids:IntArray){
        ids.forEach{id->manager.updateAppWidget(id,views(context))}
    }
    companion object {
        private const val PREF="aksara_widget_snapshot"
        private val malaysia=ZoneId.of("Asia/Kuala_Lumpur")
        internal fun publish(context:Context,weather:String?,prayer:String?,weatherAt:Long?,prayerAt:Long?){
            context.getSharedPreferences(PREF,Context.MODE_PRIVATE).edit()
                .putString("weather",weather.orEmpty()).putString("prayer",prayer.orEmpty())
                .putLong("weatherAt",weatherAt?:0L).putLong("prayerAt",prayerAt?:0L)
                .putString("date",LocalDate.now(malaysia).toString()).apply()
            val manager=AppWidgetManager.getInstance(context)
            val ids=manager.getAppWidgetIds(ComponentName(context,AksaraTodayWidget::class.java))
            ids.forEach{manager.updateAppWidget(it,views(context))}
        }
        private fun views(context:Context):RemoteViews {
            val p=context.getSharedPreferences(PREF,Context.MODE_PRIVATE)
            val now=System.currentTimeMillis()
            val weatherAt=p.getLong("weatherAt",0L)
            val prayerAt=p.getLong("prayerAt",0L)
            val weather=if(weatherAt>0&&now>=weatherAt&&now-weatherAt<=30*60_000L&&my.aksara.nativeapp.feature.today.hasTodayLocationPermission(context))p.getString("weather","").orEmpty() else ""
            val prayer=if((my.aksara.nativeapp.feature.today.hasTodayLocationPermission(context)||context.getSharedPreferences("aksara_today_prayer_zone",Context.MODE_PRIVATE).getString("manual_zone",null)!=null)&&prayerAt>0&&now>=prayerAt&&now-prayerAt<=6*60*60_000L&&java.time.Instant.ofEpochMilli(prayerAt).atZone(malaysia).toLocalDate()==LocalDate.now(malaysia)&&p.getString("date","")==LocalDate.now(malaysia).toString())p.getString("prayer","").orEmpty() else ""
            return RemoteViews(context.packageName,R.layout.aksara_today_widget).apply{
                setTextViewText(R.id.widget_weather,weather.ifBlank{"Cuaca · buka Today untuk kemas kini"})
                setTextViewText(R.id.widget_prayer,prayer.ifBlank{"Waktu solat · buka Today"})
                setOnClickPendingIntent(R.id.widget_root,PendingIntent.getActivity(context,52,NativeEntry.intent(context,"today"),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            }
        }
    }
}
