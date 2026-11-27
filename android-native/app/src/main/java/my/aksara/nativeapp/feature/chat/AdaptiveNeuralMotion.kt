package my.aksara.nativeapp.feature.chat

import android.animation.ValueAnimator
import android.os.Build
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import my.aksara.nativeapp.core.design.*
import kotlin.math.*

/** Runtime evidence only. The final provider is not a live routing event. */
internal object AdaptiveMotionEvidence {
    fun confirmedProvider(state: ChatState): String? =
        ProviderIdentity.normalize(if(state.busy) state.nativeTrace?.takeIf{it.outcome=="done"}?.provider else state.lastProvider)
            ?.takeIf{it in ProviderConnectionStatus.expected}
    fun activity(state: ChatState): String = when {
        state.providerRefreshing -> "Checking providers"
        state.busy -> ChatResponseLifecycle.label(state.responsePhase).ifBlank{"Processing request"}
        else -> "Adaptive routing · Auto"
    }
}

@Composable
internal fun AdaptiveNeuralOverview(state: ChatState, statuses: Map<String,String>,
    gatewayLabel: String, connectionStatus: String) {
    val confirmed = AdaptiveMotionEvidence.confirmedProvider(state)
    val active = state.busy || state.providerRefreshing
    val phase = iconPhase(true, if(state.providerRefreshing) 820 else if(state.busy) 650 else 1800)
    val pulse = remember { Animatable(0f) }
    var previousCompleted by remember { mutableIntStateOf(state.completedRequests) }
    LaunchedEffect(state.completedRequests) {
        val completed = state.completedRequests > previousCompleted
        previousCompleted = state.completedRequests
        if(completed && confirmed != null && (Build.VERSION.SDK_INT < 26 || ValueAnimator.areAnimatorsEnabled())) {
            pulse.snapTo(1f)
            pulse.animateTo(0f, tween(420))
        }
    }
    val colors = ProviderConnectionStatus.expected.map{ProviderStatusPalette.color(statuses[it].orEmpty())}
    AksaraGlassSurface(Modifier.fillMaxWidth().height(64.dp),radius=13.dp,blur=4.dp) {
        Row(Modifier.fillMaxSize().padding(horizontal=7.dp),verticalAlignment=Alignment.CenterVertically,
            horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            Canvas(Modifier.size(61.dp)) {
                val gold = AksaraColors.gold
                val u = size.minDimension
                val p = phase.value
                val radius = u*.38f
                val resultPulse = pulse.value
                val ids = ProviderConnectionStatus.expected
                for(i in ids.indices) {
                    val a = i*2*Math.PI/ids.size-Math.PI/2
                    val node = Offset(center.x+radius*cos(a).toFloat(),center.y+radius*sin(a).toFloat())
                    val selected = confirmed==ids[i]
                    val sweep = if(state.providerRefreshing) (p+i.toFloat()/ids.size)%1f else 0f
                    drawLine(gold.copy(alpha=if(selected) .85f else .22f),center,node,
                        strokeWidth=u*(if(selected) .023f else .012f))
                    if(state.providerRefreshing) {
                        val dot = center+(node-center)*sweep
                        drawCircle(gold.copy(alpha=.55f),u*.025f,dot)
                    }
                    if(selected) drawCircle(gold.copy(alpha=.2f+.32f*resultPulse),u*.084f,node)
                    drawCircle(colors[i],u*.037f,node)
                }
                val ring = u*(.16f+.08f*p)
                drawCircle(gold.copy(alpha=(if(active) .62f else .25f)*(1f-p)),ring,center,style=Stroke(width=u*.015f))
                if(resultPulse>0f) drawCircle(gold.copy(alpha=resultPulse*.75f),u*(.17f+.15f*(1f-resultPulse)),center,style=Stroke(width=u*.024f))
                drawCircle(gold.copy(alpha=.17f),u*.14f,center)
                drawCircle(gold,u*.065f,center)
            }
            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(2.dp)){
                AksaraText(AdaptiveMotionEvidence.activity(state),size=10f,line=12f,weight=650,color=AksaraColors.gold)
                AksaraText(gatewayLabel,size=9f,line=11f,color=AksaraColors.muted)
                if(confirmed!=null) AksaraText((if(state.busy) "Confirmed · " else "Last reply · ")+(ProviderIdentity.of(confirmed)?.name?:confirmed),size=9f,line=11f,color=AksaraColors.muted)
            }
            Column(horizontalAlignment=Alignment.End,verticalArrangement=Arrangement.spacedBy(3.dp)){
                AksaraText(connectionStatus,size=10f,line=12f,weight=650,color=ProviderStatusPalette.color(connectionStatus))
                AksaraText("${statuses.values.count{it.equals("online",true)}} Online",size=9f,line=11f,color=ProviderStatusPalette.online)
                AksaraText("${statuses.values.count{it.equals("ready",true)}} Ready",size=9f,line=11f,color=ProviderStatusPalette.ready)
            }
        }
    }
}

@Composable
internal fun AdaptiveProviderGlyph(id: String, status: String, refreshing: Boolean,
    lastProvider: String, busy: Boolean, modifier: Modifier) {
    val selected = !busy && ProviderIdentity.normalize(lastProvider)==id
    // During a probe the ring is neutral gold, not a claimed successful response.
    val phase = iconPhase(refreshing, 820)
    Box(modifier) {
        Canvas(Modifier.fillMaxSize()) {
            if(refreshing || selected) {
                val p = phase.value
                val color = if(refreshing) AksaraColors.gold else ProviderStatusPalette.color(status)
                drawCircle(color.copy(alpha=if(refreshing) .10f+.22f*(1f-p) else .21f),size.minDimension*.49f)
                if(refreshing) drawArc(color.copy(alpha=.8f),p*360f,105f,false,style=Stroke(width=size.minDimension*.055f))
            }
        }
        AksaraIcon(ProviderIdentity.of(id)?.icon?:"network",Modifier.align(Alignment.Center).size(13.dp),AksaraColors.gold)
    }
}
