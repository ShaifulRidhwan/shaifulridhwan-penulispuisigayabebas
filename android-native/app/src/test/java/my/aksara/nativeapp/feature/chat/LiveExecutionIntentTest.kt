package my.aksara.nativeapp.feature.chat

import org.junit.Assert.*
import org.junit.Test

class LiveExecutionIntentTest {
    @Test fun narrowAgentAliases(){
        assertEquals("status peranti dan status linux",LiveExecutionIntent.agentObjective("Audit peranti aku dan Linux"))
        assertNull(LiveExecutionIntent.agentObjective("Audit peranti dan padam fail"))
        assertNull(LiveExecutionIntent.agentObjective("Tulis puisi tentang Linux"))
    }
    @Test fun explicitNaturalStudio(){
        assertEquals("jana imej: bulan emas",LiveExecutionIntent.nativeQuestion("hasilkan imej tentang bulan emas"))
        assertEquals("Bagaimana jana imej?",LiveExecutionIntent.nativeQuestion("Bagaimana jana imej?"))
    }
    @Test fun localRecallNeverEscalates(){
        assertEquals("ingat sesi lama: projek Linux",LiveExecutionIntent.memoryQuestion("ingat semula tentang projek Linux"))
        assertEquals("rujuk sesi lama: projek Linux",LiveExecutionIntent.memoryQuestion("rujuk sesi lama: projek Linux"))
    }
    @Test fun lifecycleLabel(){
        assertEquals("Mencari ingatan sesi setempat",ChatResponseLifecycle.label("recall"))
        assertEquals("",ChatResponseLifecycle.label("unknown"))
    }
}
