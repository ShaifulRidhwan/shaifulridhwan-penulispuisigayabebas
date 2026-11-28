package my.aksara.nativeapp.feature.chat

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.*
import android.media.MediaMetadataRetriever
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import android.system.Os
import kotlinx.coroutines.*
import my.aksara.nativeapp.MainActivity
import my.aksara.nativeapp.core.linux.AksaraLinuxRuntime
import java.io.File
import java.nio.file.Files
import java.util.UUID
import java.util.concurrent.atomic.AtomicReference

internal class AutonomousRenderException(message:String,cause:Throwable?=null):Exception(message,cause)

/** Explicit, local-only video job. Never turn model/user text into executable shell. */
internal object AutonomousVideo {
    data class Spec(val seconds:Int,val width:Int,val height:Int,
        val scene:AutonomousScene.Plan=AutonomousScene.Plan(AutonomousScene.Style.PROMO,"Aksara A.I."),val fps:Int=24)
    private val request=Regex("""^(?:(?:aksara|tolong|please|aku\s+nak|aku\s+mahu|boleh\s+kau|boleh\s+tak|cuba)\s*[,:\s]+\s*)*(?:buat(?:kan)?|jana(?:kan)?|hasilkan|create|generate|render|animasikan)\s+(?:aku\s+)?(?:satu\s+|sebuah\s+)?(?:video|animasi|animation)\s+.+$""",RegexOption.IGNORE_CASE)
    fun matches(text:String):Boolean=text.length<=4000&&!text.contains('\n')&&request.matches(text.trim())
    fun valid(s:Spec)=s.seconds in 1..300&&s.fps in setOf(24,30,60)&&(s.width to s.height) in setOf(1280 to 720,1920 to 1080,2560 to 1440,3840 to 2160,720 to 1280,1080 to 1920,1440 to 2560,2160 to 3840,720 to 720,1080 to 1080,1440 to 1440,2160 to 2160)
    fun spec(text:String):Spec {
        require(matches(text)){"Nyatakan subjek video atau animasi."}
        val duration=Regex("""(\d{1,4})\s*(?:saat|seconds?|sec)\b""",RegexOption.IGNORE_CASE).find(text)?.groupValues?.get(1)?.toInt()?:20
        require(duration in 1..300){"Developer renderer menyokong 1 hingga 300 saat."}
        require(!Regex("""\b(?:audio|muzik|music|suara|voice|photorealistic|fotorealistik)\b""",RegexOption.IGNORE_CASE).containsMatchIn(text)){"Renderer ini menjana animasi senyap; untuk projek media bebas gunakan agent pelaksana."}
        val scene=AutonomousScene.known(text)
        val hd=text.contains("1080p",true)||(scene?.style==AutonomousScene.Style.PROMO&&!text.contains("720p",true))
        val portrait=Regex("""\b(?:portrait|potret|vertical|9:16)\b""",RegexOption.IGNORE_CASE).containsMatchIn(text)
        val square=Regex("""\b(?:square|1:1)\b""",RegexOption.IGNORE_CASE).containsMatchIn(text)
        require(!(portrait&&square)){"Pilih satu nisbah video."}
        val (short,long)=when {
            text.contains("4k",true)||text.contains("2160p",true)->2160 to 3840
            text.contains("1440p",true)||text.contains("2k",true)->1440 to 2560
            hd->1080 to 1920
            else->720 to 1280
        }
        val fps=Regex("""(\d{1,3})\s*fps\b""",RegexOption.IGNORE_CASE).find(text)?.groupValues?.get(1)?.toInt()?:24
        require(fps in setOf(24,30,60)){"Pilih 24, 30 atau 60 FPS."}
        return Spec(duration,if(portrait||square)short else long,if(portrait)long else short,
            scene?:AutonomousScene.Plan(AutonomousScene.Style.PROMO,"Aksara A.I."),fps)
    }
    fun file(context:Context,id:String):File? {
        if(runCatching{UUID.fromString(id).toString()==id}.getOrDefault(false).not())return null
        val base=File(context.filesDir,"autonomous-artifacts")
        val folder=File(base,id)
        val file=File(folder,"output.mp4")
        return file.takeIf{!Files.isSymbolicLink(base.toPath())&&!Files.isSymbolicLink(folder.toPath())&&!Files.isSymbolicLink(it.toPath())&&it.isFile&&it.length() in 1..MAX_BYTES}
    }
    internal const val MAX_BYTES=2L*1024*1024*1024
    suspend fun render(context:Context,id:String,spec:Spec,progress:(String,String)->Unit):File=withContext(Dispatchers.IO){
        require(UUID.fromString(id).toString()==id)
        require(valid(spec)){"Spesifikasi video tidak sah."}
        require(NativeResourceGovernor.allowExtraWork(context)){"Sumber peranti tidak mencukupi atau bateri/thermal tidak sesuai."}
        require(AksaraLinuxRuntime.installed(context)){"Kali Linux belum dipasang."}
        val root=AksaraLinuxRuntime.rootfs(context)
        require(File(root,"usr/bin/ffmpeg").exists()){"FFmpeg belum dipasang."}
        val base=File(context.filesDir,"autonomous-artifacts")
        require(!Files.isSymbolicLink(base.toPath())&&(base.isDirectory||base.mkdir()))
        val estimated=(spec.width.toLong()*spec.height*spec.fps*spec.seconds/24).coerceIn(64L*1024*1024,MAX_BYTES)
        require(base.usableSpace>=estimated+128L*1024*1024){"Storan tidak mencukupi untuk profil render."}
        val folder=File(base,id);require(folder.mkdir()){"ID tugasan sudah digunakan."}
        val output=File(folder,"output.mp4");val log=File(folder,"render.log")
        var process:Process?=null;var success=false
        try{
            progress("autonomous.prepare","running")
            val fps=spec.fps
            val renderer=AutonomousScene.Renderer(spec.scene,spec.width,spec.height,spec.seconds)
            val frames=spec.seconds*fps
            progress("autonomous.prepare","returned")
            val l2s=File(root,".l2s")
            require(!Files.isSymbolicLink(l2s.toPath())&&(l2s.isDirectory||l2s.mkdirs()))
            Os.chmod(l2s.absolutePath,0x1c0)
            val args=listOf(AksaraLinuxRuntime.proot(context).absolutePath,"-0","--kill-on-exit","--link2symlink","-r",root.absolutePath,
                "-b","/dev","-b","/proc","-b","/sys","-b",folder.absolutePath+":/workspace","-w","/workspace",
                "/usr/bin/ffmpeg","-nostdin","-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe",
                "-f","rawvideo","-pixel_format","rgba","-video_size","${spec.width}x${spec.height}","-framerate",fps.toString(),"-i","pipe:0",
                "-vf","format=yuv420p","-an","-c:v","libx264","-preset","ultrafast","-crf","23","-threads","2",
                "-movflags","+faststart","-frames:v",frames.toString(),"-fs",MAX_BYTES.toString(),"output.mp4")
            progress("autonomous.render","running")
            val builder=ProcessBuilder(args).directory(folder).redirectErrorStream(true).redirectOutput(log)
            builder.environment().apply{
                clear();put("HOME","/root");put("PATH","/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin");put("LANG","C.UTF-8")
                put("PROOT_LOADER",AksaraLinuxRuntime.loader(context).absolutePath);put("PROOT_NO_SECCOMP","1");put("PROOT_TMP_DIR",context.cacheDir.absolutePath)
                put("PROOT_L2S_DIR",l2s.absolutePath);put("TMPDIR","/tmp")
            }
            val running=try{builder.start()}catch(e:java.io.IOException){throw AutonomousRenderException("FFmpeg tidak dapat dimulakan.",e)};process=running
            coroutineScope {
                val writer=async(Dispatchers.IO) {
                    val bitmap=Bitmap.createBitmap(spec.width,spec.height,Bitmap.Config.ARGB_8888)
                    try {
                        val canvas=Canvas(bitmap)
                        require(bitmap.rowBytes==spec.width*4){"Format buffer video tidak sepadan."}
                        val bytes=ByteArray(bitmap.byteCount)
                        val buffer=java.nio.ByteBuffer.wrap(bytes)
                        running.outputStream.buffered(64*1024).use { stream ->
                            repeat(frames){frame->
                                ensureActive()
                                renderer.draw(canvas,frame,fps)
                                buffer.clear()
                                bitmap.copyPixelsToBuffer(buffer)
                                stream.write(bytes,0,buffer.position())
                            }
                        }
                    } catch(e:java.io.IOException){
                        throw AutonomousRenderException("Sambungan frame ke FFmpeg terputus.",e)
                    } finally { bitmap.recycle() }
                }
                try {
                    val start=SystemClock.elapsedRealtime()
                    var checked=start
                    while(running.isAlive||!writer.isCompleted){
                        ensureActive()
                        val now=SystemClock.elapsedRealtime()
                        require(now-start<1_800_000&&log.length()<65536&&output.length()<=MAX_BYTES){"Render melebihi had masa atau saiz."}
                        if(now-checked>=5000){checked=now;require(NativeResourceGovernor.allowExtraWork(context)){"Render dihentikan: bateri, memori atau thermal tidak sesuai."}}
                        delay(200)
                    }
                    writer.await()
                } catch(e:java.io.IOException){
                    throw AutonomousRenderException("Sambungan frame ke FFmpeg terputus.",e)
                } finally {
                    // Destroy the consumer before waiting for a writer blocked on a full pipe.
                    if(running.isAlive)running.destroyForcibly()
                    writer.cancel()
                }
            }
            if(running.exitValue()!=0||output.length() !in 1..MAX_BYTES)throw AutonomousRenderException("FFmpeg gagal menghasilkan video.")
            progress("autonomous.render","returned");progress("autonomous.verify","running")
            val retriever=MediaMetadataRetriever()
            try{
                retriever.setDataSource(output.absolutePath)
                val ms=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()?:0
                require(kotlin.math.abs(ms-spec.seconds*1000L)<=500){"Durasi video gagal disahkan."}
                require(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()==spec.width)
                require(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()==spec.height)
                for(time in listOf(0L,spec.seconds*500_000L)){val frame=retriever.getFrameAtTime(time,MediaMetadataRetriever.OPTION_CLOSEST)?:error("Video tidak boleh didekod.");frame.recycle()}
            }finally{retriever.release()}
            ensureActive();progress("autonomous.verify","returned")
            success=true;output
        }finally{
            process?.let{if(it.isAlive)it.destroyForcibly()}
            log.delete()
            if(!success){output.delete();folder.delete()}
        }
    }
}

