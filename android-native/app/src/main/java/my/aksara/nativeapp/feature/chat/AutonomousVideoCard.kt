package my.aksara.nativeapp.feature.chat

import android.content.Intent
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
import androidx.core.content.FileProvider
import kotlinx.coroutines.*
import my.aksara.nativeapp.core.design.*

@Composable internal fun AutonomousVideoCard(id:String){
    val context=LocalContext.current
    val artifact=remember(id){AutonomousArtifacts.lookup(context,id)}?:return
    val file=artifact.file
    val scope=rememberCoroutineScope()
    var playing by remember(id){mutableStateOf(false)}
    var status by remember(id){mutableStateOf("")}
    val filename="Aksara_"+file.name
    val aspect by produceState(16f/9f,file){
        if(artifact.kind!=AutonomousCore.Kind.VIDEO)return@produceState
        value=withContext(Dispatchers.IO){runCatching{
            val metadata=android.media.MediaMetadataRetriever()
            try{metadata.setDataSource(file.absolutePath)
                val w=metadata.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toFloatOrNull()?:16f
                val h=metadata.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toFloatOrNull()?:9f
                (w/h).coerceIn(9f/16f,16f/9f)
            }finally{metadata.release()}
        }.getOrDefault(16f/9f)}
    }
    val save=rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument(artifact.kind.mime)){uri->
        if(uri!=null)scope.launch{
            status=try{
                withContext(Dispatchers.IO){
                    val source=AutonomousArtifacts.lookup(context,id)?.file?:error("Fail hilang")
                    context.contentResolver.openOutputStream(uri,"w")?.use{out->source.inputStream().use{it.copyTo(out)}}?:error("Fail tidak boleh ditulis")
                }; "Fail disimpan."
            }catch(e:CancellationException){throw e}catch(_:Exception){"Eksport gagal."}
        }
    }
    Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
        AksaraText(filename,size=13f,weight=650,color=AksaraColors.gold)
        AksaraText(file.length().toString()+" bytes · "+artifact.kind.name,size=10f,color=AksaraColors.muted)
        if(playing&&artifact.kind==AutonomousCore.Kind.VIDEO)AndroidView(factory={ctx->VideoView(ctx).apply{
            setVideoPath(file.absolutePath)
            setMediaController(MediaController(ctx).also{it.setAnchorView(this)})
            setOnPreparedListener{start()}
        }},modifier=Modifier.fillMaxWidth().aspectRatio(aspect),onRelease={it.stopPlayback()})
        Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
            if(artifact.kind==AutonomousCore.Kind.VIDEO)AksaraButton(if(playing)"Tutup" else "Play",{playing=!playing},Modifier.weight(1f),height=36.dp,size=11f)
            AksaraButton("Save",{save.launch(filename)},Modifier.weight(1f),height=36.dp,size=11f)
            AksaraButton("Share",{
                try{
                    val uri=FileProvider.getUriForFile(context,context.packageName+".autonomous.files",file)
                    val intent=Intent(Intent.ACTION_SEND).setType(artifact.kind.mime).putExtra(Intent.EXTRA_STREAM,uri)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    context.startActivity(Intent.createChooser(intent,"Share artifact"))
                }catch(_:Exception){status="Share gagal."}
            },Modifier.weight(1f),height=36.dp,size=11f)
        }
        if(status.isNotBlank())AksaraText(status,size=11f)
    }
}
