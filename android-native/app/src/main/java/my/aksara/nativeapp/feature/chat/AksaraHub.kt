package my.aksara.nativeapp.feature.chat

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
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
    HubTool("Aksara Linux","Alpine terminal","terminal","linux-page")
)
@Composable
internal fun AksaraHubUtilities(onNavigate:(String)->Unit){
    AksaraText("UTILITI & KECERDASAN",size=10f,weight=650,color=AksaraColors.gold,tracking=1f)
    Spacer(Modifier.height(9.dp))
    Column(verticalArrangement=Arrangement.spacedBy(8.dp)){
        tools.chunked(2).forEach{row->
            Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                row.forEach{tool->
                    AksaraGlassSurface(Modifier.weight(1f).height(94.dp).clickable{onNavigate(tool.route)},radius=15.dp,blur=5.dp){
                        Column(Modifier.fillMaxSize().padding(10.dp),verticalArrangement=Arrangement.Center,horizontalAlignment=Alignment.CenterHorizontally){
                            AksaraIcon(tool.icon,Modifier.size(24.dp),AksaraColors.gold)
                            Spacer(Modifier.height(6.dp))
                            AksaraText(tool.title,size=12f,weight=650,line=15f)
                            AksaraText(tool.description,size=9.5f,line=13f,color=AksaraColors.muted)
                        }
                    }
                }
                if(row.size==1)Spacer(Modifier.weight(1f))
            }
        }
    }
}

/** One independently navigable page per native capability. Header is fixed;
 * scrollable tool content never expands the Settings directory. */
@Composable
internal fun AksaraUtilityPage(route:String,state:ChatState,onBack:()->Unit,onClose:()->Unit){
    val tool=tools.firstOrNull{it.route==route}?:return
    Box(Modifier.fillMaxSize().background(Color(6,10,17,205)).safeDrawingPadding().padding(9.dp)){
        AksaraGlassSurface(Modifier.fillMaxSize(),radius=20.dp,blur=8.dp,border=AksaraModalStyle.border){
            Column(Modifier.fillMaxSize().padding(14.dp)){
                Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
                    AksaraButton("‹",onBack,Modifier.width(42.dp),height=42.dp,size=23f)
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
                        when(route){
                            "explorer"->AksaraExplorer()
                            "monitor"->AksaraSystemMonitor(state)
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
