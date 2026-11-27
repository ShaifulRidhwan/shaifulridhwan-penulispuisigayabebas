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

/** Explicit, local-only video job. Never turn model/user text into executable shell. */
internal object AutonomousVideo {
    data class Spec(val seconds:Int,val width:Int,val height:Int)
    private val request=Regex("""^(?:(?:aksara|tolong|please|aku\s+nak|aku\s+mahu|boleh\s+kau|boleh\s+tak|cuba)\s*[,:\s]+\s*)*(?:buat(?:kan)?|jana(?:kan)?|hasilkan|create|generate|render)\s+(?:aku\s+)?(?:satu\s+)?video\s+(?:(?:promosi|promo)\s+)?(?:tentang\s+|pasal\s+|mengenai\s+|untuk\s+)?aksara\s+a\.?i\.?(?:\s|[,.!]|$)""",RegexOption.IGNORE_CASE)
    fun matches(text:String):Boolean=text.length<=600&&!text.contains('\n')&&request.containsMatchIn(text.trim())
    fun spec(text:String):Spec {
        require(matches(text))
        val duration=Regex("""(\d{1,4})\s*(?:saat|seconds?|sec)\b""",RegexOption.IGNORE_CASE).find(text)?.groupValues?.get(1)?.toInt()?:20
        require(duration in 5..60){"Video V1 menyokong 5 hingga 60 saat."}
        require(!Regex("""\b(?:4k|2160p|1440p|portrait|potret|9:16|vertical|audio|muzik|music|suara|voice)\b""",RegexOption.IGNORE_CASE).containsMatchIn(text)){"V1 hanya video senyap landscape 720p/1080p."}
        return if(text.contains("720p",true))Spec(duration,1280,720)else Spec(duration,1920,1080)
    }
    fun file(context:Context,id:String):File? {
        if(runCatching{UUID.fromString(id).toString()==id}.getOrDefault(false).not())return null
        val base=File(context.filesDir,"autonomous-artifacts")
        val folder=File(base,id)
        val file=File(folder,"output.mp4")
        return file.takeIf{!Files.isSymbolicLink(base.toPath())&&!Files.isSymbolicLink(folder.toPath())&&!Files.isSymbolicLink(it.toPath())&&it.isFile&&it.length() in 1..MAX_BYTES}
    }
    private const val MAX_BYTES=128L*1024*1024
    private val titles=listOf("AKSARA A.I.","INTELLIGENCE","AGENTIC A.I.","THE CODER POET")
    private val subtitles=listOf("Intelligence beyond words","Multi A.I. / Native Intelligence","Kali Linux / Hermes / OpenCode","Antara Aksara dan Code")
    private fun card(folder:File,index:Int,spec:Spec){
        val image=Bitmap.createBitmap(spec.width,spec.height,Bitmap.Config.ARGB_8888)
        try{
            val canvas=Canvas(image);canvas.scale(spec.width/1920f,spec.height/1080f)
            val paint=Paint(Paint.ANTI_ALIAS_FLAG)
            canvas.drawColor(Color.rgb(10,10,14))
            paint.shader=RadialGradient(960f,480f,850f,intArrayOf(Color.rgb(60,43,21),Color.rgb(10,10,14)),null,Shader.TileMode.CLAMP)
            canvas.drawRect(0f,0f,1920f,1080f,paint);paint.shader=null
            paint.color=Color.rgb(205,166,84);paint.style=Paint.Style.STROKE;paint.strokeWidth=3f
            canvas.drawRoundRect(95f,95f,1825f,985f,36f,36f,paint);paint.style=Paint.Style.FILL
            paint.textAlign=Paint.Align.CENTER;paint.typeface=Typeface.create("sans-serif",Typeface.BOLD)
            paint.textSize=100f;canvas.drawText(titles[index],960f,505f,paint)
            paint.color=Color.rgb(235,221,190);paint.typeface=Typeface.create("sans-serif",Typeface.NORMAL)
            paint.textSize=47f;canvas.drawText(subtitles[index],960f,605f,paint)
            paint.textSize=25f;canvas.drawText("0"+(index+1)+"  /  04",960f,885f,paint)
            File(folder,"card"+index+".png").outputStream().use{require(image.compress(Bitmap.CompressFormat.PNG,100,it))}
        }finally{image.recycle()}
    }
    suspend fun render(context:Context,id:String,spec:Spec,progress:(String,String)->Unit):File=withContext(Dispatchers.IO){
        require(UUID.fromString(id).toString()==id)
        require(NativeResourceGovernor.allowExtraWork(context)){"Sumber peranti tidak mencukupi atau bateri/thermal tidak sesuai."}
        require(AksaraLinuxRuntime.installed(context)){"Kali Linux belum dipasang."}
        val root=AksaraLinuxRuntime.rootfs(context)
        require(File(root,"usr/bin/ffmpeg").exists()){"FFmpeg belum dipasang."}
        val base=File(context.filesDir,"autonomous-artifacts")
        require(!Files.isSymbolicLink(base.toPath())&&(base.isDirectory||base.mkdir()))
        require(base.usableSpace>=MAX_BYTES*2){"Storan tidak mencukupi."}
        val folder=File(base,id);require(folder.mkdir()){"ID tugasan sudah digunakan."}
        val output=File(folder,"output.mp4");val log=File(folder,"render.log")
        var process:Process?=null;var success=false
        try{
            progress("autonomous.prepare","running")
            for(i in titles.indices){ensureActive();card(folder,i,spec)}
            val duration=spec.seconds/4.0
            File(folder,"frames.txt").writeText(buildString{
                for(i in titles.indices){append("file card"+i+".png\n");append("duration "+duration+"\n")}
                append("file card3.png\n")
            })
            progress("autonomous.prepare","returned")
            val l2s=File(root,".l2s")
            require(!Files.isSymbolicLink(l2s.toPath())&&(l2s.isDirectory||l2s.mkdirs()))
            Os.chmod(l2s.absolutePath,0x1c0)
            val args=listOf(AksaraLinuxRuntime.proot(context).absolutePath,"-0","--kill-on-exit","--link2symlink","-r",root.absolutePath,
                "-b","/dev","-b","/proc","-b","/sys","-b",folder.absolutePath+":/workspace","-w","/workspace",
                "/usr/bin/ffmpeg","-nostdin","-hide_banner","-loglevel","error","-protocol_whitelist","file,pipe","-f","concat","-safe","1","-i","frames.txt",
                "-vf","fps=24,format=yuv420p,fade=t=in:st=0:d=0.5,fade=t=out:st="+(spec.seconds-0.5)+":d=0.5",
                "-an","-c:v","libx264","-preset","ultrafast","-crf","23","-threads","2","-movflags","+faststart","-t",spec.seconds.toString(),"-fs",MAX_BYTES.toString(),"output.mp4")
            progress("autonomous.render","running")
            val builder=ProcessBuilder(args).directory(folder).redirectErrorStream(true).redirectOutput(log)
            builder.environment().apply{
                clear();put("HOME","/root");put("PATH","/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin");put("LANG","C.UTF-8")
                put("PROOT_LOADER",AksaraLinuxRuntime.loader(context).absolutePath);put("PROOT_NO_SECCOMP","1");put("PROOT_TMP_DIR",context.cacheDir.absolutePath)
                put("PROOT_L2S_DIR",l2s.absolutePath);put("TMPDIR","/tmp")
            }
            val running=builder.start();process=running
            val start=SystemClock.elapsedRealtime()
            while(running.isAlive){
                ensureActive()
                require(SystemClock.elapsedRealtime()-start<240_000&&log.length()<65536&&output.length()<=MAX_BYTES){"Render melebihi had masa atau saiz."}
                delay(200)
            }
            require(running.exitValue()==0&&output.length() in 1..MAX_BYTES){"FFmpeg gagal menghasilkan video."}
            progress("autonomous.render","returned");progress("autonomous.verify","running")
            val retriever=MediaMetadataRetriever()
            try{
                retriever.setDataSource(output.absolutePath)
                val ms=retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()?:0
                require(kotlin.math.abs(ms-spec.seconds*1000L)<=500){"Durasi video gagal disahkan."}
                require(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull()==spec.width)
                require(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull()==spec.height)
                val frame=retriever.getFrameAtTime(0)?:error("Video tidak boleh didekod.");frame.recycle()
            }finally{retriever.release()}
            ensureActive();progress("autonomous.verify","returned")
            success=true;output
        }finally{
            process?.let{if(it.isAlive)it.destroyForcibly()}
            for(i in titles.indices)File(folder,"card"+i+".png").delete()
            File(folder,"frames.txt").delete();log.delete()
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
        internal suspend fun runWork(context:Context,id:String,media:Boolean,progress:(String,String)->Unit,execute:suspend ((String,String)->Unit)->File):File{
            val work=Work(id,media,progress,CompletableDeferred(),execute)
            require(pending.compareAndSet(null,work)){"Tugasan Autonomous lain masih berjalan."}
            try{
                context.startForegroundService(Intent(context,AutonomousMediaService::class.java))
                return withTimeout(540_000){work.result.await()}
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
                    if(state=="running")manager.notify(NOTIFICATION,notification(when(step){"autonomous.render"->"Rendering FFmpeg";"autonomous.verify"->"Mengesahkan MP4";"autonomous.hermes"->"Hermes Agent";"autonomous.opencode"->"OpenCode";"autonomous.export"->"Menjana fail";else->"Menjalankan tugasan"}))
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
