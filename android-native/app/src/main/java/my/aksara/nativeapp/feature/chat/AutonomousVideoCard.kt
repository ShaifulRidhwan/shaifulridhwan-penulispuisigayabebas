package my.aksara.nativeapp.feature.chat

import android.widget.MediaController
import android.widget.VideoView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.*
import my.aksara.nativeapp.core.design.*

@Composable internal fun AutonomousVideoCard(id:String){
    val context=LocalContext.current
    val file=remember(id){AutonomousVideo.file(context,id)}?:return
    val scope=rememberCoroutineScope()
    var playing by remember(id){mutableStateOf(false)}
    var status by remember(id){mutableStateOf("")}
    val save=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("video/mp4")){uri->
        if(uri!=null)scope.launch{
            status=try{
                withContext(Dispatchers.IO){
                    val source=AutonomousVideo.file(context,id)?:error("Video hilang")
                    context.contentResolver.openOutputStream(uri,"w")?.use{out->source.inputStream().use{it.copyTo(out)}}?:error("Fail tidak boleh ditulis")
                }; "Video disimpan."
            }catch(e:CancellationException){throw e}catch(_:Exception){"Eksport gagal."}
        }
    }
    Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
        AksaraText("Aksara_Promo.mp4",size=13f,weight=650,color=AksaraColors.gold)
        if(playing)AndroidView(factory={ctx->VideoView(ctx).apply{
            setVideoPath(file.absolutePath)
            setMediaController(MediaController(ctx).also{it.setAnchorView(this)})
            setOnPreparedListener{start()}
        }},modifier=Modifier.fillMaxWidth().aspectRatio(16f/9f),onRelease={it.stopPlayback()})
        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
            AksaraButton(if(playing)"Tutup" else "Play",{playing=!playing},Modifier.weight(1f),height=36.dp,size=12f)
            AksaraButton("Save",{save.launch("Aksara_Promo.mp4")},Modifier.weight(1f),height=36.dp,size=12f)
        }
        if(status.isNotBlank())AksaraText(status,size=11f)
    }
}
