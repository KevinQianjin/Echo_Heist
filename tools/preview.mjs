import {createServer} from "node:http";
import {createReadStream} from "node:fs";
import {stat} from "node:fs/promises";
import {Readable} from "node:stream";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {openLocalDatabase} from "./local-d1.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
execFileSync("python3",["tools/build_worker.py"],{cwd:root,stdio:"inherit"});
const {default:worker}=await import("../dist/server/index.js");
const db=openLocalDatabase();
// Serve the pinned trailer from media/ without embedding it in the Worker bundle.
const media={
  head:key=>stat(root+key).catch(()=>null),
  async get(key,{range}){
    const info=await this.head(key);
    if(!info)return null;
    const bounds=range?{start:range.offset,end:range.offset+range.length-1}:{};
    return {size:info.size,body:Readable.toWeb(createReadStream(root+key,bounds))};
  }
};
const env={DB:db,MEDIA:media,ECHO_DEMO_KEY:process.env.ECHO_DEMO_KEY,ECHO_DEMO_OWNER_EMAIL:process.env.ECHO_DEMO_OWNER_EMAIL};
function flag(key,fallback){const i=process.argv.indexOf(key);return i<0?fallback:process.argv[i+1];}
createServer(async(req,res)=>{
  try{
    const headers=new Headers();
    for(const [key,value] of Object.entries(req.headers)){
      if(typeof value==="string"&&!key.startsWith("oai-authenticated-"))headers.set(key,value);
    }
    const base="http://"+(headers.get("host")||"localhost");
    const init={method:req.method,headers};
    if(!["GET","HEAD"].includes(req.method)){init.body=req;init.duplex="half";}
    const result=await worker.fetch(new Request(new URL(req.url,base),init),env);
    res.writeHead(result.status,Object.fromEntries(result.headers));
    if(result.body)Readable.fromWeb(result.body).pipe(res);
    else res.end();
  }catch{res.writeHead(500);res.end("Preview unavailable");}
}).listen(Number(flag("--port",4173)),flag("--host","127.0.0.1"),function(){
  const {address,port}=this.address();
  console.log(`Echo Heist is ready at http://${address.includes(":")?"["+address+"]":address}:${port}/`);
});
