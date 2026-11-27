package my.aksara.nativeapp.feature.chat

import org.junit.Assert.*
import org.junit.Test

class AutonomousVideoTest{
    @Test fun explicitPromoOnly(){
        assertTrue(AutonomousVideo.matches("Buat video promosi Aksara A.I. berdurasi 20 saat, tema emas dan hitam, resolusi 1080p."))
        assertTrue(AutonomousVideo.matches("buat video promo tentang aksara ai 10 saat"))
        assertFalse(AutonomousVideo.matches("Jangan buat video promosi Aksara AI"))
        assertFalse(AutonomousVideo.matches("Cara buat video promosi Aksara AI"))
        assertFalse(AutonomousVideo.matches("buat prompt video promosi Aksara AI"))
    }
    @Test fun boundedSpec(){
        assertEquals(AutonomousVideo.Spec(20,1920,1080),AutonomousVideo.spec("Buat video promosi Aksara A.I. 20 saat"))
        assertEquals(AutonomousVideo.Spec(10,1280,720),AutonomousVideo.spec("buat video promo aksara ai 10 saat 720p"))
        assertTrue(runCatching{AutonomousVideo.spec("buat video promo aksara ai 90 saat")}.isFailure)
        assertTrue(runCatching{AutonomousVideo.spec("buat video promo aksara ai 4k")}.isFailure)
    }
}
