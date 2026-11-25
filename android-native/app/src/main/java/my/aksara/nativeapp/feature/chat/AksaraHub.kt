package my.aksara.nativeapp.feature.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import my.aksara.nativeapp.core.design.*

private data class HubTool(val title:String,val description:String,val icon:String,val route:String)
private val tools=listOf(
    HubTool("Explorer","Workspace & fail","file-text","explorer"),
    HubTool("System Monitor","Runtime & resources","network","monitor"),
    HubTool("Deep Research","Kajian & sumber","research","research"),
    HubTool("Media Engine","FFmpeg","video","media"),
    HubTool("Aksara Linux","Alpine terminal","terminal","linux-observe"),
    HubTool("Game","Chess & Cahaya vs Gelap","crossed-swords","game-hub")
)
@Composable
internal fun AksaraHubUtilities(state:ChatState,onNavigate:(String)->Unit,modifier:Modifier=Modifier){
    val runtime by NativeRuntimeBus.state.collectAsState()
    Column(modifier,verticalArrangement=Arrangement.spacedBy(6.dp)){
        AksaraText("UTILITI & KECERDASAN",size=10f,weight=650,color=AksaraColors.gold,tracking=1f)
        tools.chunked(2).forEach{row->
            Row(Modifier.fillMaxWidth().weight(1f),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                row.forEach{tool->
                    AksaraGlassSurface(Modifier.weight(1f).fillMaxHeight().clickable{onNavigate(tool.route)},radius=15.dp,blur=5.dp){
                        BoxWithConstraints(Modifier.fillMaxSize().padding(5.dp),contentAlignment=Alignment.Center){
                            if(maxHeight<66.dp){
                                Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)){
                                    AksaraIcon(tool.icon,Modifier.size(18.dp),AksaraColors.gold)
                                    AksaraText(tool.title,size=11f,weight=650,line=13f)
                                }
                            }else{
                                Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center){
                                    AksaraIcon(tool.icon,Modifier.size(22.dp),AksaraColors.gold)
                                    Spacer(Modifier.height(4.dp))
                                    AksaraText(tool.title,size=12f,weight=650,line=15f)
                                    AksaraText(ObservatoryPolicy.summary(tool.route,state.executionTools,runtime),size=9f,line=12f,color=AksaraColors.muted)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** One independently navigable page per native capability. Header is fixed;
 * scrollable tool content never expands the Settings directory. */
@Composable
internal fun AksaraUtilityPage(route:String,state:ChatState,onBack:()->Unit,onClose:()->Unit,onNavigate:(String)->Unit){
    val tool=tools.firstOrNull{it.route==route}?:if(route=="studio-observe")HubTool("Studio Antara","Creative Intelligence","image",route)else return
    var workspace by remember(route){mutableStateOf(false)}
    androidx.activity.compose.BackHandler(workspace){workspace=false}
    Box(Modifier.fillMaxSize().background(Color(6,10,17,205)).safeDrawingPadding().padding(9.dp)){
        AksaraGlassSurface(Modifier.fillMaxSize(),radius=20.dp,blur=8.dp,border=AksaraModalStyle.border){
            Column(Modifier.fillMaxSize().padding(14.dp)){
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
                    AksaraButton("‹",{if(workspace)workspace=false else onBack()},Modifier.width(42.dp),height=42.dp,size=23f)
                    AksaraIcon(tool.icon,Modifier.size(23.dp),AksaraColors.gold)
                    Column(Modifier.weight(1f)){
                        AksaraText(tool.title,size=18f,weight=700,family=AksaraTypography.heading)
                        AksaraText("AKSARA HUB · "+tool.description,size=10f,color=AksaraColors.muted)
                    }
                    AksaraButton("×",onClose,Modifier.width(42.dp),height=42.dp,size=21f)
                }
                Spacer(Modifier.height(14.dp))
                key(route){
                    Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
                        if(!workspace){
                            AksaraModuleObservatory(route,state)
                            when(route){
                                "monitor"->AksaraSystemMonitor(state)
                                "linux-observe"->AksaraButton("Buka terminal",{onNavigate("linux-page")},Modifier.fillMaxWidth(),height=38.dp)
                                "studio-observe"->AksaraButton("Buka Studio",{onNavigate("studio")},Modifier.fillMaxWidth(),height=38.dp)
                                else->AksaraButton(when(route){"explorer"->"Buka workspace";"research"->"Buka ruang kajian";else->"Buka ruang media"},{workspace=true},Modifier.fillMaxWidth(),height=38.dp)
                            }
                        }else when(route){
                            "explorer"->AksaraExplorer()
                            "research"->AksaraDeepResearch()
                            "media"->AksaraMediaPanel()
                        }
                        Spacer(Modifier.height(12.dp))
                    }
                }
            }
        }
    }
}
