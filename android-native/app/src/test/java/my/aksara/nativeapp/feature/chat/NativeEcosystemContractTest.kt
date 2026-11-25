package my.aksara.nativeapp.feature.chat
import my.aksara.nativeapp.core.storage.Message
import my.aksara.nativeapp.core.network.NativeRequestPolicy
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class NativeEcosystemContractTest{
 @Test fun episodeOnlyReturnsCompletedRelevantOlderSessions(){
  val rows=listOf(Message("a","user","Kotlin coroutine"),Message("b","assistant","Structured concurrency"),Message("c","user","Kotlin current"),Message("d","assistant","Current"))
  val hits=NativeEpisodicMemory.retrieve(rows,listOf("a","c"),setOf("c"),"Kotlin")
  assertEquals(1,hits.size);assertEquals("Kotlin coroutine",hits.first().user)
  assertNull(NativeEpisodicMemory.request("Kotlin"))
  assertFalse(NativeEpisodicMemory.request("ingat sesi lama: Kotlin")!!.cloud)
  assertTrue(NativeEpisodicMemory.request("rujuk sesi lama: Kotlin")!!.cloud)
 }
 @Test fun episodeNeverUsesOrdinaryFallback(){
  val p=NativeRequestPolicy.prepare(JSONObject().put("question","rujuk sesi lama: Kotlin").put("episodicContext","archive").put("contextFallback",true))
  val plan=p.getJSONObject("nativePlan")
  assertEquals(1,plan.getJSONArray("providers").length());assertEquals("gemini",plan.getJSONArray("providers").getString(0));assertFalse(plan.getBoolean("search"))
 }
 @Test fun commandBridgeOnlyOffersExpiringReadOnlyLiterals(){
  assertNull(NativeEcosystemBridge.prepare("rm -rf /",100))
  val p=NativeEcosystemBridge.prepare("kernel",100)!!
  assertEquals("uname -a",p.command);assertNull(NativeEcosystemBridge.take("disk",101))
  assertEquals("uname -a",NativeEcosystemBridge.take("kernel",101));assertNull(NativeEcosystemBridge.take("kernel",102))
  NativeEcosystemBridge.prepare("disk",100);assertNull(NativeEcosystemBridge.take("disk",120101))
 }
}
