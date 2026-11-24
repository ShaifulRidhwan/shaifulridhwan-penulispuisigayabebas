package my.aksara.nativeapp.core.network

import org.json.JSONArray
import org.json.JSONObject

/** Bounded intent, continuity and output budget. No generated system instructions. */
internal object NativeCognitivePlan {
    private val follow=Regex("""^(sambung|teruskan|lagi|yang tadi|yang tu|pastu|lepas tu|kenapa|macam mana|buat semua|laksanakan|implementasikan|pendekkan|ringkaskan|singkatkan|rumuskan|jelaskan semula|ubah|tulis semula)\b""",RegexOption.IGNORE_CASE)
    private val deep=Regex("""\b(analisis|audit|hipotesis|mendalam|terperinci|bandingkan|kritik|semak semula|punca)\b""",RegexOption.IGNORE_CASE)
    private val concise=Regex("""\b(ringkas|ringkaskan|singkat|singkatkan|pendek|pendekkan|rumuskan|tiga ayat|jawapan sahaja|just the answer)\b""",RegexOption.IGNORE_CASE)
    private val correction=Regex("""\b(bukan itu|bukan tu|maksud aku|sebenarnya|pembetulan|betulkan|salah tadi)\b""",RegexOption.IGNORE_CASE)
    private val sensitive=Regex("""\b(password|kata laluan|token|api key|secret|credential|akaun|bank|alamat|telefon|kesihatan|diagnosis|ubat|peribadi|medical)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\d{6,}|https?://""",RegexOption.IGNORE_CASE)
    private val publicSearch=Regex("""^cari sumber awam:\s*(.+)$""",RegexOption.IGNORE_CASE)
    private val denySearch=Regex("""\b(jangan cari|tanpa carian|jangan guna web|tak perlu cari|jangan buka|no search|do not browse)\b""",RegexOption.IGNORE_CASE)
    data class Strategy(val continuity:Boolean,val correction:Boolean,val budget:Int,val publicQuery:String?,val reasoning:String)
    fun plan(question:String,history:JSONArray?,effort:String):Strategy{
        val q=question.trim()
        val continuity=history!=null&&history.length()>0&&follow.containsMatchIn(q)
        val correcting=correction.containsMatchIn(q)
        val publicQuery=publicSearch.matchEntire(q)?.groupValues?.get(1)?.trim()?.takeIf{it.length in 4..180&&!sensitive.containsMatchIn(it)&&!denySearch.containsMatchIn(it)}
        val reasoning=when{
            correcting->"repair"
            continuity->"continuity"
            deep.containsMatchIn(q)->"analysis"
            else->"direct"
        }
        val budget=when{concise.containsMatchIn(q)->1000;effort=="high"->4400;effort=="medium"->2500;else->1600}
        return Strategy(continuity,correcting,budget,publicQuery,reasoning)
    }
    fun deniesSearch(question:String)=denySearch.containsMatchIn(question)
}
