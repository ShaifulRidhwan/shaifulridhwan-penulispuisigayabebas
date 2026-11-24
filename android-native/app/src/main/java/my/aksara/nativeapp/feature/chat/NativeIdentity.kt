package my.aksara.nativeapp.feature.chat

/** Exact identity questions only. Never pretend to know the user's identity or runtime provider. */
internal object NativeIdentity {
    fun answer(question:String):String? {
        val q=LocalJourneyMatcher.normalize(question)
        return when(q){
            "siapa kau","kau siapa","siapakah kau","apa itu aksara ai","kenalkan diri kau","perkenalkan diri kau","who are you" ->
                "Aku Aksara A.I., pembantu Android Native dalam ekosistem Aksara Moden yang dibangunkan oleh Shaiful Ridhwan. Aku mengurus konteks dan strategi pada Android, dengan inferens model awan melalui Native Gateway. Identiti aku kekal sama walaupun provider bertukar. ⚙️📚"
            "siapa pembangun kau","siapa yang membangunkan kau","siapa pembangun aksara ai","siapa pencipta aksara ai" ->
                "Aksara A.I. dibangunkan oleh Shaiful Ridhwan, dikenali sebagai The Coder Poet dan penulis puisi gaya bebas. Beliau membangunkan aplikasi Aksara, bukan mencipta genre puisi gaya bebas atau melatih sendiri semua model awan. 📚💻"
            else -> null
        }
    }
}
