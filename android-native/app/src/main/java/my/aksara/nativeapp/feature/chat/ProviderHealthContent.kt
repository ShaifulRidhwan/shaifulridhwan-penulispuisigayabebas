package my.aksara.nativeapp.feature.chat

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import my.aksara.nativeapp.core.design.*
import java.text.DateFormat
import java.util.Date

/** Fixed-height overview and paged details. No vertical scroll or inference probes. */
@Composable internal fun ProviderHealthContent(
    state:ChatState,onRefresh:()->Unit,modifier:Modifier=Modifier,
    expandedId:String,onExpandedChange:(String)->Unit
){
    val snapshot=state.providerHealth
    val backend=state.providers.firstOrNull{it.first=="backend"}?.second
    val status=ProviderConnectionStatus.label(state.providers)
    var page by remember(expandedId){mutableIntStateOf(0)}
    Column(modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(5.dp)){
        Spacer(Modifier.height(4.dp))
        if(expandedId.isBlank()){
            AksaraGlassSurface(Modifier.fillMaxWidth(),radius=15.dp,blur=8.dp){
                Row(Modifier.padding(10.dp),verticalAlignment=Alignment.CenterVertically){
                    Column(Modifier.weight(1f)){
                        AksaraText("MULTI A.I.",size=12f,weight=700)
                        AksaraText(backend?:("Gateway · "+(snapshot?.checkedAt?.let{DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(it))}?:"Belum disemak")),size=9f,color=AksaraColors.muted)
                    }
                    AksaraText(status,size=12f,weight=650,color=ProviderStatusPalette.color(status))
                }
            }
            Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
                listOf((snapshot?.connectedCount?:0).toString() to "Online",(snapshot?.readyCount?:0).toString() to "Ready",(snapshot?.remainingCount?:0).toString() to "Lain-lain").forEach{(value,label)->
                    AksaraGlassSurface(Modifier.weight(1f).height(42.dp),radius=10.dp){Column(Modifier.align(Alignment.Center),horizontalAlignment=Alignment.CenterHorizontally){AksaraText(value,size=14f,weight=700);AksaraText(label,size=9f,color=AksaraColors.muted)}}
                }
            }
            ProviderConnectionStatus.expected.forEach{id->
                val detail=snapshot?.providers?.firstOrNull{it.id==id}
                val name=detail?.name?:when(id){"gemini"->"Google Gemini";"groq"->"Groq";"workers_ai"->"Cloudflare Workers AI";else->"OpenRouter"}
                val normalized=state.providers.firstOrNull{it.first==id}?.second?:"Unverified"
                AksaraGlassSurface(Modifier.fillMaxWidth().weight(1f).clickable{onExpandedChange(id)},radius=12.dp,blur=6.dp){
                    Row(Modifier.fillMaxSize().padding(horizontal=9.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(7.dp)){
                        AksaraIcon(ProviderIdentity.of(id)?.icon?:"network",Modifier.size(17.dp),AksaraColors.gold)
                        Column(Modifier.weight(1f)){
                            AksaraText(name,size=11f,weight=650)
                            AksaraText(listOfNotNull(detail?.http?.let{"HTTP $it"},detail?.latencyMs?.let{"$it ms"}).joinToString(" · ").ifBlank{"Butiran sambungan"},size=9f,color=AksaraColors.muted)
                        }
                        AksaraText(healthLabel(normalized),size=9.5f,color=ProviderStatusPalette.color(normalized),weight=600)
                        AksaraText("›",size=16f,color=AksaraColors.gold)
                    }
                }
            }
            AksaraText("Ready ≠ inferens disahkan. Refresh tidak menggunakan kuota inferens.",size=9f,line=12f,color=AksaraColors.muted)
        }else{
            val detail=snapshot?.providers?.firstOrNull{it.id==expandedId}
            val rows=buildList<Pair<String,String>>{
                if(detail==null)add("Status" to (backend?:"Belum disahkan"))
                else{
                    add("Status" to healthLabel(state.providers.firstOrNull{it.first==expandedId}?.second?:detail.status))
                    if(detail.model.isNotBlank())add("Model" to detail.model)
                    detail.http?.let{add("HTTP" to it.toString())}
                    detail.latencyMs?.let{add("Latensi" to "$it ms")}
                    if(detail.reason.isNotBlank())add("Sebab" to detail.reason)
                    snapshot?.runtime?.firstOrNull{it.id==expandedId}?.let{r->
                        add("Inferens" to (r.successes.toString()+" berjaya · "+r.failures+" gagal"))
                        r.cooldownSeconds?.takeIf{it>0}?.let{add("Cooldown" to "$it saat")}
                    }
                    detail.slots.forEach{slot->add("Gemini "+slot.slot to (healthLabel(slot.status)+listOfNotNull(slot.http?.let{"HTTP $it"},slot.reason.takeIf{it.isNotBlank()}).joinToString(" · ",prefix=" · ")))}
                    if(expandedId=="openrouter"){
                        add("Katalog" to ((snapshot?.catalogTotal?:0).toString()+" model disenaraikan · "+snapshot?.catalogStatus.orEmpty()))
                        snapshot?.catalogModels.orEmpty().forEach{add("Listed" to it)}
                    }
                }
            }
            val pages=maxOf(1,(rows.size+4)/5)
            val current=page.coerceIn(0,pages-1)
            Row(verticalAlignment=Alignment.CenterVertically){
                AksaraButton("‹ Kembali",{onExpandedChange("")},Modifier.width(100.dp),height=34.dp,size=10f)
                AksaraText(detail?.name?:expandedId,Modifier.weight(1f).padding(start=8.dp),size=13f,weight=650)
            }
            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(5.dp)){
                rows.drop(current*5).take(5).forEach{(k,v)->
                    AksaraGlassSurface(Modifier.fillMaxWidth().weight(1f),radius=12.dp){
                        Column(Modifier.fillMaxSize().padding(7.dp),verticalArrangement=Arrangement.Center){
                            AksaraText(k,size=10f,color=AksaraColors.gold)
                            AksaraText(v.take(150),size=10f,line=13f)
                        }
                    }
                }
            }
            Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(6.dp)){
                AksaraButton("‹",{page=current-1},Modifier.weight(1f),height=33.dp,enabled=current>0)
                AksaraText((current+1).toString()+"/"+pages,size=11f)
                AksaraButton("›",{page=current+1},Modifier.weight(1f),height=33.dp,enabled=current+1<pages)
            }
        }
        AksaraButton("Segar Semula",onRefresh,Modifier.fillMaxWidth(),height=38.dp,radius=12.dp)
    }
}
private fun healthLabel(value:String):String=when(value.lowercase()){
    "online","connected"->"Connected"
    "ready"->"Ready"
    "rate limited"->"Rate Limited"
    "offline","off","unavailable","misconfigured"->"Unavailable"
    "degraded"->"Degraded"
    else->"Unverified"
}
