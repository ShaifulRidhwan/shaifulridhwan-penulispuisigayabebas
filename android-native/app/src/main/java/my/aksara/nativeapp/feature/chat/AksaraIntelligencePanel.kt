package my.aksara.nativeapp.feature.chat

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import my.aksara.nativeapp.core.design.*

internal object IntelligenceCatalogue{
    data class Entry(val title:String,val subtitle:String,val icon:String)
    val entries=listOf(
        Entry("Cognitive Engine","Strategi dan profil respons","brain"),
        Entry("Memory Architecture","Ingatan, retrieval dan pemilihan konteks","book"),
        Entry("Continuous Learning","Draf, revisi dan kemahiran","research"),
        Entry("Knowledge Intelligence","Hubungan topik dan fakta","network"),
        Entry("Identity & Personality","Identiti Native dan konsistensi bahasa","home"),
        Entry("Evidence Intelligence","Bukti, sumber dan had semakan","shield"),
        Entry("Intelligence Benchmark","Kontrak setempat dan ujian model","code"),
        Entry("Evolution Analytics","Maklum balas, sejarah versi dan kegagalan","activity")
    )
}
@Composable internal fun AksaraIntelligencePanel(state:ChatState,onBack:()->Unit,onDetail:(Boolean)->Unit,onAsk:(String)->Unit){
    var page by rememberSaveable{mutableStateOf("")}
    LaunchedEffect(page){onDetail(page.isNotBlank())}
    BackHandler{if(page.isNotBlank())page="" else onBack()}
    val context=LocalContext.current
    val m=state.learning
    fun ask(q:String){if(!state.busy&&q.isNotBlank())onAsk(q)}
    if(page.isBlank()){
        AksaraText("Native Cognitive Architecture · V6.5",size=10.5f,color=AksaraColors.gold)
        IntelligenceCatalogue.entries.forEach{entry->
            AksaraGlassSurface(Modifier.fillMaxWidth(),radius=13.dp,border=AksaraModalStyle.border){
                Row(Modifier.fillMaxWidth().clickable{page=entry.title}.padding(horizontal=10.dp,vertical=8.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)){
                    AksaraIcon(entry.icon,Modifier.size(20.dp))
                    Column(Modifier.weight(1f)){
                        AksaraText(entry.title,size=12.5f,weight=650)
                        AksaraText(entry.subtitle,size=10f,line=14f,color=AksaraColors.muted)
                    }
                    AksaraText("›",size=18f,color=AksaraColors.gold)
                }
            }
        }
        return
    }
    AksaraButton("‹ Kembali",{page=""},Modifier.fillMaxWidth(),height=33.dp)
    AksaraText(page,size=16f,weight=700,family=AksaraTypography.heading)
    AksaraText(IntelligenceCatalogue.entries.first{it.title==page}.subtitle,size=11f,color=AksaraColors.gold)
    when(page){
        "Cognitive Engine"->{
            val trace=state.nativeTrace
            if(trace==null)IntelligenceNote("Belum ada permintaan Native dalam sesi ini.")
            else trace.rows().filter{it.first in setOf("Task","Effort","Domain","Format","Strategi","Kedalaman","Playbook","Outcome","Format audit")}.forEach{(k,v)->IntelligenceFact(k,v)}
            IntelligenceFact("Native System Bridge",NativeToolRouter.Tool.entries.size.toString()+" alat berdaftar")
            IntelligenceFact("Alat terakhir",state.lastToolsUsed.joinToString().ifBlank{"Belum digunakan"})
            IntelligenceFact("Status data",state.lastResearchStatus.ifBlank{"Belum disemak"})
            val bridge by NativeRuntimeBus.state.collectAsState()
            bridge.metrics.toList().take(14).forEach{(id,m)->IntelligenceFact(id,m.success.toString()+"/"+m.calls+" · "+m.lastMs+" ms")}
            bridge.latest.toList().takeLast(12).forEach{(id,event)->IntelligenceFact(id,event.status)}
            IntelligenceNote("Event bus setempat; alat berdaftar bukan jaminan tersedia. Diagnostik Linux hanya arahan versi yang dibenarkan. Strategi berbilang alat menjadi berjujukan apabila rekod memori menunjukkan kegagalan berulang.")
            IntelligenceFact("Respons selesai",state.completedRequests.toString())
            IntelligenceFact("Kegagalan",state.failedRequests.toString())
            IntelligenceNote("Profil berdasarkan strategi sebenar dan sampel, bukan skor IQ atau jaminan ketepatan.")
            NativeEvolution.recommendations(m).forEach{IntelligenceNote(it)}
        }
        "Memory Architecture"->{
            IntelligenceFact("Memori",if(state.memoryEnabled)"ON" else "OFF")
            if(state.memoryEnabled){
                IntelligenceFact("Nota tersimpan",m.memoryChars.toString()+" aksara")
                IntelligenceFact("Sesi arkib",groupSessions(state.archive,state.sessionStarts).size.toString())
                state.nativeTrace?.let{t->
                    IntelligenceFact("Nota dipilih pada request terakhir",t.selectedNotes.toString()+" baris / "+t.noteChars+" aksara")
                    IntelligenceFact("Ringkasan",t.summaryChars.toString()+" aksara")
                    IntelligenceFact("Episodik",t.episodicChars.toString()+" aksara")
                }
                var topic by rememberSaveable{mutableStateOf("")}
                var preview by remember{mutableStateOf("")}
                IntelligenceInput(topic,{topic=it.take(300)},"Topik ingatan")
                AksaraButton("Pratonton pemilihan nota setempat",{val unavailable=m.detail.filter{it.retired||it.negative>=2&&it.negative>it.positive}.map{it.topic.lowercase(java.util.Locale.ROOT)}.toSet();val eligibleNotes=state.memoryNotes.lines().filterNot{line->line.startsWith("[Kemahiran Aksara] ")&&line.removePrefix("[Kemahiran Aksara] ").substringBefore(" => ").trim().lowercase(java.util.Locale.ROOT) in unavailable}.joinToString("\n");preview=ContextPolicy.selectMemory(eligibleNotes,topic).ifBlank{"Tiada nota terpilih."}},Modifier.fillMaxWidth(),height=35.dp,enabled=topic.isNotBlank())
                if(preview.isNotBlank())IntelligenceNote(preview)
                AksaraButton("Ingat sesi lama",{ask("ingat sesi lama: "+topic)},Modifier.fillMaxWidth(),height=35.dp,enabled=topic.isNotBlank()&&!state.busy)
                AksaraButton("Rujuk sesi lama melalui Gemini",{ask("rujuk sesi lama: "+topic)},Modifier.fillMaxWidth(),height=35.dp,enabled=topic.isNotBlank()&&!state.busy)
                IntelligenceNote("Pratonton nota tidak menggunakan embedding atau ledger penuh. Rujukan cloud memerlukan tindakan eksplisit; ingatan biasa kekal setempat.")
            }
        }
        "Continuous Learning"->{
            AksaraLearningLaboratory(state)
            if(state.memoryEnabled){
                IntelligenceNote("Kitaran evolusi: pengalaman berulang → calon prosedur → ujian kontrak → draf → kelulusan → retrieval. Model tidak melatih semula beratnya.")
                AksaraButton("Semak draf kemahiran",{ask("draf kemahiran")},Modifier.fillMaxWidth(),height=35.dp,enabled=!state.busy)
                AksaraButton("Kurikulum pembelajaran",{ask("kurikulum pembelajaran")},Modifier.fillMaxWidth(),height=35.dp,enabled=!state.busy)
                var number by rememberSaveable{mutableStateOf("")}
                IntelligenceInput(number,{number=it.filter{c->c.isDigit()}.take(2)},"Nombor draf")
                Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
                    AksaraButton("Uji draf",{ask("uji draf: "+number)},Modifier.weight(1f),height=35.dp,enabled=number.isNotBlank()&&!state.busy)
                    AksaraButton("Lulus draf",{ask("lulus kemahiran: "+number)},Modifier.weight(1f),height=35.dp,enabled=number.isNotBlank()&&!state.busy)
                }
                var topic by rememberSaveable{mutableStateOf("")}
                IntelligenceInput(topic,{topic=it.take(80)},"Topik kemahiran")
                Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
                    AksaraButton("Banding versi",{ask("banding versi: "+topic)},Modifier.weight(1f),height=35.dp,enabled=topic.isNotBlank()&&!state.busy)
                    AksaraButton("Uji kemahiran",{ask("uji kemahiran: "+topic)},Modifier.weight(1f),height=35.dp,enabled=topic.isNotBlank()&&!state.busy)
                }
                Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
                    AksaraButton("Maklum balas baik",{ask("maklum balas baik: "+topic)},Modifier.weight(1f),height=35.dp,enabled=topic.isNotBlank()&&!state.busy)
                    AksaraButton("Maklum balas buruk",{ask("maklum balas buruk: "+topic)},Modifier.weight(1f),height=35.dp,enabled=topic.isNotBlank()&&!state.busy)
                }
                var confirmRollback by remember(topic){mutableStateOf(false)}
                AksaraButton(if(confirmRollback)"Sahkan undur kemahiran" else "Undur kemahiran",{if(confirmRollback){ask("undur kemahiran: "+topic);confirmRollback=false}else confirmRollback=true},Modifier.fillMaxWidth(),height=35.dp,enabled=topic.isNotBlank()&&!state.busy)
                var correction by rememberSaveable{mutableStateOf("")}
                IntelligenceInput(correction,{correction=it.take(500)},"Pembetulan prosedur")
                AksaraButton("Cadang pembetulan",{ask("pembetulan pengalaman: "+topic+" => "+correction)},Modifier.fillMaxWidth(),height=35.dp,enabled=topic.isNotBlank()&&correction.isNotBlank()&&!state.busy)
            }
        }
        "Knowledge Intelligence"->{
            if(!state.memoryEnabled)IntelligenceNote("Memori OFF.") else{
                val links=remember(state.archive,state.messages){P3Intelligence.topicLinks((state.archive+state.messages).distinctBy{it.id}.takeLast(300))}
                links.take(12).forEach{IntelligenceFact(it.first+" + "+it.second,it.mentions.toString()+" sebutan")}
                if(links.isEmpty())IntelligenceNote("Belum ada hubungan topik yang dikesan.")
                IntelligenceNote("Hubungan co-occurrence, bukan fakta yang disahkan.")
                AksaraButton("Peta pengetahuan",{ask("peta pengetahuan")},Modifier.fillMaxWidth(),height=35.dp,enabled=!state.busy)
                AksaraButton("Masa fakta",{ask("masa fakta")},Modifier.fillMaxWidth(),height=35.dp,enabled=!state.busy)
            }
        }
        "Identity & Personality"->{
            IntelligenceNote(NativeIdentity.answer("Siapa kau?").orEmpty())
            IntelligenceFact("Provider respons terakhir",state.lastProvider.ifBlank{"Belum dilaporkan"})
            IntelligenceFact("Model sebenar",state.lastModel.ifBlank{"Belum dilaporkan"})
            var tested by remember{mutableStateOf(false)}
            AksaraButton("Uji kontrak identiti setempat",{tested=true},Modifier.fillMaxWidth(),height=35.dp)
            if(tested)listOf("Siapa kau?","Sape ko?","Siapa aku?","Model apa kau guna sekarang?").forEach{q->
                val expected=q in listOf("Siapa kau?","Sape ko?")
                IntelligenceFact(q,if((NativeIdentity.answer(q)!=null)==expected)"LULUS" else "GAGAL")
            }
            IntelligenceNote("Kontrak identiti setempat tidak membuktikan persona semua provider cloud. Ujian respons merentas provider masih diperlukan.")
        }
        "Evidence Intelligence"->{
            IntelligenceFact("Tahap bukti terakhir",state.lastEvidenceLevel)
            IntelligenceFact("Carian terakhir",state.lastResearchStatus.ifBlank{"Belum dilaporkan"})
            IntelligenceFact("Semakan model",state.lastReviewApplied?.toString()?:"Belum dilaporkan")
            state.nativeTrace?.audit?.filterKeys{it.contains("Claim",true)||it.contains("Evidence",true)||it.contains("Quote",true)||it.contains("Conflict",true)}?.forEach{(k,v)->IntelligenceFact(k,v)}
            AksaraButton("Graf bukti tersimpan",{ask("graf bukti")},Modifier.fillMaxWidth(),height=35.dp,enabled=state.memoryEnabled&&!state.busy)
            IntelligenceNote("Padanan petikan dan konflik calon bukan pengesahan fakta bebas.")
        }
        "Intelligence Benchmark"->{
            var checks by remember{mutableStateOf<List<Pair<String,Boolean>>>(emptyList())}
            AksaraButton("Jalankan ujian setempat",{checks=NativeEvolution.benchmark()},Modifier.fillMaxWidth(),height=36.dp)
            checks.forEach{(k,v)->IntelligenceFact(k,if(v)"LULUS" else "GAGAL")}
            if(checks.isNotEmpty())IntelligenceFact("Kontrak",checks.count{it.second}.toString()+"/"+checks.size)
            AksaraButton("Benchmark model cloud",{ask("benchmark model")},Modifier.fillMaxWidth(),height=36.dp,enabled=!state.busy)
            IntelligenceNote("Ujian cloud sedia ada menggunakan Gemini; ujian setempat ialah kontrak logik, bukan ujian IQ atau semua provider.")
        }
        "Evolution Analytics"->{
            val feedback=remember(context){NativeQualityFeedback(context)}
            var rows by remember{mutableStateOf(feedback.rows())}
            val last=state.nativeTrace
            if(last!=null&&last.outcome=="done"&&last.requestId.isNotBlank()&&last.provider in setOf("gemini","groq","workers_ai","openrouter")){
                Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
                    AksaraButton("Jawapan baik",{rows=feedback.record(last,true)},Modifier.weight(1f),height=35.dp)
                    AksaraButton("Perlu baiki",{rows=feedback.record(last,false)},Modifier.weight(1f),height=35.dp)
                }
            }
            rows.groupBy{it.version}.entries.toList().takeLast(10).forEach{(v,samples)->IntelligenceFact("Build "+v,samples.count{it.good}.toString()+"/"+samples.size+" baik")}
            rows.groupBy{it.provider+" · "+it.model+" · "+it.task}.entries.toList().takeLast(12).forEach{(k,samples)->IntelligenceFact(k,samples.count{it.good}.toString()+"/"+samples.size+" baik")}
            if(rows.isEmpty())IntelligenceNote("Belum ada undian pengguna.")
            if(state.memoryEnabled){
                IntelligenceFact("Refleksi",m.reviews.toString());IntelligenceFact("Evolusi / rollback",m.evolutions.toString()+" / "+m.rollbacks)
                IntelligenceFact("Gagal / jurang bukti (24 jam)",m.samples.count{it.failed}.toString()+" / "+m.samples.count{it.gap})
                m.events.forEach{IntelligenceNote(it)}
                NativeEvolution.recommendations(m).forEach{IntelligenceNote(it)}
            }
            IntelligenceNote("Undian pemilik, bukan skor kebenaran. Versi lama tanpa metadata dilabel unknown. Tiada routing automatik berdasarkan sampel kecil.")
            var confirm by remember{mutableStateOf(false)}
            AksaraButton(if(confirm)"Sahkan padam penilaian" else "Padam penilaian",{if(confirm){feedback.clear();rows=emptyList();confirm=false}else confirm=true},Modifier.fillMaxWidth(),height=34.dp,enabled=rows.isNotEmpty())
        }
    }
}
@Composable private fun IntelligenceNote(value:String)=AksaraText(value,size=11f,line=16f,color=AksaraColors.muted)
@Composable private fun IntelligenceFact(k:String,v:String){
    Column(Modifier.fillMaxWidth().padding(vertical=3.dp)){
        AksaraText(k,size=10f,color=AksaraColors.muted)
        AksaraText(v,size=12f,line=17f)
    }
}
@Composable private fun IntelligenceInput(value:String,onChange:(String)->Unit,hint:String){
    AksaraGlassSurface(Modifier.fillMaxWidth(),radius=10.dp){
        Column(Modifier.padding(9.dp)){
            AksaraText(hint,size=10f,color=AksaraColors.muted)
            BasicTextField(value,onChange,Modifier.fillMaxWidth(),textStyle=AksaraTypography.style(12f,17f),cursorBrush=androidx.compose.ui.graphics.SolidColor(AksaraColors.gold),singleLine=true)
        }
    }
}
