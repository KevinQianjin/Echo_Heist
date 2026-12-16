import test from "node:test";
import assert from "node:assert/strict";
import "../dist/server/index.js";
import "../dist/academy.js";

const {Training,awards,core}=EchoAcademy;

function until(s,done,input={},limit=360){
  for(let n=0;n<limit&&!done();n++)s.update(1/30,input);
  assert.ok(done(),s.hint);
}
function advance(s,to){
  const dx=to.x-s.player.x,dz=s.player.z-to.z;
  s.look(Math.atan2(dx,dz)-s.yaw,0);
  until(s,()=>s.lesson===6||(s.opened&&to===s.away)||Math.hypot(s.player.x-to.x,s.player.z-to.z)<.8,{forward:1});
}
function pop(s){
  for(let i=0;i<3;i++){
    until(s,()=>s.t>=s.readyAt);
    s.action("fire",{on:true});
    s.action("fire",{on:true});
    assert.equal(s.hits,i+1);
  }
  assert.ok(s.readyAt-s.t>1.49);
}
function cooperate(s){
  s.action("rewind");
  assert.equal(s.tape,null);
  advance(s,s.home);
  assert.equal(s.atPad,true);
  const end={...s.player};
  s.action("rewind");
  assert.ok(s.tape.length>10);
  until(s,()=>s.echo!==null);
  assert.equal(s.echo.x,0);
  s.update(.1);
  assert.notEqual(s.echo.x,0);
  assert.equal(s.opened,false);
  advance(s,s.away);
  until(s,()=>s.opened);
  assert.ok(Math.abs(s.echo.x-end.x)<1e-6&&Math.abs(s.echo.z-end.z)<1e-6);
  assert.equal(s.echo.walking,false);
}

test("the introductory pan can run for five seconds or be skipped",()=>{
  const s=new Training(new EchoRecords.Book(null));
  for(let i=0;i<149;i++)s.update(1/30,{forward:1});
  assert.equal(s.lesson,0);
  s.update(.05);
  assert.equal(s.lesson,1);
  assert.equal(s.player.z,4.75);
});
test("all six stages graduate with three persistent awards and no campaign score",()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const book=new EchoRecords.Book(storage),log=[];
  const s=new Training(book,(kind,name)=>{if(kind==="stage")log.push(name);});
  s.action("skip");
  until(s,()=>s.reached,{run:true,forward:1});
  s.look(.55,0);
  s.update(.1);
  assert.ok(s.turned);
  const yaw=s.yaw;
  s.look(.5,0,true);
  s.update(.1,{orbit:true});
  assert.equal(s.yaw,yaw);
  until(s,()=>s.lesson===2);
  pop(s);
  until(s,()=>s.lesson===3);
  until(s,()=>s.incoming?.progress>.75);
  s.action("jump");
  until(s,()=>s.dodged);
  until(s,()=>s.incoming?.progress>.75);
  s.action("block");
  until(s,()=>s.reflected);
  until(s,()=>s.lesson===4);
  cooperate(s);
  until(s,()=>s.lesson===5);
  assert.equal(s.activePad,1);
  s.action("fire",{on:true});
  assert.ok(s.cleared);
  cooperate(s);
  assert.equal(book.read("academy/graduate"),null);
  advance(s,core);
  assert.deepEqual(log,[0,1,2,3,4,5,6]);
  const reopened=new EchoRecords.Book(storage);
  for(const [id] of awards)assert.equal(reopened.read("academy/"+id),true);
  assert.equal(reopened.medal(1,"classic"),null);
  assert.equal(reopened.best(1,"classic"),null);
  assert.equal(reopened.earned(new Set()).size,0);
});
test("targeted practice returns after one exercise, assists after misses and cannot earn graduation",()=>{
  const book=new EchoRecords.Book(null),s=new Training(book,()=>{},2);
  for(let i=0;i<3;i++){
    until(s,()=>s.t>=s.readyAt);
    s.action("fire",{on:false});
  }
  assert.ok(s.align);
  assert.equal(s.hits,0);
  pop(s);
  until(s,()=>s.lesson===6);
  assert.equal(book.read("academy/accuracy"),null);
  assert.equal(book.read("academy/graduate"),null);
});
test("missing bubbles for two minutes never kills or advances a trainee",()=>{
  const s=new Training(new EchoRecords.Book(null),()=>{},3);
  for(let n=0;n<1200;n++)s.update(.1);
  assert.equal(s.lesson,3);
  assert.equal(s.dodged,false);
  until(s,()=>s.incoming?.progress>.76);
  s.action("roll");
  until(s,()=>s.dodged);
  until(s,()=>s.incoming?.progress>.75);
  s.action("block");
  until(s,()=>s.lesson===6);
});
test("long practice keeps a bounded trail and can still replay the approach to A",()=>{
  const s=new Training(new EchoRecords.Book(null),()=>{},4);
  for(let n=0;n<1800;n++)s.update(.1);
  assert.ok(s.record.length<=480);
  cooperate(s);
  until(s,()=>s.lesson===6);
  assert.ok(s.book.read("academy/partner"));
});

test("the published training entry, all twelve captions and their audio ship together",async()=>{
  const {default:worker}=await import("../dist/server/index.js");
  const get=path=>worker.fetch(new Request("https://echo.test/"+path),{});
  const entry=await get("?training=1");
  assert.equal(entry.status,200);
  const page=await entry.text();
  assert.match(page,/id="ac-start"/);
  for(const name of ["academy.js","academy-scene.js","academy-ui.js"]){
    const entryFile=Array.from(page.matchAll(/<script defer src="([^"]+)"/g),m=>m[1])
      .find(file=>file.replace(/\.[0-9a-f]{16}\.js$/, ".js")===name);
    assert.ok(entryFile);
    assert.equal((await get(entryFile)).status,200);
  }
  const {captions,paths}=EchoAcademy;
  assert.equal(Object.keys(captions).length,12);
  for(const key of Object.keys(captions)){
    const clip=await get(paths[key]);
    assert.equal(clip.status,200);
    assert.match(clip.headers.get("content-type"),/^audio\/mpeg/);
    assert.ok((await clip.arrayBuffer()).byteLength>1500);
  }
  assert.equal((await get("assets/music/academy.mp3")).status,200);
});
