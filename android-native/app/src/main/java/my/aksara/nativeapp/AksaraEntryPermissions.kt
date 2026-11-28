package my.aksara.nativeapp

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import my.aksara.nativeapp.core.design.*

internal object AksaraEntryPermissions {
    data class Requirement(val label:String,val permissions:List<String>,val any:Boolean=false){
        fun granted(check:(String)->Boolean)=if(any)permissions.any(check) else permissions.all(check)
    }
    fun requirements(sdk:Int):List<Requirement> = buildList {
        if(sdk>=33)add(Requirement("Notifikasi · status tugasan",listOf(Manifest.permission.POST_NOTIFICATIONS)))
        add(Requirement("Lokasi · cuaca dan waktu solat",listOf(Manifest.permission.ACCESS_COARSE_LOCATION,Manifest.permission.ACCESS_FINE_LOCATION),any=true))
        add(Requirement("Kalendar · acara Malaysia",listOf(Manifest.permission.READ_CALENDAR)))
        add(Requirement("Mikrofon · Voice Chat",listOf(Manifest.permission.RECORD_AUDIO)))
        if(sdk>=31)add(Requirement("Bluetooth · audio Voice Chat",listOf(Manifest.permission.BLUETOOTH_CONNECT)))
    }
    fun missing(sdk:Int,check:(String)->Boolean)=requirements(sdk).filterNot{it.granted(check)}.flatMap{it.permissions}
    fun missing(context:Context)=missing(Build.VERSION.SDK_INT){context.checkSelfPermission(it)==PackageManager.PERMISSION_GRANTED}
}

@Composable internal fun AksaraPermissionGate(missingPermissions:List<String>,onChanged:()->Unit){
    val context=LocalContext.current
    var attempted by rememberSaveable { mutableStateOf(false) }
    var requesting by remember { mutableStateOf(false) }
    var refresh by remember { mutableIntStateOf(0) }
    val checks=remember(refresh,missingPermissions){AksaraEntryPermissions.requirements(Build.VERSION.SDK_INT).map{r->
        r.label to r.granted{context.checkSelfPermission(it)==PackageManager.PERMISSION_GRANTED}
    }}
    val launcher=rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){
        requesting=false
        refresh++
        onChanged()
    }
    fun request(){
        val missing=AksaraEntryPermissions.missing(context)
        if(missing.isEmpty()){onChanged();return}
        if(requesting)return
        attempted=true
        requesting=true
        try{launcher.launch(missing.toTypedArray())}catch(_:Exception){requesting=false;refresh++;onChanged()}
    }
    LaunchedEffect(Unit){
        if(!attempted){
            withFrameNanos{}
            request()
        }
    }
    Box(Modifier.fillMaxSize().safeDrawingPadding().padding(22.dp),contentAlignment=Alignment.Center){
        AksaraGlassSurface(Modifier.fillMaxWidth(),radius=20.dp){
            Column(Modifier.padding(20.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(10.dp)){
                AksaraText("Aksara AI · Permission Required",size=19f,line=24f,weight=700,color=AksaraColors.gold)
                AksaraText("Semua permission runtime yang disenaraikan diperlukan sebelum masuk ke Aksara. Lokasi anggaran diterima; akses kalendar hanya untuk membaca.",size=12f,line=18f)
                checks.forEach{(label,ok)->
                    AksaraText((if(ok)"✓ " else "○ ")+label,size=12f,line=17f,color=if(ok)AksaraColors.gold else AksaraColors.muted)
                }
                AksaraText("Jika tidak bersetuju, aplikasi kekal terkunci. Jika Android tidak lagi memaparkan dialog, buka tetapan aplikasi untuk memberi izin.",size=11f,line=17f,color=AksaraColors.muted)
                AksaraButton("Benarkan permission",{request()},Modifier.fillMaxWidth(),height=42.dp,enabled=!requesting)
                AksaraButton("Tetapan Android",{
                    context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+context.packageName)))
                },Modifier.fillMaxWidth(),height=40.dp)
                AksaraButton("Semak semula",{refresh++;onChanged()},Modifier.fillMaxWidth(),height=36.dp)
            }
        }
    }
}
