package my.aksara.nativeapp.feature.chat

import android.graphics.*
import org.json.JSONObject
import kotlin.math.*
import kotlin.random.Random

/** Bounded declarative scene, never executable model code. */
internal object AutonomousScene {
    enum class Style { PROMO, NEURON, SOLAR, WAVE, NETWORK, PARTICLES, TEXT, BARS }
    data class Plan(val style:Style,val title:String="",val labels:List<String> = emptyList(),val values:List<Double> = emptyList()) {
        init {
            require(title.length<=100 && labels.size<=8 && labels.all{it.length in 1..64 && it.none(Char::isISOControl)})
            require(title.none(Char::isISOControl))
            require(values.size<=8 && values.all{it.isFinite() && it in 0.0..1.0e9})
            require(if(style==Style.BARS) labels.size in 2..8 && values.size==labels.size && values.any{it>0} else values.isEmpty())
            require(style!=Style.TEXT || labels.isNotEmpty())
        }
    }
    fun known(text:String):Plan? {
        val q=text.lowercase()
        fun has(pattern:String)=Regex(pattern).containsMatchIn(q)
        val style=when {
            has("""\b(neuron|neurons|sel saraf|neural network|rangkaian neural|neural animation)\b""")->Style.NEURON
            has("""\b(sistem solar|sistem suria|solar system|planet mengorbit)\b""")->Style.SOLAR
            has("""\b(gelombang sinus|sine wave|gelombang fizik|wave animation)\b""")->Style.WAVE
            has("""\b(particle animation|animasi partikel|animasi zarah)\b""")->Style.PARTICLES
            has("""\b(network animation|animasi rangkaian|network topology)\b""")->Style.NETWORK
            has("""\b(?:video\s+(?:(?:promosi|promo)\s+)?(?:tentang\s+|pasal\s+|mengenai\s+|untuk\s+)?aksara\s+a\.?i\.?|promosi\s+aksara\s+a\.?i\.?)\b""")->Style.PROMO
            else->return null
        }
        return Plan(style,when(style){
            Style.NEURON->"Neural signals";Style.SOLAR->"Sistem suria";Style.WAVE->"Gelombang sinus"
            Style.PARTICLES->"Particle motion";Style.NETWORK->"Network motion";else->"Aksara A.I."
        })
    }
    fun decode(raw:String):Plan {
        require(raw.length<=6000){"Pelan scene terlalu besar."}
        val json=JSONObject(raw.trim().removePrefix("```json").removePrefix("```").removeSuffix("```").trim())
        require(json.keys().asSequence().all{it in setOf("style","title","labels","values")})
        val styleName=json.getString("style")
        require(styleName!="UNSUPPORTED"){"Visual ini belum disokong oleh renderer tempatan."}
        val style=Style.valueOf(styleName)
        require(style!=Style.PROMO){"Promosi Aksara mesti diminta secara jelas."}
        val labels=json.optJSONArray("labels")?.let{a->require(a.length()<=8);List(a.length()){a.getString(it)}}?:emptyList()
        val values=json.optJSONArray("values")?.let{a->require(a.length()<=8);List(a.length()){a.getDouble(it)}}?:emptyList()
        return Plan(style,json.optString("title",""),labels,values)
    }
    fun encode(plan:Plan):JSONObject=JSONObject().put("style",plan.style.name).put("title",plan.title)
        .put("labels",org.json.JSONArray(plan.labels)).put("values",org.json.JSONArray(plan.values))
    fun restore(json:JSONObject):Plan {
        if(json.getString("style")=="PROMO")return Plan(Style.PROMO,"Aksara A.I.")
        return decode(json.toString())
    }

