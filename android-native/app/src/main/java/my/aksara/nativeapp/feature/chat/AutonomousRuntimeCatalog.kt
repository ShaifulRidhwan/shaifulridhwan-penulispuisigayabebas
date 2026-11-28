package my.aksara.nativeapp.feature.chat

import android.content.Context
import kotlinx.coroutines.*
import my.aksara.nativeapp.core.linux.AksaraLinuxRuntime
import my.aksara.nativeapp.core.network.BackendRoutes
import my.aksara.nativeapp.core.network.ChatApi
import org.json.JSONObject
import java.io.File
import java.nio.file.Files

/** Runtime capability metadata, not an authority to execute arbitrary commands. */
internal object AutonomousRuntimeCatalog {
    data class Skill(val id:String,val label:String,val paths:List<String>,val packages:List<String>)
    val skills=listOf(
        Skill("python","Python scientific / automation",listOf("usr/bin/python3","usr/local/bin/python3"),listOf("python3")),
        Skill("numpy","Numerical computing",listOf("usr/lib/python3/dist-packages/numpy"),listOf("python3-numpy")),
        Skill("matplotlib","Scientific graphs",listOf("usr/lib/python3/dist-packages/matplotlib"),listOf("python3-matplotlib")),
        Skill("pandas","Tabular data",listOf("usr/lib/python3/dist-packages/pandas"),listOf("python3-pandas")),
        Skill("scipy","Scientific computing",listOf("usr/lib/python3/dist-packages/scipy"),listOf("python3-scipy")),
        Skill("node","Web development",listOf("usr/bin/node","usr/local/bin/node"),listOf("nodejs","npm")),
        Skill("ffmpeg","Media processing",listOf("usr/bin/ffmpeg"),listOf("ffmpeg")),
        Skill("imagemagick","Image conversion",listOf("usr/bin/magick","usr/bin/convert"),listOf("imagemagick")),
        Skill("blender","3D rendering",listOf("usr/bin/blender"),listOf("blender")),
        Skill("libreoffice","Office conversion",listOf("usr/bin/libreoffice"),listOf("libreoffice-core","libreoffice-writer","libreoffice-calc","libreoffice-impress")),
        Skill("git","Version control",listOf("usr/bin/git"),listOf("git")),
        Skill("gcc","Native compilation",listOf("usr/bin/gcc"),listOf("build-essential")),
        Skill("sqlite","Local database",listOf("usr/bin/sqlite3"),listOf("sqlite3")),
        Skill("hermes","Hermes Agent",listOf("root/.local/bin/hermes","usr/local/bin/hermes"),emptyList()),
        Skill("opencode","OpenCode Agent",listOf("usr/local/bin/opencode"),emptyList())
    )
    fun available(context:Context,skill:Skill):Boolean {
        if(!AksaraLinuxRuntime.installed(context))return false
        val root=AksaraLinuxRuntime.rootfs(context)
        return skill.paths.any{File(root,it).exists()}
    }
    fun inventory(context:Context):String = skills.joinToString("\n"){s->
        s.id+" · "+s.label+" · "+if(available(context,s))"detected (not execution-tested)" else "not detected"
    }
    fun missing(context:Context):List<Skill> = skills.filterNot{available(context,it)}
    fun packages(ids:String):List<String>{
        val selected=ids.trim().lowercase().split(Regex("[,\\s]+")).filter{it.isNotBlank()}.distinct()
        require(selected.isNotEmpty()&&selected.size<=skills.size)
        return selected.flatMap{id->requireNotNull(skills.firstOrNull{it.id==id&&it.packages.isNotEmpty()}){"Setup tidak mengenali skill: "+id}.packages}.distinct()
    }
    fun metrics():String {
        val rows=NativeRuntimeBus.state.value.metrics.filterKeys{it.startsWith("autonomous.operation.")||it.startsWith("autonomous.provider.")}
        return if(rows.isEmpty())"Belum ada metrik runtime dalam proses ini." else rows.entries.sortedBy{it.key}.joinToString("\n"){(id,m)->"$id · ${m.success}/${m.calls} berjaya · ${m.lastMs} ms terakhir"}
    }
    suspend fun query(api:ChatApi,question:String,synthesis:Boolean=false):my.aksara.nativeapp.core.network.ChatEvent.Done{
        val started=android.os.SystemClock.elapsedRealtime()
        val result=DeepResearchEngine.query(api,question,synthesis)
        if(result.provider in ProviderConnectionStatus.expected)NativeRuntimeBus.publish("autonomous.provider.route."+result.provider,if(result.reply.isNotBlank())"ok" else "unavailable",android.os.SystemClock.elapsedRealtime()-started,true)
        return result
    }
    suspend fun benchmark(api:ChatApi,emit:(String,String)->Unit):String {
        emit("autonomous.provider.probe","running")
        val start=android.os.SystemClock.elapsedRealtime()
        val health=withTimeout(45_000){api.post(BackendRoutes.CHAT,JSONObject().put("providerStatus",true).put("probe",true))}
        val rows=requireNotNull(health.optJSONArray("providers")){"Gateway tidak memulangkan provider status."}
        val report=buildString{
            append("Provider probe · ").append(android.os.SystemClock.elapsedRealtime()-start).append(" ms gateway round trip\n")
            for(i in 0 until rows.length()){
                val row=rows.optJSONObject(i)?:continue
                val id=row.optString("id")
                val status=row.optString("status","unknown")
                append(id).append(" · ").append(status)
                if(row.has("http"))append(" · HTTP ").append(row.optInt("http"))
                if(row.has("latencyMs"))append(" · ").append(row.optLong("latencyMs")).append(" ms")
                if(id in ProviderConnectionStatus.expected&&row.has("latencyMs"))NativeRuntimeBus.publish("autonomous.provider.probe."+id,if(status.equals("online",true)&&row.optInt("http")==200)"ok" else "unavailable",row.optLong("latencyMs"),true)
                append("\n")
            }
            append("Probe ialah readiness/latency, bukan benchmark kualiti setiap model.")
        }
        emit("autonomous.provider.probe","returned")
        val measured=mutableListOf<String>()
        for(i in 0 until rows.length()){
            currentCoroutineContext().ensureActive()
            val row=rows.optJSONObject(i)?:continue
            val id=row.optString("id")
            if(id !in ProviderConnectionStatus.expected||row.optString("status") in setOf("off","offline","unconfigured"))continue
            val key="autonomous.provider.benchmark."+id
            emit(key,"running")
            val started=android.os.SystemClock.elapsedRealtime()
            val result=try{withTimeout(30_000){api.post(BackendRoutes.CHAT,JSONObject().put("nativeBenchmark",true).put("benchmarkProvider",id))}}
                catch(e:TimeoutCancellationException){null}catch(e:CancellationException){throw e}catch(_:Exception){null}
            val ms=android.os.SystemClock.elapsedRealtime()-started
            val valid=result?.optString("provider")==id&&result.optString("model").isNotBlank()
            if(valid){val passed=result!!.optInt("passed");val total=result.optInt("total");val complete=result.optBoolean("completed")
                measured+=id+" · "+result.optString("model")+" · "+passed+"/"+total+" · "+ms+" ms"+if(complete)"" else " · partial"
                NativeRuntimeBus.publish(key,if(complete&&passed==total)"ok" else "partial",ms,true);emit(key,if(complete)"returned" else "partial")
            }else{measured+=id+" · benchmark tidak tersedia atau gateway belum dikemas kini";NativeRuntimeBus.publish(key,"unavailable",ms,true);emit(key,"unavailable")}
        }
        return report+"\n\nExact-contract benchmark (bukan skor IQ):\n"+measured.joinToString("\n")
    }
    suspend fun setup(context:Context,requested:String,emit:(String,String)->Unit):String=withContext(Dispatchers.IO){
        val packages=packages(requested)
        require(AksaraLinuxRuntime.installed(context)){"Kali belum dipasang."}
        require(NativeResourceGovernor.allowExtraWork(context)){"Sumber peranti tidak mencukupi."}
        val root=AksaraLinuxRuntime.rootfs(context)
        val l2s=File(root,".l2s")
        require(!Files.isSymbolicLink(l2s.toPath())&&(l2s.isDirectory||l2s.mkdirs()))
        android.system.Os.chmod(l2s.absolutePath,0x1c0)
        val log=File.createTempFile("autonomous-setup-",".log",context.cacheDir)
        var process:Process?=null
        suspend fun apt(args:List<String>){
            val prefix=listOf(AksaraLinuxRuntime.proot(context).absolutePath,"-0","--kill-on-exit","--link2symlink","-r",root.absolutePath,"-b","/dev","-b","/proc","-b","/sys","-w","/root","/usr/bin/apt-get")
            val builder=ProcessBuilder(prefix+args).redirectErrorStream(true).redirectOutput(log)
            builder.environment().apply{
                clear();put("HOME","/root");put("PATH","/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin")
                put("LANG","C.UTF-8");put("DEBIAN_FRONTEND","noninteractive")
                put("PROOT_LOADER",AksaraLinuxRuntime.loader(context).absolutePath);put("PROOT_NO_SECCOMP","1")
                put("PROOT_TMP_DIR",context.cacheDir.absolutePath);put("PROOT_L2S_DIR",l2s.absolutePath)
            }
            AutonomousProcessSupervisor.release(process)
            val running=AutonomousProcessSupervisor.track(builder.start(),"APT");process=running;running.outputStream.close()
            val started=android.os.SystemClock.elapsedRealtime()
            while(running.isAlive){
                ensureActive()
                require(android.os.SystemClock.elapsedRealtime()-started<1_800_000&&log.length()<16L*1024*1024){"Setup timeout atau log terlalu besar."}
                require(root.usableSpace>128L*1024*1024){"Storan hampir penuh."}
                delay(1000)
            }
            require(running.exitValue()==0){"APT gagal (exit "+running.exitValue()+"). Semak terminal; jangan jalankan setup berulang kali secara automatik."}
        }
        try{
            emit("autonomous.setup","running")
            apt(listOf("update"))
            apt(listOf("install","-y","--no-install-recommends")+packages)
            emit("autonomous.setup","returned")
            "APT exit 0. Pakej diminta: "+packages.joinToString()+"\n\n"+inventory(context)
        }finally{
            AutonomousProcessSupervisor.release(process)
            log.delete()
        }
    }
}
