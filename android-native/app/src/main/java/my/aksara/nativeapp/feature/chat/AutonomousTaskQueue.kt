package my.aksara.nativeapp.feature.chat

import android.content.Context
import android.util.AtomicFile
import kotlinx.coroutines.*
import my.aksara.nativeapp.core.network.ChatApi
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.nio.file.Files

/** User-authorized, durable queue. Never automatically repeat started external actions. */
internal object AutonomousTaskQueue {
    data class Entry(val id:String,val command:String,val priority:Int,val state:String="queued",val elapsed:Long=0,val error:String=""){
        fun json()=JSONObject().put("id",id).put("command",command).put("priority",priority).put("state",state).put("elapsed",elapsed).put("error",error)
    }
    data class Queue(val id:String,val entries:List<Entry>,val state:String="queued"){
        fun json()=JSONObject().put("id",id).put("state",state).put("entries",JSONArray(entries.map{it.json()}))
    }
    private fun valid(id:String)=runCatching{UUID.fromString(id).toString()==id}.getOrDefault(false)
    private fun folder(c:Context)=File(c.filesDir,"autonomous-queues").also{require(!Files.isSymbolicLink(it.toPath())&&(it.isDirectory||it.mkdir()))}
    private fun file(c:Context,id:String):File{require(valid(id));return File(folder(c),"$id.json").also{require(!Files.isSymbolicLink(it.toPath()))}}
    fun parse(input:String):List<Pair<Int,String>> {
        val lines=input.lineSequence().map{it.trim()}.filter{it.isNotEmpty()}.toList()
        require(lines.size in 1..64){"Queue menerima 1–64 arahan, satu setiap baris."}
        return lines.map{raw->
            val priority=when{raw.startsWith("! ")->2;raw.startsWith("~ ")->0;else->1}
            val text=if(priority!=1)raw.drop(2).trim()else raw
            val command=if(AutonomousCore.isRequest(text))text else "/agent "+text
            require(!command.removePrefix("/agent").trimStart().startsWith("queue",true)){"Queue bersarang tidak disokong."}
            require(!AutonomousCore.isStatus(command))
            val task=AutonomousCore.parse(command)
            require(task.agent !in setOf(AutonomousCore.Agent.QUEUE,AutonomousCore.Agent.QUEUE_RESUME)){"Queue bersarang tidak disokong."}
            priority to command
        }
    }
    fun ordered(entries:List<Entry>)=entries.filter{it.state=="queued"}.sortedByDescending{it.priority}
    fun recoveryState(entry:Entry,artifactExists:Boolean,checkpointExists:Boolean):String=when{
        entry.state=="partial"->"partial"
        artifactExists->"complete"
        entry.state !in setOf("running","interrupted","recoverable")->entry.state
        checkpointExists->"recoverable"
        else->"interrupted"
    }
    @Synchronized fun save(c:Context,q:Queue){
        val atomic=AtomicFile(file(c,q.id));val stream=atomic.startWrite()
        try{stream.write(q.json().toString().toByteArray());atomic.finishWrite(stream)}catch(e:Exception){atomic.failWrite(stream);throw e}
    }
    @Synchronized fun load(c:Context,id:String):Queue{
        val f=file(c,id);require(f.isFile&&f.length() in 1..2_000_000)
        val j=JSONObject(String(AtomicFile(f).readFully(),Charsets.UTF_8));require(j.getString("id")==id)
        val a=j.getJSONArray("entries");require(a.length() in 1..64)
        val entries=List(a.length()){i->val e=a.getJSONObject(i);Entry(e.getString("id"),e.getString("command"),e.getInt("priority"),e.getString("state"),e.optLong("elapsed"),e.optString("error"))}
        require(entries.map{it.id}.distinct().size==entries.size&&entries.all{valid(it.id)&&it.priority in 0..2})
        return Queue(id,entries,j.getString("state"))
    }
    fun canRecover(c:Context,id:String)=runCatching{load(c,id).state in setOf("queued","running")}.getOrDefault(false)
    fun exists(c:Context,id:String)=runCatching{load(c,id);true}.getOrDefault(false)
    fun isPartial(c:Context,id:String)=runCatching{load(c,id).state=="partial"}.getOrDefault(false)
    private val pauseIds=java.util.concurrent.ConcurrentHashMap.newKeySet<String>()
    fun pause(id:String,paused:Boolean){if(paused)pauseIds.add(id)else pauseIds.remove(id)}
    fun paused(id:String)=id in pauseIds
    fun status(c:Context):String{
        val files=folder(c).listFiles().orEmpty().filter{it.name.endsWith(".json")}.sortedByDescending{it.lastModified()}.take(20)
        return files.mapNotNull{f->runCatching{
            val q=load(c,f.name.removeSuffix(".json"))
            q.id+" · "+q.state+"\n"+q.entries.joinToString("\n"){e->e.id+" · "+e.state+" · P"+e.priority+" · "+e.elapsed+" ms"}
        }.getOrNull()}.joinToString("\n\n").ifBlank{"Tiada queue tersimpan."}
    }
    private suspend fun online(c:Context,emit:(String,String)->Unit){
        val cm=c.getSystemService(android.net.ConnectivityManager::class.java)
        fun connected()=cm?.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED)==true
        if(connected())return
        emit("autonomous.queue.network","running")
        withTimeout(300_000){while(!connected()){currentCoroutineContext().ensureActive();delay(2000)}}
        emit("autonomous.queue.network","returned")
    }
    suspend fun run(c:Context,api:ChatApi,outputId:String,task:AutonomousCore.Task,emit:(String,String)->Unit):File{
        val resume=task.agent==AutonomousCore.Agent.QUEUE_RESUME
        val id=if(resume)task.objective.trim()else outputId
        var q=withContext(Dispatchers.IO){
            if(resume)load(c,id)else Queue(id,parse(task.objective).map{(priority,command)->Entry(UUID.randomUUID().toString(),command,priority)}).also{save(c,it)}
        }
        suspend fun update(state:String=q.state,entries:List<Entry> = q.entries){
            q=q.copy(state=state,entries=entries);withContext(NonCancellable+Dispatchers.IO){save(c,q)}
        }
        suspend fun change(e:Entry){update(entries=q.entries.map{if(it.id==e.id)e else it})}
        try{
            val normalized=withContext(Dispatchers.IO){q.entries.map{e->
                val artifact=AutonomousArtifacts.lookup(c,e.id)!=null
                val checkpoint=AutonomousWorkspace.canRecover(c,e.id)
                e.copy(state=recoveryState(e,artifact,checkpoint))
            }}
            update("running",normalized)
            q.entries.forEach{emit("autonomous.project.step."+it.id.take(8),when(it.state){"complete"->"returned";"queued","recoverable"->"queued";else->"unavailable"})}
            val order=q.entries.filter{it.state in setOf("queued","recoverable")}.sortedByDescending{it.priority}
            for(original in order){
                currentCoroutineContext().ensureActive()
                while(paused(outputId)){emit("autonomous.queue.pause","running");delay(500)}
                emit("autonomous.queue.pause","returned")
                val e=q.entries.first{it.id==original.id}
                val key="autonomous.project.step."+e.id.take(8)
                val started=android.os.SystemClock.elapsedRealtime()
                var attempt=AutonomousCore.parse(e.command)
                try{
                    if(attempt.agent !in setOf(AutonomousCore.Agent.PYTHON,AutonomousCore.Agent.LOCAL))online(c,emit)
                    if(e.state=="recoverable"){
                        withContext(Dispatchers.IO){AutonomousArtifactIndex.cleanInterrupted(c,e.id,"output.zip")}
                        attempt=AutonomousCore.Task(AutonomousCore.Kind.ZIP,AutonomousCore.Agent.PROJECT_RESUME,e.id)
                    }
                    change(e.copy(state="running"));emit(key,"running")
                    val result=withTimeout(7_200_000L){
                        when(attempt.agent){
                            AutonomousCore.Agent.PROJECT,AutonomousCore.Agent.PROJECT_RESUME,AutonomousCore.Agent.PROJECT_AGENT,AutonomousCore.Agent.PROJECT_TEAM->AutonomousWorkspace.run(c,api,e.id,attempt){step,state->if(!step.startsWith("autonomous.project.step."))emit(step,state)}
                            else->AutonomousCore.executeInline(c,api,e.id,attempt,emit)
                        }
                    }
                    require(AutonomousArtifacts.lookup(c,e.id)!=null)
                    val partial=result.extension=="zip"&&AutonomousWorkspace.bundleSummary(result).startsWith("Projek separa siap")
                    change(e.copy(state=if(partial)"partial" else "complete",elapsed=android.os.SystemClock.elapsedRealtime()-started))
                    emit(key,if(partial)"partial" else "returned")
                }catch(e2:TimeoutCancellationException){
                    change(e.copy(state="failed",elapsed=android.os.SystemClock.elapsedRealtime()-started,error="timeout"));emit(key,"unavailable")
                }catch(e2:CancellationException){throw e2}
                catch(e2:Exception){change(e.copy(state="failed",elapsed=android.os.SystemClock.elapsedRealtime()-started,error=e2.javaClass.simpleName));emit(key,"unavailable")}
            }
            update(if(q.entries.all{it.state=="complete"})"complete" else "partial")
            val report="Queue "+q.id+" · "+q.state+"\n\n"+q.entries.joinToString("\n"){e->e.id+" · "+e.state+" · "+e.elapsed+" ms"+if(e.error.isBlank())"" else " · "+e.error}+"\n\nGunakan /agent queue status dan /agent artifact: ID untuk hasil individu."
            return withContext(Dispatchers.IO){AutonomousArtifactIndex.cleanInterrupted(c,outputId,"output.txt");AutonomousArtifacts.create(c,outputId,AutonomousCore.Kind.TEXT,report)}
        }catch(e:CancellationException){update("paused",q.entries.map{if(it.state=="running")it.copy(state="interrupted")else it});throw e}
        catch(e:Exception){update("failed");throw e}
        finally{pauseIds.remove(outputId)}
    }
}