    /** One reused canvas/bitmap, deterministic frames. All coordinates are local and bounded. */
    class Renderer(private val plan:Plan,private val width:Int,private val height:Int,private val duration:Int) {
        private val paint=Paint(Paint.ANTI_ALIAS_FLAG)
        private val bg=Color.rgb(8,13,24)
        private val gold=Color.rgb(238,190,97)
        private val aqua=Color.rgb(80,225,202)
        private val blue=Color.rgb(99,155,255)
        private val nodes=Random(73).let{r->List(25){Pair(100f+r.nextFloat()*800f,155f+r.nextFloat()*430f)}}
        private val links=nodes.indices.flatMap{i->(i+1 until nodes.size).filter{j->
            val dx=nodes[i].first-nodes[j].first;val dy=nodes[i].second-nodes[j].second
            dx*dx+dy*dy<37000f}.map{j->i to j}}
        private fun circle(c:Canvas,x:Float,y:Float,r:Float,color:Int){paint.color=color;paint.style=Paint.Style.FILL;c.drawCircle(x,y,r,paint)}
        private fun line(c:Canvas,x:Float,y:Float,a:Float,b:Float,color:Int,w:Float=2f){paint.color=color;paint.strokeWidth=w;paint.style=Paint.Style.STROKE;c.drawLine(x,y,a,b,paint);paint.style=Paint.Style.FILL}
        private fun text(c:Canvas,s:String,x:Float,y:Float,size:Float,color:Int=Color.WHITE,maxWidth:Float=850f){
            paint.color=color;paint.textSize=size;paint.typeface=Typeface.create("sans-serif",Typeface.BOLD)
            paint.textAlign=Paint.Align.CENTER;paint.style=Paint.Style.FILL
            if(paint.measureText(s)>maxWidth)paint.textSize=size*maxWidth/paint.measureText(s)
            c.drawText(s,x,y,paint)
        }
        private fun fade(color:Int,alpha:Int)=Color.argb(alpha.coerceIn(0,255),Color.red(color),Color.green(color),Color.blue(color))
        fun draw(canvas:Canvas,frame:Int,fps:Int){
            val t=frame.toFloat()/fps
            val progress=(t/duration).coerceIn(0f,1f)
            canvas.drawColor(bg)
            canvas.save()
            val scale=min(width/1000f,height/680f)
            canvas.translate((width-1000*scale)/2,(height-680*scale)/2);canvas.scale(scale,scale)
            text(canvas,plan.title.ifBlank{plan.style.name},500f,72f,40f,gold)
            when(plan.style){
                Style.NEURON,Style.NETWORK->{
                    links.forEachIndexed{k,(i,j)->
                        val (x,y)=nodes[i];val (a,b)=nodes[j]
                        line(canvas,x,y,a,b,fade(blue,65))
                        val p=(t*(.35f+(k%5)*.09f)+k*.137f)%1f
                        circle(canvas,x+(a-x)*p,y+(b-y)*p,9f,fade(aqua,45))
                        circle(canvas,x+(a-x)*p,y+(b-y)*p,3.5f,aqua)
                    }
                    nodes.forEachIndexed{i,(x,y)->
                        val beat=(sin(t*3+i*.8f)+1f)/2f
                        if(plan.style==Style.NEURON)for(k in 0..4){
                            val a=i*.7+k*2*PI/5
                            val ex=x+cos(a).toFloat()*22;val ey=y+sin(a).toFloat()*22
                            line(canvas,x,y,ex,ey,fade(aqua,95),1.5f)
                        }
                        circle(canvas,x,y,18f+beat*8f,fade(aqua,35));circle(canvas,x,y,7f+beat*3f,aqua)
                    }
                }
                Style.SOLAR->{
                    circle(canvas,500f,340f,50f,fade(gold,40));circle(canvas,500f,340f,31f,gold)
                    val names=listOf("Mercury","Venus","Earth","Mars","Jupiter","Saturn","Uranus","Neptune")
                    for(i in 0..7){
                        val rx=55f+i*50f;val ry=rx*.57f
                        paint.style=Paint.Style.STROKE;paint.color=fade(blue,70);paint.strokeWidth=1.5f
                        canvas.drawOval(500-rx,340-ry,500+rx,340+ry,paint)
                        val a=t*(1.7/(1+i*.38))+i*.8
                        val x=500+rx*cos(a).toFloat();val y=340+ry*sin(a).toFloat()
                        circle(canvas,x,y,if(i==4)13f else 6f+i*.45f,if(i==2)aqua else if(i%2==0)blue else gold)
                        text(canvas,names[i],x,y-13f,13f,Color.LTGRAY,95f)
                    }
                    text(canvas,"Ilustrasi orbit • bukan skala astronomi",500f,630f,20f,Color.LTGRAY)
                }
                Style.WAVE->{
                    for(i in 0..8){val y=140+i*52f;line(canvas,80f,y,920f,y,fade(blue,40),1f)}
                    line(canvas,80f,348f,920f,348f,fade(gold,120))
                    val path=Path()
                    for(i in 0..420){val x=80+i*2f;val y=348+125*sin(i*.035-t*3).toFloat();if(i==0)path.moveTo(x,y)else path.lineTo(x,y)}
                    paint.color=aqua;paint.style=Paint.Style.STROKE;paint.strokeWidth=5f;canvas.drawPath(path,paint);paint.style=Paint.Style.FILL
                    text(canvas,"y = A sin(kx − ωt)",500f,600f,26f,gold)
                }
                Style.PARTICLES->{
                    for(i in 0..75){val a=i*2.39996+t*(.25+i%4*.14);val radius=45f+i*4.5f
                        val x=500+radius*cos(a).toFloat();val y=340+radius*.65f*sin(a).toFloat()
                        circle(canvas,x,y,10f,fade(if(i%3==0)gold else aqua,36));circle(canvas,x,y,3.5f,if(i%3==0)gold else aqua)}
                }
                Style.TEXT,Style.PROMO->{
                    val lines=if(plan.style==Style.PROMO)listOf("AKSARA A.I.","Adaptive Intelligence","Kali Linux • Agentic AI","Antara Aksara dan Code")else plan.labels
                    val q=progress*lines.size;val i=q.toInt().coerceIn(lines.indices)
                    val a=(sin((q-i)*PI)*255).toInt().coerceIn(0,255)
                    text(canvas,lines[i],500f,340f,62f,fade(aqua,max(40,a)))
                }
                Style.BARS->{
                    val largest=plan.values.maxOrNull()?:1.0
                    val spacing=800f/plan.labels.size
                    for(i in plan.labels.indices){
                        val x=100f+spacing*(i+.5f);val h=(plan.values[i]/largest*370*min(1f,progress*3)).toFloat()
                        paint.color=if(i%2==0)aqua else blue;paint.style=Paint.Style.FILL
                        canvas.drawRoundRect(x-spacing*.32f,540-h,x+spacing*.32f,540f,7f,7f,paint)
                        text(canvas,plan.values[i].toString(),x,525-h,20f,Color.WHITE,spacing*.9f)
                        text(canvas,plan.labels[i],x,575f,19f,Color.LTGRAY,spacing*.95f)
                    }
                    text(canvas,"Nilai mengikut pelan tugasan",500f,630f,18f,Color.LTGRAY)
                }
            }
            canvas.restore()
        }
    }
}