/** One user-started media job. A service notification is real, not a synthetic percentage. */
class AutonomousMediaService:Service(){
    private val scope=CoroutineScope(SupervisorJob()+Dispatchers.Main.immediate)
    private var job:Job?=null
    private var current:Work?=null
    private data class Work(val id:String,val media:Boolean,val progress:(String,String)->Unit,val result:CompletableDeferred<File>,val execute:suspend ((String,String)->Unit)->File)
    companion object{
        private const val CHANNEL="aksara_autonomous_media"
        private const val NOTIFICATION=6107
        private const val CANCEL="my.aksara.nativeapp.CANCEL_AUTONOMOUS"
        private val pending=AtomicReference<Work?>(null)
        internal suspend fun runWork(context:Context,id:String,media:Boolean,progress:(String,String)->Unit,timeoutMs:Long=2_100_000L,execute:suspend ((String,String)->Unit)->File):File{
            val work=Work(id,media,progress,CompletableDeferred(),execute)
            require(pending.compareAndSet(null,work)){"Tugasan Autonomous lain masih berjalan."}
            try{
                context.startForegroundService(Intent(context,AutonomousMediaService::class.java))
                return withTimeout(timeoutMs){work.result.await()}
            }finally{
                if(!work.result.isCompleted){work.result.cancel();context.stopService(Intent(context,AutonomousMediaService::class.java))}
                pending.compareAndSet(work,null)
            }
        }
    }
    override fun onBind(intent:Intent?):IBinder?=null
    private fun notification(text:String):Notification{
        val open=PendingIntent.getActivity(this,0,Intent(this,MainActivity::class.java),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val cancel=PendingIntent.getService(this,1,Intent(this,AutonomousMediaService::class.java).setAction(CANCEL),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Builder(this,CHANNEL).setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("Aksara Autonomous").setContentText(text).setOngoing(true).setContentIntent(open)
            .addAction(Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,"Cancel",cancel).build()).build()
    }
    override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int{
        if(intent?.action==CANCEL){job?.cancel();stopSelf();return START_NOT_STICKY}
        if(job?.isActive==true)return START_NOT_STICKY
        val work=pending.get()?:run{stopSelf();return START_NOT_STICKY}
        current=work
        val manager=getSystemService(NotificationManager::class.java)
        try{
            manager.createNotificationChannel(NotificationChannel(CHANNEL,"Aksara Autonomous",NotificationManager.IMPORTANCE_LOW))
            val type=if(work.media&&Build.VERSION.SDK_INT>=35)ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING or ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            startForeground(NOTIFICATION,notification("Menjalankan tugasan"),type)
        }catch(e:Exception){work.result.completeExceptionally(e);stopSelf();return START_NOT_STICKY}
        job=scope.launch{
            try{
                val file=work.execute{step,state->
                    work.progress(step,state)
                    if(state=="running")manager.notify(NOTIFICATION,notification(when(step){"autonomous.scene"->"Merancang scene";"autonomous.render"->"Rendering FFmpeg";"autonomous.verify"->"Mengesahkan MP4";"autonomous.hermes"->"Hermes Agent";"autonomous.opencode"->"OpenCode";"autonomous.python"->"Python Runtime";"autonomous.export"->"Menjana fail";else->"Menjalankan tugasan"}))
                }
                work.result.complete(file)
            }catch(e:CancellationException){work.result.cancel(e);throw e}
            catch(e:Exception){work.result.completeExceptionally(e)}
            finally{stopForeground(STOP_FOREGROUND_REMOVE);stopSelf()}
        }
        return START_NOT_STICKY
    }
    override fun onDestroy(){scope.cancel();current?.result?.cancel();super.onDestroy()}
}
