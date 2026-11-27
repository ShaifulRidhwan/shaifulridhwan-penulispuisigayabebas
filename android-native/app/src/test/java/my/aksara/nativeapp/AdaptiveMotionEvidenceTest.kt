package my.aksara.nativeapp

import my.aksara.nativeapp.feature.chat.*
import org.junit.Assert.*
import org.junit.Test

class AdaptiveMotionEvidenceTest {
    @Test fun previousProviderDoesNotBecomeLiveRoute() {
        assertNull(AdaptiveMotionEvidence.confirmedProvider(ChatState(busy=true,lastProvider="gemini")))
        assertEquals("gemini",AdaptiveMotionEvidence.confirmedProvider(ChatState(lastProvider="gemini")))
        assertNull(AdaptiveMotionEvidence.confirmedProvider(ChatState(lastProvider="aksara_local")))
    }
    @Test fun refreshAndProcessingReflectActualState() {
        assertEquals("Checking providers",AdaptiveMotionEvidence.activity(ChatState(providerRefreshing=true)))
        assertEquals("Menjana respons",AdaptiveMotionEvidence.activity(ChatState(busy=true,responsePhase="streaming")))
        assertEquals("Adaptive routing · Auto",AdaptiveMotionEvidence.activity(ChatState()))
    }
}
