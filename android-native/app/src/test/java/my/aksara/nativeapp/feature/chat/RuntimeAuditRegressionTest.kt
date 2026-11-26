package my.aksara.nativeapp.feature.chat

import org.junit.Assert.*
import org.junit.Test

class RuntimeAuditRegressionTest {
    @Test fun memoryOptOutClearsSkillMetricsWithoutErasingRuntimeHealth() {
        NativeRuntimeBus.reset()
        try {
            NativeRuntimeBus.publish("skill.v9.s001","selected",count=true)
            NativeRuntimeBus.publish("provider.health","ok",count=true)
            NativeRuntimeBus.clearSkillMetrics()
            val snapshot=NativeRuntimeBus.state.value
            assertFalse(snapshot.metrics.containsKey("skill.v9.s001"))
            assertFalse(snapshot.latest.containsKey("skill.v9.s001"))
            assertTrue(snapshot.recent.none{it.module.startsWith("skill.v9.")})
            assertEquals(1,snapshot.metrics["provider.health"]?.success)
        } finally { NativeRuntimeBus.reset() }
    }

    @Test fun streamFlushIsLosslessAndIdempotent() {
        val batches=mutableListOf<String>()
        val buffer=StreamDeltaBuffer{batches.add(it)}
        buffer.append("Aksara ")
        buffer.append("A.I.")
        buffer.flush()
        buffer.flush()
        buffer.append(" selesai")
        buffer.flush()
        assertEquals(listOf("Aksara A.I."," selesai"),batches)
    }
}
