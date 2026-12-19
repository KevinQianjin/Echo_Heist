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

test("01 a vent heads-up lasts 0.8 seconds before interaction, independent of fast wait",()=>{
  for(const fast of [false,true]){
    const {g,run,act,at,until,mark,rewind}=session(1);
    at(13);mark("crane");until(()=>g.yard.running);act("pulse");until(()=>g.yard.done);
    if(!g.player.use)act("use");
    rewind();mark("lift");
    let headsUp=0,open=0;
    while(g.liftY<EchoSim.H&&g.status==="playing"){
      const extra=fast?Math.min(3,g.waitSteps):0;
      for(let i=0;i<=extra;i++)run.step(0,0);
      if(g.ventApproaching()){
        headsUp++;assert.equal(open,0);assert.notEqual(g.near(),"vent");
      }
      if(g.near()==="vent"){open++;assert.ok(!g.ventApproaching());}
    }
    assert.equal(headsUp,24);assert.equal(open,54);
    assert.ok(!g.ventApproaching());
  }
});
function tower(){
  const s=session(1),{g,act,at,until,mark,rewind}=s;
  at(23);mark("crane");until(()=>g.yard.running);act("pulse");until(()=>g.yard.done);
  if(!g.player.use)act("use");
  rewind();
  mark("lift");until(()=>g.liftY===EchoSim.H);
  return s;
}

