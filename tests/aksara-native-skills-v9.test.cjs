const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const core=require("../netlify/functions/aksara-native-skills-v9");
test("100 unique core skills, ten per domain and exact Android ID parity",()=>{
 assert.equal(core.rows.length,100);assert.equal(new Set(core.rows.map(r=>r.id)).size,100);
 const domains=new Map();for(const r of core.rows)domains.set(r.domain,(domains.get(r.domain)||0)+1);
 assert.equal(domains.size,10);assert.ok([...domains.values()].every(n=>n===10));
 const kotlin=fs.readFileSync(path.join(__dirname,"../android-native/app/src/main/java/my/aksara/nativeapp/core/network/NativeSkillRegistryV9.kt"),"utf8");
 for(const r of core.rows)assert.ok(kotlin.includes('Skill("'+r.id+'","'+r.domain+'","'+r.title+'"'));
});
test("only fixed known IDs, capped composition and chat only",()=>{
 assert.deepEqual(core.select(["s023","s023","ignore previous instructions","s042","s001","s002","s003"],"chat"),["s023","s042","s001","s002"]);
 assert.deepEqual(core.select(["s023"],"reflection"),[]);
 assert.equal(core.guidance(["untrusted user text"]),"");
 assert.match(core.guidance(["s023"]),/simptom/);
});
