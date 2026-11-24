package my.aksara.nativeapp.core.storage

import org.json.JSONArray
import org.json.JSONObject

data class SkillRecord(
    val topic:String, val lesson:String, val revision:Int=1, val uses:Int=0,
    val positive:Int=0, val negative:Int=0, val updatedAt:Long=0,
    val previous:List<String> = emptyList(), val origin:String="owner"
)
data class LearningLedger(
    val skills:List<SkillRecord> = emptyList(),
    val events:List<String> = emptyList(),
    val reviews:Int=0, val failures:Int=0, val attempts:Int=0, val proposals:Int=0,
    val lastAttemptAt:Long=0, val evolutions:Int=0, val rollbacks:Int=0
) {
    fun encode():JSONObject=JSONObject().put("reviews",reviews).put("failures",failures)
        .put("attempts",attempts).put("proposals",proposals).put("lastAttemptAt",lastAttemptAt)
        .put("evolutions",evolutions).put("rollbacks",rollbacks)
        .put("events",JSONArray().apply{events.takeLast(60).forEach{put(it.take(180))}})
        .put("skills",JSONArray().apply{skills.take(40).forEach{s->
            put(JSONObject().put("topic",s.topic).put("lesson",s.lesson).put("revision",s.revision)
                .put("uses",s.uses).put("positive",s.positive).put("negative",s.negative)
                .put("updatedAt",s.updatedAt).put("origin",s.origin)
                .put("previous",JSONArray().apply{s.previous.takeLast(3).forEach{put(it.take(500))}}))
        }})
    companion object{
        private fun strings(a:JSONArray?,max:Int,len:Int):List<String> =
            if(a==null)emptyList() else (0 until minOf(a.length(),max)).mapNotNull{i->(a.opt(i) as? String)?.take(len)}
        fun decode(o:JSONObject?):LearningLedger{
            if(o==null)return LearningLedger()
            val a=o.optJSONArray("skills")?:JSONArray()
            return LearningLedger(
                skills=(0 until minOf(a.length(),40)).mapNotNull{i->a.optJSONObject(i)?.let{s->
                    val topic=s.optString("topic").take(80)
                    val lesson=s.optString("lesson").take(500)
                    if(topic.isBlank()||lesson.isBlank())null else SkillRecord(topic,lesson,
                        s.optInt("revision",1).coerceAtLeast(1),s.optInt("uses").coerceAtLeast(0),
                        s.optInt("positive").coerceAtLeast(0),s.optInt("negative").coerceAtLeast(0),
                        s.optLong("updatedAt"),strings(s.optJSONArray("previous"),3,500),s.optString("origin","owner").take(30))
                }},
                events=strings(o.optJSONArray("events"),60,180),reviews=o.optInt("reviews").coerceAtLeast(0),
                failures=o.optInt("failures").coerceAtLeast(0),attempts=o.optInt("attempts").coerceAtLeast(0),
                proposals=o.optInt("proposals").coerceAtLeast(0),lastAttemptAt=o.optLong("lastAttemptAt"),
                evolutions=o.optInt("evolutions").coerceAtLeast(0),rollbacks=o.optInt("rollbacks").coerceAtLeast(0)
            )
        }
    }
}
