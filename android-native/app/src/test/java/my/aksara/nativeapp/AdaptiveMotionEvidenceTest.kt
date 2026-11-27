package my.aksara.nativeapp

import my.aksara.nativeapp.feature.chat.*
import org.junit.Assert.*
import org.junit.Test
import kotlin.random.Random
import kotlin.math.*

class AdaptiveMotionEvidenceTest {
    @Test fun previousProviderDoesNotBecomeLiveRoute() {
        assertNull(AdaptiveMotionEvidence.confirmedProvider(ChatState(busy=true,lastProvider="gemini")))
        assertEquals("gemini",AdaptiveMotionEvidence.confirmedProvider(ChatState(lastProvider="gemini")))
        assertNull(AdaptiveMotionEvidence.confirmedProvider(ChatState(lastProvider="aksara_local")))
    }
    @Test fun refreshAndProcessingReflectActualState() {
        assertEquals("Checking providers",AdaptiveMotionEvidence.activity(ChatState(providerRefreshing=true)))
        assertEquals("Menjana respons",AdaptiveMotionEvidence.activity(ChatState(busy=true,responsePhase="streaming")))
        assertEquals("Routing Mode · Auto",AdaptiveMotionEvidence.activity(ChatState()))
    }
    @Test fun excursionSelectsOnlyOnlineAndAllowsMultipleNodes() {
        val statuses = mapOf("gemini" to "Ready", "groq" to "Online",
            "workers_ai" to "Unavailable", "nvidia" to "online", "openrouter" to "Online",
            "typhoon" to "Online", "unknown" to "Online")
        val online = AdaptiveOrbitMotion.onlineIds(statuses)
        assertEquals(setOf("groq","nvidia","openrouter","typhoon"),online.toSet())
        repeat(100) { seed ->
            val selected = AdaptiveOrbitMotion.select(online,Random(seed))
            assertTrue(selected.size in 2..4)
            assertEquals(selected.size,selected.toSet().size)
            assertTrue(selected.all { it in online })
        }
        assertTrue(AdaptiveOrbitMotion.select(emptyList(),Random(1)).isEmpty())
        assertEquals(listOf("groq"),AdaptiveOrbitMotion.select(listOf("groq"),Random(1)))
    }
    @Test fun excursionsRecoverAndStayInsideCanvas() {
        assertEquals(0f,AdaptiveOrbitMotion.excursion(.5f,-1),0f)
        for(index in 0..3) {
            assertEquals(0f,AdaptiveOrbitMotion.excursion(0f,index),0f)
            assertEquals(0f,AdaptiveOrbitMotion.excursion(1f,index),0f)
            assertTrue(AdaptiveOrbitMotion.excursion(index*.06f+.38f,index)>.99f)
        }
        for(x in listOf(54f,74f,94f)) for(degrees in 0..359) {
            val angle=degrees*Math.PI/180
            val dx=cos(angle).toFloat()
            val dy=sin(angle).toFloat()
            val radius=AdaptiveOrbitMotion.safeRadius(x,46f,160f,92f,dx,dy,8f)
            assertTrue(radius>=34.9f)
            assertTrue(x+radius*dx in 7.99f..152.01f)
            assertTrue(46f+radius*dy in 7.99f..84.01f)
        }
    }
}
