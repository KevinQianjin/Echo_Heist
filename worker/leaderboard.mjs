const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});
const MAX_BODY=400000;

async function readJSON(request,limit=MAX_BODY){
  const reader=request.body?.getReader();if(!reader)throw new Error("empty");
  const decoder=new TextDecoder();let total=0,text="";
  for(;;){
    const {value,done}=await reader.read();if(done)break;
    total+=value.byteLength;
    if(total>limit){await reader.cancel();throw new Error("too-large");}
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}
function nickname(value){
  if(typeof value!=="string")return "";
  const name=value.normalize("NFKC").trim();
  return name.length&&Array.from(name).length<=16&&!/[\p{Cc}\p{Cf}]/u.test(name)?name:"";
}
const ranked=`WITH ranked AS (
  SELECT player, nickname, ticks, retries, medal, RANK() OVER (ORDER BY ticks, retries) AS rank
  FROM scores WHERE level=? AND mode=?
)`;
// Keep the original depot results as a read-only board. No rank crosses rulesets.
const boardKey=(level,mode,legacy=false)=>legacy==="motion"?"motion-"+mode:legacy===true?mode:(legacy==="relay"?"relay-":legacy==="bridge"?"bridge-":legacy==="yard"?"yard-":legacy==="guard"?"guard-":"counter-")+mode;
async function standings(db,level,mode,player,pace=null,legacy=false){
  const key=boardKey(level,mode,legacy);
  const top=db.prepare(ranked+`
    SELECT nickname,ticks,retries,medal,rank,CASE WHEN player=? THEN 1 ELSE 0 END AS mine
    FROM ranked ORDER BY rank,nickname,player LIMIT 20`).bind(level,key,player);
  const queries=[top];
  if(player)queries.push(db.prepare(ranked+`
    SELECT nickname,ticks,retries,medal,rank,1 AS mine FROM ranked WHERE player=?`).bind(level,key,player));
  if(pace)queries.push(db.prepare(`SELECT 1+COUNT(*) AS rank FROM scores
    WHERE level=? AND mode=? AND player IS NOT ? AND (ticks<? OR (ticks=? AND retries<?))`)
    .bind(level,key,player,pace.ticks,pace.ticks,pace.retries));
  const results=await db.batch(queries);
  return json({level,mode,signedIn:!!player,entries:results[0].results,mine:player?results[1].results[0]||null:null,
    placement:pace?results.at(-1).results[0].rank:null});
}
async function api(request,env,url){
  if(url.pathname==="/api/demo/unlock")return unlockDemo(request,env,url);
  if(url.pathname==="/api/demo/password")return revealDemoCode(request,env,url);
  const player=request.headers.get("oai-authenticated-user-id")||null;
  if(url.pathname==="/api/standings"&&request.method==="GET"){
    const level=Number(url.searchParams.get("level")),mode=url.searchParams.get("mode");
    if(!EchoRecords.validLevel(level)||!Object.hasOwn(EchoRecords.modes,mode))return json({error:"invalid-board"},400);
    let pace=null;
    if(url.searchParams.has("ticks")){
      const ticks=Number(url.searchParams.get("ticks")),retries=Number(url.searchParams.get("retries"));
      if(!Number.isInteger(ticks)||ticks<1||ticks>108000||!Number.isInteger(retries)||retries<0||retries>12000)return json({error:"invalid-pace"},400);
      pace={ticks,retries};
    }
    const legacy=url.searchParams.get("legacy");
    if(url.searchParams.has("motion")){
      if(level!==1||url.searchParams.get("motion")!=="1"||legacy)return json({error:"invalid-board"},400);
      return standings(env.DB,level,mode,player,pace,"motion");
    }
    return standings(env.DB,level,mode,player,pace,legacy==="5"?"guard":legacy==="4"?"yard":legacy==="3"?"bridge":legacy==="2"?"relay":legacy==="1");
  }
  if(url.pathname!=="/api/scores"||request.method!=="POST")return json({error:"not-found"},404);
  if(!player)return json({error:"sign-in"},401);
  const origin=request.headers.get("origin");
  if(origin&&origin!==url.origin)return json({error:"origin"},403);
  if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return json({error:"expected-json"},415);
  let data;
  try{data=await readJSON(request);}catch(e){return json({error:e.message==="too-large"?"too-large":"invalid-json"},e.message==="too-large"?413:400);}
  const name=nickname(data?.nickname);
  if(!name)return json({error:"nickname"},400);
  let score;
  try{score=EchoRecords.verify(data.proof);}catch{return json({error:"invalid-run"},422);}
  const db=env.DB.withSession?.("first-primary")||env.DB;
  await db.prepare(`INSERT INTO scores (player,level,mode,nickname,ticks,retries,medal) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(player,level,mode) DO UPDATE SET nickname=excluded.nickname,ticks=excluded.ticks,retries=excluded.retries,medal=excluded.medal
    WHERE excluded.ticks<scores.ticks OR (excluded.ticks=scores.ticks AND excluded.retries<=scores.retries)`)
    .bind(player,score.level,boardKey(score.level,score.mode,score.motion?"motion":false),name,score.ticks,score.retries,score.medal).run();
  return standings(db,score.level,score.mode,player,null,score.motion?"motion":false);
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==="/"+trailerFile)return serveTrailer(request,env.MEDIA);
    if(url.pathname.startsWith("/api/")){
      try{return await api(request,env,url);}catch{return json({error:"temporarily-unavailable"},503);}
    }
    const path=url.pathname==="/"?"/index.html":url.pathname==="/demo/password"?"/demo-password.html":url.pathname;
    const file=Object.hasOwn(siteFiles,path)?siteFiles[path]:null;
    if(!file||!["GET","HEAD"].includes(request.method))return new Response("Not found",{status:404});
    const [mime,encoding,content]=file;
    const body=request.method==="HEAD"?null:encoding==="base64"?Uint8Array.from(atob(content),c=>c.charCodeAt(0)):content;
    const cache=path.endsWith(".html")?"no-store":"no-cache";
    return new Response(body,{headers:{"Content-Type":mime,"Cache-Control":cache,"X-Content-Type-Options":"nosniff"}});
  }
};