function clearField({g,until,act,run}){
  until(()=>g.yard.running);
  while(g.status==="playing"&&g.yard.running){
    if(!g.charging&&g.yard.allows(g,g.yard.pick(g)))act("pulse");
    run.step(0,0);
  }
  assert.ok(g.yard.done,g.message);
}
test("01 shows the B route at arrival and diagnoses a missed transfer without losing A",()=>{
  const {g,act,at}=tower();
  const tape=g.tapes[0];
  assert.equal(g.deckAt,g.time);
  assert.match(EchoLoopUI.guide(g,false).note,/立即點 B/);
  at(59.8);act("mark","lock");
  assert.match(EchoLoopUI.guide(g,false).note,/自動接通/);
  at(60);
  assert.match(dialog(g),/A 接通.*貨櫃到站.*前往 B.*保留 A/);
  act("retry");assert.equal(g.tapes[0],tape);assert.equal(g.lockTripAt,null);
});
test("02 gate count only becomes a percentage when the two valves supply pressure",()=>{
  const s=session(2),{g,mark,rewind,until,at}=s;
  mark("alpha");rewind();at(5);mark("beta");clearField(s);rewind();
  until(()=>g.active("alpha"));
  assert.deepEqual(EchoLoopUI.pressure(g),{label:"等候東閘",value:"1 / 2",fill:.5});
  assert.equal(g.charge,0);until(()=>g.charge>.4);
  assert.equal(EchoLoopUI.pressure(g).label,"雙閘壓力");
  until(()=>g.pressurized);assert.equal(EchoLoopUI.pressure(g).value,"100%");
});
test("03 counts down the next actual pad before the entrance charges",()=>{
  const {g,mark,rewind,until,at}=session(3);
  at(8);mark("alpha");rewind();at(16);mark("beta");rewind();mark("entry");
  assert.match(EchoLoopUI.approach(g).title,/北踏板.*就位/);
  until(()=>g.active("alpha"));
  assert.match(EchoLoopUI.approach(g).title,/南踏板.*就位/);
  until(()=>g.charge>0);assert.match(EchoLoopUI.approach(g).note,/第一球/);
});
function handoff(delay){
  const s=session(4),{g,mark,at,until,rewind}=s;
  at(delay);mark("c");clearField(s);rewind();mark("a");
  assert.ok(g.carrierAt>g.tapes[0].info.at);
  assert.equal(g.readout().label,"C 接通倒數");
  until(()=>g.active("c"));assert.match(g.readout().detail,/留在 A/);
  until(()=>g.phase===1);mark("b");until(()=>g.phase===2);
  return s;
}
test("04 offers a late handoff choice and accurately predicts the passable gate",()=>{
  const {g,act,save,until,run}=handoff(41);
  act("rewind");assert.ok(g.review.late);
  assert.equal(EchoLoopUI.reviewTitle(g),"東閘開啟時間較晚");
  assert.ok(dialog(g).includes("開閘後約餘 "+(60-g.review.gateAt).toFixed(1)+" 秒"));
  assert.match(dialog(g),/重錄 A.*保留錄影/);
  const open=g.review.gateAt;save();
  assert.match(EchoLoopUI.approach(g).note,/現在點晶片/);
  act("mark","goal");until(()=>g.gateOpen[0]>=.77);assert.equal(g.time,open);
  until(()=>g.status==="won");assert.ok(g.time<53);
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
});
test("04 retaking a late handoff keeps C and an early handoff skips the warning",()=>{
  const late=handoff(41),carrier=late.g.tapes[0];
  late.act("rewind");late.act("retry");assert.equal(late.g.tapes[0],carrier);
  const early=handoff(0);early.rewind();assert.equal(early.g.tapes.length,2);
});
function airlock(){
  const s=session(5),{g,mark,at,rewind,until}=s;
  mark("a");at(18.8);mark("clear");rewind();at(21.4);mark("b");rewind();
  mark("gauge");clearField(s);until(()=>g.phase===2);
  assert.equal(g.timer,5);assert.match(EchoLoopUI.approach(g).note,/自動鎖壓/);
  assert.deepEqual(g.yard.damage,[]);
  return s;
}
test("05 repeated E confirms the exit both close to C and after leaving the console",()=>{
  for(const wait of [0,4]){
    const {g,act,at,run,until}=airlock(),locked=g.time;
    at(locked+wait);act("mark","goal");
    for(const delay of [.2,.5]){
      at(locked+wait+delay);act("use");assert.equal(g.route?.action,"goal");
    }
    until(()=>g.crossed);assert.ok(g.time-locked<5);
    assert.match(EchoLoopUI.approach(g).title,/已通過/);
    until(()=>g.status==="won");
    assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
  }
});
test("05 a player can take over manually but still has to cross before closure",()=>{
  const {g,run,until,act}=airlock(),tapes=g.tapes.slice();
  act("use");assert.equal(g.route.action,"goal");
  run.step(0,-1);assert.equal(g.route,null);
  until(()=>g.status==="caught");assert.equal(g.failureTitle,"錯過出艙時間");
  act("retry");assert.deepEqual(g.tapes,tapes);
});
function dockPair(cycle){
  const s=session(6),{g,mark,at,rewind}=s,swap=(cycle-1)*15+7.5;
  mark("a");at(swap);mark("c");rewind();
  mark("b");at(swap);mark("d");rewind();
  assert.equal(g.sync.cycle+1,cycle);
  return s;
}
test("06 waiting on E with both A and B already occupied only locks on the recorded cycle",()=>{
  for(let cycle=1;cycle<=4;cycle++){
    const s=dockPair(cycle),{g,mark,until,run}=s;
    mark("goal");assert.match(EchoLoopUI.approach(g).title,new RegExp("第 "+cycle+" 圈"));
    until(()=>g.yard.running);
    assert.ok(Math.abs(g.time-((cycle-1)*15+5.9))<.05);
    clearField(s);until(()=>g.status==="won");
    assert.equal(g.shots.length,9);assert.equal(g.shots[5].power,2);assert.equal(g.misses,0);
    assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
  }
});
test("06 arriving at E during the optional window does not start combat on its own",()=>{
  const {g,at,mark,act,until}=dockPair(4);
  at(40);assert.equal(g.canEngage,false);
  mark("goal");assert.ok(g.canEngage);act("use");act("mark","goal");
  assert.equal(g.yard.active,false);
  at(50);assert.equal(g.canEngage,false);
  until(()=>g.yard.running);assert.ok(g.time>50.8);
});
test("06 the optional encounter is a separate recorded action, with both beats still required",()=>{
  const s=dockPair(4),{g,at,mark,act,until,run}=s;
  mark("goal");at(39.9);assert.equal(g.canEngage,false);
  at(40);assert.ok(g.canEngage);act("engage");assert.equal(g.canEngage,false);
  at(43);clearField(s);assert.equal(g.phase,0);
  until(()=>g.phase===1);until(()=>g.phase===2);until(()=>g.status==="won");
  assert.ok(g.time>58.4&&g.time<58.5);
  const proof=run.proof();assert.deepEqual(EchoRecords.verify(proof),run.result());
  assert.throws(()=>EchoRecords.verify({...proof,version:5}),/invalid-run/);
  assert.throws(()=>EchoRecords.verify({...proof,events:[["engage"],...proof.events]}),/invalid-run/);
});
test("06 after an early clear, leaving E requires a return before the first beat",()=>{
  for(const back of [false,true]){
    const s=dockPair(4),{g,at,mark,act,until,run}=s;
    mark("goal");at(40);act("engage");clearField(s);
    for(let n=0;n<10;n++)run.step(-1,0);
    assert.equal(g.returnStation,"goal");
    if(back){mark("goal");until(()=>g.status==="won");}
    else{until(()=>g.status==="caught");assert.match(g.failureBody,/第一拍/);}
  }
});
test("07 an intentional retry restores the operator and records one local reason",()=>{
  const {g,run,act,until,at,mark,rewind}=session(7);
  mark("a");rewind();const carrier=g.tapes[0];at(18);mark("source");
  until(()=>g.bridgeOpen);act("mark","shelf");until(()=>g.yard.health===2);
  const t=g.time;assert.equal(run.retries,0);act("retry");
  assert.deepEqual(run.lastRetry,{time:t,health:2,reason:"主動重試戰鬥"});
  assert.equal(run.retries,1);assert.equal(g.tapes[0],carrier);
  assert.equal(g.round,2);assert.equal(g.time,0);assert.equal(g.yard.active,false);
});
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
test("all twelve covers and every script embedded in the web release can be served and parsed",async()=>{
  const get=path=>worker.fetch(new Request("https://echo.test/"+path),{});
  const entry=await get("");
  assert.equal(entry.headers.get("Cache-Control"),"no-store");
  const page=await entry.text();
  const [,sheet,release]=page.match(/href="(interface\.([0-9a-f]{16})\.css)"/);
  assert.ok(page.includes('href="dispatch.'+release+'.css"'));
  assert.equal(await (await get("dispatch."+release+".css")).text(),readFileSync("dist/dispatch.css","utf8"));
  const selection=await (await get("dispatch."+release+".js")).text();
  const covers=Array.from(selection.matchAll(/"(assets\/station-(?:[1-9]|1[0-2])\.webp)"/g),m=>m[1]);
  assert.equal(new Set(covers).size,12);
  for(const cover of covers){
    const asset=await get(cover);
    assert.equal(asset.status,200);assert.equal(asset.headers.get("Content-Type"),"image/webp");
    assert.equal((await asset.arrayBuffer()).byteLength,readFileSync("dist/"+cover).length);
  }
  assert.equal(await (await get(sheet)).text(),readFileSync("dist/interface.css","utf8"));
  for(const [,file] of page.matchAll(/<script defer src="([^"]+)"/g)){
    assert.ok(file.endsWith("."+release+".js"),file);
    const response=await get(file);assert.equal(response.status,200);
    const code=await response.text();
    assert.equal(code,readFileSync("dist/"+file.replace("."+release+".js",".js"),"utf8"));
    new vm.Script(code,{filename:file});
  }
});
