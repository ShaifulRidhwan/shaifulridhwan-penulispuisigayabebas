package my.aksara.nativeapp

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import my.aksara.nativeapp.feature.chat.*
import org.junit.Rule
import org.junit.Test

class P3P4SettingsUiTest {
    @get:Rule val compose=createAndroidComposeRule<VisualTestActivity>()
    @Test fun compactHubUsesSharedModalAndOnlyFourDestinations(){
        compose.setContent { AksaraScreen(ChatState(loaded=true),initialOverlay="portal") }
        compose.onNodeWithTag("aksara-glass-modal").assertExists()
        listOf("Laman Utama","Novel • Perpustakaan","Studio • Jana Imej","Game").forEach {
            compose.onNodeWithText(it).assertExists()
        }
        compose.onNodeWithText("Media Engine").assertDoesNotExist()
        compose.onNodeWithText("Game").performClick()
        compose.onNodeWithText("Game • Chess").assertExists()
    }
    @Test fun compactDirectoryAndProgressiveDetails(){
        compose.setContent { AksaraScreen(ChatState(loaded=true,memoryEnabled=true),initialOverlay="settings") }
        val groups=listOf("Kecerdasan & Model","Chat & Lampiran","Voice & Audio","Memori & Privasi","Tentang Aksara","Advanced Settings")
        groups.forEach { compose.onNodeWithText(it).assertExists() }
        compose.onNodeWithText("Model Capability Registry").assertDoesNotExist()
        compose.onNodeWithText("Voice & Audio").performClick()
        compose.onNodeWithText("Buka Voice & pilih peranti").assertExists()
        compose.onNodeWithText("‹").performClick()
        compose.onNodeWithText("Aksara Intelligence").performClick()
        compose.onNodeWithText("Continuous Learning").performClick()
        compose.onNodeWithText("Learning activity").assertExists()
        compose.onNodeWithText("Learning audit · 8 peristiwa terakhir").assertExists()
    }
}
