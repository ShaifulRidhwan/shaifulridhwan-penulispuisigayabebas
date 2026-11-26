package my.aksara.nativeapp.feature.chat
import my.aksara.nativeapp.core.network.NativeSkillRegistryV9
import org.junit.Assert.*
import org.junit.Test
class NativeSkillRegistryV9Test {
 @Test fun catalogue(){val a=NativeSkillRegistryV9.all;assertEquals(100,a.size);assertEquals(100,a.map{it.id}.toSet().size);assertEquals(10,a.groupBy{it.domain}.size);assertTrue(a.groupBy{it.domain}.values.all{it.size==10});assertTrue(a.all{it.guide.isNotBlank()&&it.aliases.isNotEmpty()})}
 @Test fun routeBounded(){val r=NativeSkillRegistryV9.route("debug build merah gcc python logcat ram statistik");assertTrue(r.size in 1..4);assertEquals(r,NativeSkillRegistryV9.route("debug build merah gcc python logcat ram statistik"));assertTrue(NativeSkillRegistryV9.route("debug").any{it.id=="s023"});assertTrue(NativeSkillRegistryV9.route("bateri").any{it.id=="s042"});assertTrue(NativeSkillRegistryV9.route("bonjour").isEmpty())}
 @Test fun attachments(){assertTrue(NativeSkillRegistryV9.route("tolong",document=true).any{it.id=="s073"});assertTrue(NativeSkillRegistryV9.route("tolong",media=true).any{it.id=="s071"})}
 @Test fun allNamedSkillsRoutable(){NativeSkillRegistryV9.all.forEach{skill->assertTrue(skill.title,NativeSkillRegistryV9.route(skill.title).any{it.id==skill.id})}}
 @Test fun externalCatalogue(){val a=NativeSkillRegistryV9.catalogue;assertEquals(150,a.size);assertEquals(150,a.map{it.id}.toSet().size);assertEquals(40,a.count{it.id.startsWith("nv")});assertEquals(10,a.count{it.id.startsWith("hm")});a.filter{it.id.startsWith("nv")||it.id.startsWith("hm")}.forEach{skill->assertTrue(skill.title,NativeSkillRegistryV9.route(skill.title).any{it.id==skill.id})}}
 @Test fun localFacts(){assertTrue(NativeSkillRegistryV9.answer("Apa itu Aksara Intelligence V9?")!!.contains("100"));assertNull(NativeSkillRegistryV9.answer("Jalankan gcc"))}
}
