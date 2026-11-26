package my.aksara.nativeapp.feature.chat

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import my.aksara.nativeapp.core.design.*

/** Fixed glass viewport: no drag/fling. Explicit pages preserve access to long details. */
@Composable
internal fun AksaraModalPages(
    modifier: Modifier = Modifier,
    verticalArrangement: Arrangement.Vertical = Arrangement.Top,
    enabled: Boolean = true,
    content: @Composable ColumnScope.() -> Unit
) {
    if (!enabled) {
        Column(modifier, verticalArrangement=verticalArrangement, content=content)
        return
    }
    val scroll=rememberScrollState()
    val scope=rememberCoroutineScope()
    var viewport by remember { mutableStateOf(0) }
    val overflow=scroll.maxValue in 1 until Int.MAX_VALUE
    Column(modifier) {
        Column(Modifier.weight(1f).fillMaxWidth().onSizeChanged{viewport=it.height}
            .verticalScroll(scroll,enabled=false),verticalArrangement=verticalArrangement,content=content)
        if(overflow) {
            val step=(viewport-48).coerceAtLeast(1)
            val page=if(scroll.value==scroll.maxValue) ((scroll.maxValue.toLong()+step-1)/step+1).toInt() else scroll.value/step+1
            val total=((scroll.maxValue.toLong()+step-1)/step+1).toInt()
            Row(Modifier.fillMaxWidth().padding(top=5.dp),verticalAlignment=Alignment.CenterVertically,
                horizontalArrangement=Arrangement.spacedBy(8.dp)){
                AksaraButton("‹", {scope.launch{scroll.scrollTo((scroll.value-step).coerceAtLeast(0))}},
                    Modifier.width(42.dp),height=32.dp,enabled=scroll.value>0)
                AksaraText("Halaman "+page+" / "+total,Modifier.weight(1f),size=10f,color=AksaraColors.muted)
                AksaraButton("›", {scope.launch{scroll.scrollTo((scroll.value+step).coerceAtMost(scroll.maxValue))}},
                    Modifier.width(42.dp),height=32.dp,enabled=scroll.value<scroll.maxValue)
            }
        }
    }
}

/** Lazy history keeps large archives cheap and exposes only explicit page navigation. */
@Composable
internal fun AksaraFixedLazyPages(
    modifier: Modifier = Modifier,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    verticalArrangement: Arrangement.Vertical = Arrangement.Top,
    content: LazyListScope.() -> Unit
) {
    val list=rememberLazyListState()
    val scope=rememberCoroutineScope()
    Column(modifier) {
        LazyColumn(Modifier.weight(1f).fillMaxWidth(),state=list,userScrollEnabled=false,
            contentPadding=contentPadding,verticalArrangement=verticalArrangement,content=content)
        if(list.canScrollBackward||list.canScrollForward) {
            val first=list.firstVisibleItemIndex
            val step=(list.layoutInfo.visibleItemsInfo.size-1).coerceAtLeast(1)
            val total=list.layoutInfo.totalItemsCount
            Row(Modifier.fillMaxWidth().padding(top=5.dp),verticalAlignment=Alignment.CenterVertically,
                horizontalArrangement=Arrangement.spacedBy(8.dp)){
                AksaraButton("‹",{scope.launch{list.scrollToItem((first-step).coerceAtLeast(0))}},
                    Modifier.width(42.dp),height=32.dp,enabled=list.canScrollBackward)
                AksaraText("Rekod "+(first+1)+" / "+total,Modifier.weight(1f),size=10f,color=AksaraColors.muted)
                AksaraButton("›",{scope.launch{list.scrollToItem((first+step).coerceAtMost((total-1).coerceAtLeast(0)))}},
                    Modifier.width(42.dp),height=32.dp,enabled=list.canScrollForward)
            }
        }
    }
}
