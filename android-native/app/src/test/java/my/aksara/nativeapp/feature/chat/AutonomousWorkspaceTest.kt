package my.aksara.nativeapp.feature.chat

import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.util.zip.ZipFile

class AutonomousWorkspaceTest {
    private fun step(id:String,depends:List<String> = emptyList())=
        AutonomousWorkspace.Step(id,AutonomousWorkspace.Operation.REPORT,"Task "+id,depends)

    @Test fun dependencyOrderAndValidation(){
        val steps=listOf(step("finish",listOf("a","b")),step("a"),step("b",listOf("a")))
        val plan=AutonomousWorkspace.Plan("Project",steps)
        assertEquals(listOf("a"),AutonomousWorkspace.ready(plan.steps,emptySet()).map{it.id})
        assertEquals(listOf("b"),AutonomousWorkspace.ready(plan.steps,setOf("a")).map{it.id})
        assertEquals(listOf("finish"),AutonomousWorkspace.ready(plan.steps,setOf("a","b")).map{it.id})
        assertEquals(plan,AutonomousWorkspace.decode(plan.encode().toString()))
        assertTrue(runCatching{AutonomousWorkspace.Plan("cycle",listOf(step("a",listOf("b")),step("b",listOf("a"))))}.isFailure)
        assertTrue(runCatching{AutonomousWorkspace.Plan("missing",listOf(step("a",listOf("missing"))))}.isFailure)
        assertTrue(runCatching{AutonomousWorkspace.Plan("duplicate",listOf(step("a"),step("a")))}.isFailure)
        assertTrue(runCatching{step("../escape")}.isFailure)
        assertTrue(runCatching{AutonomousWorkspace.decode("""{"title":"x","steps":[{"id":"s1","operation":"SHELL","objective":"x"}]}""")}.isFailure)
        assertTrue(runCatching{AutonomousWorkspace.decode("""{"title":"x","steps":[{"id":"s1","operation":"REPORT","objective":"x","command":"rm"}]}""")}.isFailure)
    }

    @Test fun explicitRoutingAndLegacyCompatibility(){
        assertEquals(AutonomousCore.Agent.PROJECT,AutonomousCore.parse("/agent buat PDF dan PPTX tentang neuron").agent)
        assertEquals(AutonomousCore.Agent.PROJECT,AutonomousCore.parse("/agent kaji neuron dan buat PDF").agent)
        assertEquals(AutonomousCore.Agent.PROJECT_AGENT,AutonomousCore.parse("/agent bina aplikasi kalkulator dan uji fungsi").agent)
        assertEquals(AutonomousCore.Agent.PROJECT_AGENT,AutonomousCore.parse("/agent run project: bina projek Python").agent)
        assertEquals(AutonomousCore.Agent.PROJECT_TEAM,AutonomousCore.parse("/agent run team: bina kalkulator").agent)
        assertEquals(AutonomousCore.Agent.PROJECT_TEAM,AutonomousCore.parse("/agent bina aplikasi guna Hermes dan OpenCode").agent)
        assertEquals(AutonomousCore.Agent.MEDIA_AGENT,AutonomousCore.parse("/agent buat video neuron 3D dengan audio").agent)
        assertEquals(AutonomousCore.Agent.LOCAL,AutonomousCore.parse("/agent buat video kubus 3D 10 saat").agent)
        assertEquals(AutonomousCore.Kind.PDF,AutonomousCore.parse("/agent buat PDF tentang projek Aksara").kind)
        assertEquals(AutonomousCore.Kind.XLSX,AutonomousCore.parse("/agent buat Excel tentang inventori").kind)
        assertEquals(AutonomousCore.Kind.PPTX,AutonomousCore.parse("/agent buat PPTX tentang neuron").kind)
        assertEquals(AutonomousCore.Agent.PROJECT_RESUME,AutonomousCore.parse("/agent projectresume: 12345678-1234-1234-1234-123456789abc").agent)
        assertTrue(AutonomousCore.isStatus("/agent capabilities"))
        assertTrue(AutonomousCore.isStatus("/agent projects"))
        assertFalse(AutonomousCore.isRequest("bina aplikasi kalkulator"))
        assertTrue(runCatching{AutonomousCore.parse("/agent team: bina kalkulator")}.isFailure)
        assertTrue(runCatching{AutonomousCore.parse("/agent jangan buat projek")}.isFailure)
        assertTrue(runCatching{AutonomousCore.parsePlan("""{"kind":"ZIP"}""","x")}.isFailure)
    }

    @Test fun nativeSerializersProduceExpectedParts(){
        val dir=java.nio.file.Files.createTempDirectory("aksara-formats").toFile()
        try{
            val data="""{"rows":[["Item","Value"],["=formula",12],["x",true]]}"""
            val csv=File(dir,"data.csv")
            AutonomousExtraFormats.write(AutonomousCore.Kind.CSV,data,csv)
            assertTrue(csv.readText().contains("'=formula"))
            val xlsx=File(dir,"data.xlsx")
            AutonomousExtraFormats.write(AutonomousCore.Kind.XLSX,data,xlsx)
            ZipFile(xlsx).use{z->
                assertNotNull(z.getEntry("xl/workbook.xml"))
                val sheet=z.getInputStream(z.getEntry("xl/worksheets/sheet1.xml")).bufferedReader().use{it.readText()}
                assertTrue(sheet.contains("<v>12</v>"))
                assertTrue(sheet.contains("inlineStr"))
                assertFalse(sheet.contains("<f>"))
            }
            val pptx=File(dir,"slides.pptx")
            AutonomousExtraFormats.write(AutonomousCore.Kind.PPTX,"""{"slides":[{"title":"Neuron","bullets":["Signal"]},{"title":"Orbit","bullets":[]}]}""",pptx)
            ZipFile(pptx).use{z->
                assertNotNull(z.getEntry("ppt/presentation.xml"))
                assertNotNull(z.getEntry("ppt/slides/slide2.xml"))
                assertNotNull(z.getEntry("ppt/slideLayouts/slideLayout1.xml"))
                assertNotNull(z.getEntry("ppt/theme/theme1.xml"))
            }
            val html=File(dir,"page.html")
            AutonomousExtraFormats.write(AutonomousCore.Kind.HTML,"""{"title":"Test","sections":[{"heading":"A","body":"<script>x</script>"}]}""",html)
            assertFalse(html.readText().contains("<script>"))
            assertTrue(html.readText().contains("&lt;script&gt;"))
            val json=File(dir,"data.json")
            AutonomousExtraFormats.write(AutonomousCore.Kind.JSON,"""{"x":3}""",json)
            assertTrue(json.readText().contains("3"))
            assertTrue(runCatching{AutonomousExtraFormats.rows("""{"rows":[["x"],[1,2]]}""")}.isFailure)
            assertTrue(runCatching{AutonomousExtraFormats.write(AutonomousCore.Kind.JSON,"not json",json)}.isFailure)
        }finally{dir.deleteRecursively()}
    }

    @Test fun deliverableInventoryDoesNotAcceptSecretOrHiddenFiles(){
        listOf("demo.py","report.pdf","slides.pptx","data.xlsx","model.glb","sound.wav","animation.mp4","README.md","index.html").forEach{assertTrue(it,AutonomousAgentBundle.accepted(it))}
        listOf(".env",".gitignore","id_rsa","private_key.pem","credentials.json","api_token.txt","unknown.bin").forEach{assertFalse(it,AutonomousAgentBundle.accepted(it))}
    }
}
