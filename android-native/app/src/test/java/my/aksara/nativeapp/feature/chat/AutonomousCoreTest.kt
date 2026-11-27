package my.aksara.nativeapp.feature.chat

import org.junit.Assert.*
import org.junit.Test

class AutonomousCoreTest{
    @Test fun explicitAgentConsent(){
        assertTrue(runCatching{AutonomousCore.parse("/autonomous hermes: buat laporan")}.isFailure)
        assertEquals(AutonomousCore.Agent.HERMES,AutonomousCore.parse("/autonomous run hermes: buat laporan").agent)
        assertEquals(AutonomousCore.Agent.OPENCODE,AutonomousCore.parse("/autonomous run opencode: tulis pelan").agent)
        assertFalse(AutonomousCore.isRequest("Cara buat PDF"))
    }
    @Test fun typedModelPlan(){
        assertEquals(AutonomousCore.Kind.PDF,AutonomousCore.parsePlan("{\"kind\":\"PDF\"}","topic").kind)
        assertTrue(runCatching{AutonomousCore.parsePlan("{\"kind\":\"PDF\",\"agent\":\"HERMES\"}","topic")}.isFailure)
        assertTrue(runCatching{AutonomousCore.parsePlan("{\"kind\":\"SHELL\"}","topic")}.isFailure)
        assertEquals(AutonomousCore.Agent.GATEWAY,AutonomousCore.parse("Buat PDF tentang Aksara").agent)
    }
}
