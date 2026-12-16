import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import worker from "../dist/server/index.js";
import "../dist/loop-ui.js";

function dialog(g){
  const lines=[];
  const element=(tag,cls,text)=>({append(){},setAttribute(){},text:lines.push(text)});
  EchoLoopUI.review(g,element(),element(),element,label=>element("button",null,label),()=>{},()=>{});
  return lines.join(" ");
}

function session(level){
  const g=EchoCampaign.createMission(level);
  g.start();
  const run=new EchoRecords.Attempt(g);
  const act=(...args)=>run.act(...args);
  const until=fn=>{
    for(let i=0;i<1900&&!fn()&&["playing","rewinding"].includes(g.status);i++)run.step(0,0);
    assert.ok(fn(),[g.status,g.time,g.message].join(" "));
  };
  const at=t=>until(()=>g.time+1e-7>=t);
  const settle=()=>until(()=>g.status==="playing");
  const mark=id=>{act("mark",id);until(()=>!g.route);};
  const rewind=()=>{act("rewind");settle();};
  const save=()=>{act("save",0);settle();};
  return {g,run,act,until,at,settle,mark,rewind,save};
}

function tower(){
  const s=session(1),{g,act,at,until,mark,rewind}=s;
  at(23);mark("crane");until(()=>g.yard.running);act("pulse");until(()=>g.yard.done);
  if(!g.player.use)act("use");
  rewind();
  mark("lift");until(()=>g.liftY===EchoSim.H);
  return s;
}
test("01 late B at 53s on timeout shows the playable budget and a safe wait until the door passes",()=>{
  const {g,run,act,at,mark,until,save}=tower();
  at(52);mark("lock");at(60);
  assert.equal(g.review.role,"lock");assert.ok(g.review.timeout&&g.review.late);
  assert.equal(EchoLoopUI.reviewTitle(g),"金庫開門過晚");
  assert.match(dialog(g),/重新錄製 B.*仍然儲存/);
  assert.ok(g.review.left>6&&g.review.left<7);
  save();
  assert.equal(g.waitSteps,0);
  mark("lift");assert.ok(g.waitSteps>500);
  until(()=>!g.waitSteps);assert.ok(g.time<g.craneStart);
  until(()=>g.liftY===EchoSim.H);assert.ok(g.waitSteps>400);
  const cue=EchoLoopUI.guide(g,false);
  assert.equal(cue.tone,"safe");assert.match(cue.note,/綠圈.*秒後開門/);
  const expected=g.time+g.doorWait;
  until(()=>g.door>=EchoSim.DOOR_PASS);
  assert.ok(Math.abs(g.time-expected)<.07);
  assert.equal(g.exposure,0);assert.equal(g.waitSteps,0);
  assert.match(EchoLoopUI.guide(g,false).note,/門已開/);
  mark("core");assert.equal(g.status,"won");
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
});
test("01 manual late B can retry while preserving A, then save an early B even after waiting",()=>{
  const {g,act,at,mark,until,rewind}=tower();
  const a=g.tapes[0];
  at(49);mark("lock");act("rewind");
  assert.ok(g.review.late&&!g.review.timeout);act("retry");assert.equal(g.tapes[0],a);
  mark("lift");until(()=>g.liftY===EchoSim.H);mark("lock");at(53);
  rewind();assert.ok(g.lockStart<34);
});
test("02–07 guard counts, durability and grace period are independent of burst size",()=>{
  for(const [id,count,hp] of [[2,2,3],[3,2,4],[4,3,5],[5,4,7],[6,5,10],[7,3,10]]){
    const {g,act,run}=session(id),y=g.yard;
    assert.equal(y.enemies.length,0);
    if(id===7)Object.assign(g.player,{x:.2,y:2,z:0,layer:"upper"});
    else Object.assign(g.player,g.level.points[g.level.receiver.station]);
    if(id!==7)g.stepMechanisms=()=>{};g.updatePatrol=()=>{};
    y.enter(g);
    assert.equal(y.roster.count,count);assert.equal(y.remaining,hp);
    assert.equal(y.defeated,0);assert.ok(y.preparation>=1.5);
    act("pulse");assert.ok(g.launch.hit);assert.equal(g.launch.applied,undefined);
    for(let i=0;i<5;i++)run.step(0,0);
    assert.equal(g.launch.applied,1);assert.equal(y.remaining,hp-1);
    for(let i=0;i<150&&y.preparation>.04;i++){run.step(0,0);assert.equal(y.orbs.length,0);}
    assert.ok(y.preparation<=.04);assert.equal(y.contacts,0);
  }
});
test("02 aimed shots still in flight when play stops are not counted as effective hits",()=>{
  const {g,act}=session(2);
  g.yard.enter(g);act("pulse");const shot=g.launch;
  assert.ok(shot.hit);g.fail("失敗","");g.tick(EchoSim.STEP);
  assert.equal(shot.applied,undefined);assert.equal(g.yard.charge,0);
});
test("04 warns before C without exposing a guard during exploration",()=>{
  const {g,at}=session(4);
  assert.match(EchoLoopUI.approach(g).title,/3 台守衛.*5 格/);
  at(47);assert.equal(EchoLoopUI.approach(g).tone,"warn");assert.equal(g.shotTarget,null);
});
test("05 A departure and B supply use actual pad times for both rewind paths",()=>{
  const {g,at,mark,act,save}=session(5);
  mark("a");act("rewind");assert.equal(g.review.issue,"release");act("cancel");
  at(41);mark("clear");act("rewind");
  assert.ok(g.review.late&&g.review.releasedAt>41);
  save();assert.equal(g.nextStation,"b");
  at(47);mark("b");at(60);
  assert.equal(g.review.role,"b");
  assert.match(dialog(g),/00:40.*重新錄製 B/);
  assert.ok(g.review.late&&g.review.left>11&&g.review.left<13);
  save();assert.match(EchoLoopUI.approach(g).note,/重錄 A/);
  assert.equal(g.nextStation,"gauge");
  act("retake",g.opener.id);assert.equal(g.nextStation,"a");
  act("restore");assert.equal(g.tapes.length,2);
});
test("06 clicking the prompted markers at the indicated beat works in the second cycle, then E synchronises",()=>{
  const {g,act,at,mark,rewind,until}=session(6);
  at(12);mark("a");assert.equal(g.near(),"a");
  at(21.9);assert.equal(g.nextStation,"a");
  assert.match(EchoLoopUI.approach(g).note,/留在 A/);
  at(22.5);assert.equal(g.nextStation,"c");mark("c");
  assert.match(EchoLoopUI.approach(g).note,/留在 C/);
  rewind();assert.equal(g.sync.cycle,1);assert.equal(g.nextStation,"b");
  mark("b");at(22.5);mark("d");rewind();
  assert.equal(g.sync.cycle,1);assert.equal(g.nextStation,"goal");
  mark("goal");assert.equal(g.near(),"goal");
  until(()=>g.yard.running);assert.equal(g.cycle,1);assert.equal(g.phase,1);
});
test("06 a missing move or a wrong beat can be corrected without losing a valid route",()=>{
  const {g,act,at,mark,rewind}=session(6);
  mark("a");at(7.5);act("rewind");assert.equal(g.review.issue,"incompleteBeat");
  act("cancel");mark("c");rewind();const first=g.tapes[0];
  mark("b");at(22.5);mark("d");act("rewind");assert.equal(g.review.issue,"differentBeat");
  assert.match(dialog(g),/同一圈/);
  act("retry");assert.equal(g.tapes[0],first);
  assert.equal(g.sync.cycle,0);
});
test("05 leaving A is required before relying on the supply echo",()=>{
  const {g,mark,act}=session(5);
  mark("a");act("rewind");assert.match(dialog(g),/先離開 A/);
  act("cancel");assert.equal(g.status,"playing");
});
test("07 instructions distinguish centre aim, map pointer and touch",()=>{
  assert.match(EchoLoopUI.aimText(false,true,"free"),/中央準星.*左鍵或 F/);
  assert.match(EchoLoopUI.aimText(false,false,"free"),/游標/);
  assert.match(EchoLoopUI.aimText(true,true,"free"),/輕點/);
});
test("all seven covers and every script embedded in the web release can be served and parsed",async()=>{
  const get=path=>worker.fetch(new Request("https://echo.test/"+path),{});
  const entry=await get("");
  assert.equal(entry.headers.get("Cache-Control"),"no-store");
  const page=await entry.text();
  const covers=Array.from(page.matchAll(/<img src="(assets\/station-\d\.webp)"/g),m=>m[1]);
  assert.equal(new Set(covers).size,7);
  for(const cover of covers){
    const asset=await get(cover);
    assert.equal(asset.status,200);assert.equal(asset.headers.get("Content-Type"),"image/webp");
    assert.equal((await asset.arrayBuffer()).byteLength,readFileSync("dist/"+cover).length);
  }
  const [,sheet,release]=page.match(/href="(interface\.([0-9a-f]{16})\.css)"/);
  assert.equal(await (await get(sheet)).text(),readFileSync("dist/interface.css","utf8"));
  for(const [,file] of page.matchAll(/<script defer src="([^"]+)"/g)){
    assert.ok(file.endsWith("."+release+".js"),file);
    const response=await get(file);assert.equal(response.status,200);
    const code=await response.text();
    assert.equal(code,readFileSync("dist/"+file.replace("."+release+".js",".js"),"utf8"));
    new vm.Script(code,{filename:file});
  }
});
