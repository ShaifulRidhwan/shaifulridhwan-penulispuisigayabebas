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
    @Test fun ordinaryMalayRequests(){
        assertEquals(AutonomousCore.Kind.VIDEO,AutonomousCore.parse("Aksara, buat video pasal Aksara AI 20 saat").kind)
        assertEquals(AutonomousCore.Kind.DOCX,AutonomousCore.parse("Aku nak buat dokumen Word tentang Aksara").kind)
        assertEquals(AutonomousCore.Kind.PDF,AutonomousCore.parse("Boleh kau buatkan PDF tentang Aksara").kind)
        assertEquals(AutonomousCore.Agent.AUTO,AutonomousCore.parse("Buatkan fail mengenai seni bina Aksara").agent)
        assertEquals(AutonomousCore.Agent.HERMES,AutonomousCore.parse("Guna Hermes untuk terangkan AI").agent)
        assertEquals(AutonomousCore.Agent.OPENCODE,AutonomousCore.parse("Jalankan OpenCode untuk rancang kalkulator").agent)
        val report=AutonomousCore.parse("Buat PDF tentang Aksara guna Hermes")
        assertEquals(AutonomousCore.Agent.HERMES,report.agent)
        assertEquals(AutonomousCore.Kind.PDF,report.kind)
        assertTrue(AutonomousCore.isStatus("Semak status Autonomous"))
        assertTrue(AutonomousCore.isRequest("Sambung tugasan autonomous 12345678-1234-1234-1234-123456789abc"))
    }
    @Test fun noImplicitExecution(){
        assertFalse(AutonomousCore.isRequest("Apa itu Hermes?"))
        assertFalse(AutonomousCore.isRequest("Macam mana nak buat PDF?"))
        assertFalse(AutonomousCore.isRequest("Jangan jalankan Hermes untuk tugas ini"))
        assertFalse(AutonomousCore.isRequest("Buat PDF tentang Aksara tanpa guna Hermes"))
        assertTrue(runCatching{AutonomousCore.parse("Buat video Aksara AI guna Hermes")}.isFailure)
    }
}
