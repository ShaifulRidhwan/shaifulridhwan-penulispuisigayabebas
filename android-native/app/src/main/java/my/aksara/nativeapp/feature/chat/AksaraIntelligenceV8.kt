package my.aksara.nativeapp.feature.chat

import org.json.JSONObject
import java.time.ZonedDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Trusted bundled project facts, not user memory or model-generated claims.
 * The same JSON is loaded by the server. Explicit simple module questions can
 * be answered locally, even when production Netlify is on an older release. */
internal object AksaraIntelligenceV8 {
    private val moduleIds=setOf("linux","explorer","monitor","research","media","today","voice","studio","chat","providers","privacy","design","chess")
    private val simple=Regex("^(?:apa (?:itu|fungsi|beza|perbezaan|maksud)|apakah (?:fungsi|perbezaan)|bezakan|bandingkan|terangkan|jelaskan|kenalkan|what is|difference between)\\b",RegexOption.IGNORE_CASE)
    private val exclusion=Regex("\\b(?:terkini|sekarang|status|versi|harga|ujian|benchmark|prestasi|kenapa|mengapa|bagaimana|cara|tutorial|kod|skrip|bina|buat|reka|lakonan|puisi|cerita|terjemah|sumber|web|internet|berapa|adakah|bolehkah|kelemahan|risiko|cadang|optimum|install|pasang)\\b",RegexOption.IGNORE_CASE)
    data class Entry(val id:String,val title:String,val facts:List<String>)
    fun entries(raw:String):List<Entry>{
        val root=JSONObject(raw)
        if(root.optInt("schema_version")!=1)return emptyList()
        val arr=root.optJSONArray("entries")?:return emptyList()
        return (0 until arr.length()).mapNotNull{i->
            val row=arr.optJSONObject(i)?:return@mapNotNull null
            val id=row.optString("id")
            val title=row.optString("title")
            val facts=row.optJSONArray("facts")?:return@mapNotNull null
            if(id !in moduleIds||title.isBlank())return@mapNotNull null
            Entry(id,title,(0 until minOf(facts.length(),5)).map{facts.optString(it).take(500)}.filter{it.isNotBlank()})
        }.filter{it.facts.isNotEmpty()}
    }
    fun matching(question:String,raw:String):List<Entry>{
        val q=LocalJourneyMatcher.normalize(question)
        return entries(raw).filter{entry->
            val name=LocalJourneyMatcher.normalize(entry.title)
            val short=when(entry.id){"monitor"->"system monitor";"research"->"deep research";"media"->"media engine";"explorer"->"aksara explorer";"linux"->"aksara linux";else->name}
            (" "+q+" ").contains(" "+name+" ")||(" "+q+" ").contains(" "+short+" ")
        }
    }
    fun answer(question:String,raw:String):String?{
        val q=question.trim()
        if(q.length>220||!simple.containsMatchIn(q)||exclusion.containsMatchIn(q)||q.contains("http",true))return null
        val hits=matching(q,raw)
        if(hits.isEmpty()||hits.size>3)return null
        val compare=Regex("\\b(?:beza|perbezaan|bezakan|bandingkan|difference)\\b",RegexOption.IGNORE_CASE).containsMatchIn(q)
        if(compare&&hits.size<2)return null
        // Only answer straightforward requests mentioning complete known names.
        var rest=LocalJourneyMatcher.normalize(q)
        hits.forEach{entry->
            rest=rest.replace(LocalJourneyMatcher.normalize(entry.title)," ")
            if(entry.id=="monitor")rest=rest.replace("system monitor"," ")
            if(entry.id=="research")rest=rest.replace("deep research"," ")
            if(entry.id=="media")rest=rest.replace("media engine"," ")
        }
        val allowed=setOf("apa","apakah","itu","fungsi","beza","perbezaan","maksud","bezakan","bandingkan","terangkan","jelaskan","kenalkan","what","is","difference","between","and","dengan","dan","antara","vs","versus","secara","ringkas","detail","lebih","sikit","sebenarnya","tu","ni","ini","tentang","the","dalam","app","aplikasi","aksara")
        if(rest.split(Regex("\\s+")).any{it.isNotBlank()&&it !in allowed})return null
        val intro=if(compare)"Bezanya terletak pada peranan masing-masing dalam ekosistem Aksara Android.\n\n" else ""
        return intro+hits.joinToString("\n\n"){e->"**"+e.title+"**\n"+e.facts.joinToString(" ")}+"\n\nMaklumat ini daripada registri projek dalam APK, bukan ukuran status langsung. ⚙️📚"
    }
    fun clock(now:ZonedDateTime=ZonedDateTime.now(ZoneId.of("Asia/Kuala_Lumpur"))):String =
        now.withZoneSameInstant(ZoneId.of("Asia/Kuala_Lumpur")).format(DateTimeFormatter.ofPattern("d MMMM uuuu, HH:mm z",Locale.forLanguageTag("ms-MY")))
    fun repairLegacyGuard(reply:String,sources:List<Pair<String,String>>):String{
        if(sources.isNotEmpty()||!reply.contains("tiada hasil Browser Search yang dapat disahkan")||!reply.contains("berita 2 November 2026"))return reply
        return reply.replace("berita 2 November 2026","berita terkini").replace("Ini kegagalan carian semasa","Tarikh semakan peranti: "+clock()+". Ini kegagalan carian semasa")
    }
}
