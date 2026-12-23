import test from "node:test";
import assert from "node:assert/strict";
import {openLocalDatabase} from "../tools/local-d1.mjs";
import worker from "../dist/server/index.js";
import "../dist/pilot.js";
import "../dist/city-map.js";
import "../dist/loop-ui.js";
import model from "../models/pilot.json" with {type:"json"};
import legacy from "./fixtures/campus-1.10.3.json" with {type:"json"};

function play(id){
  const g=EchoCampaign.createMission(id);
  g.start();
  const attempt=new EchoRecords.Attempt(g),pilot=new EchoPilot.Pilot(g,model.policies[id]);
  function until(ready,auto=false,n=2000){
    for(let j=0;j<n&&!ready();j++){
      if(auto)pilot.decide(attempt);
      attempt.step(0,0);
    }
    assert.ok(ready(),id+" at "+g.time+" "+g.goal()+" "+g.status);
  }
  function go(target){
    attempt.act("mark",target);
    until(()=>!g.route||g.status==="won");
    if(g.status==="playing")attempt.step(0,0);
  }
  return {g,attempt,until,go};
}
test("chapter switch reroutes both SVG strokes on the cached map, all five sites have map anchors",()=>{
  const canvas={dataset:{built:"1"}},line={setAttribute(k,v){this[k]=v;}},dash={...line};
  EchoCityMap.draw(canvas,line,dash);
  const old=line.d;
  EchoCityMap.draw(canvas,line,dash,true);
  assert.equal(line.d,dash.d);assert.notEqual(line.d,old);
  for(const l of EchoCampaign.levels.slice(7)){
    assert.ok(l.campus);assert.ok(line.d.includes(EchoCityMap.positions[l.id].join(" ")));
  }
  EchoCityMap.draw(canvas,line,dash,false);assert.equal(line.d,old);
});
test("a pad without its scanner never consumes a tape, even at timeout",()=>{
  const {g,go,attempt,until}=play(11);
  // Approach from the bridge side. The direct route brushes the scanner.
  attempt.act("point",-6.75,0);until(()=>!g.route);
  go("a");attempt.act("rewind");
  assert.equal(g.tapes.length,0);
  assert.equal(g.goal(),"p");
  assert.match(g.readout().detail,/P → A.*Q → B/);
  assert.notEqual(g.readout().detail,g.instructions().note);
  assert.deepEqual(g.level.marks.filter(m=>g.showMarker(m.id)).map(m=>m.id),["p"]);
  assert.ok(EchoLoopUI.approach(g,true).title.includes("描線"));
  until(()=>g.status==="review");
  assert.equal(g.canChoose(0),false);
  attempt.act("retry");go("p");go("a");
  until(()=>g.status==="review");
  assert.ok(g.canChoose(0));attempt.act("save",0);
  until(()=>g.status==="playing");
  assert.equal(g.tapes.length,1);assert.equal(g.goal(),"q");
  assert.ok(g.hasOtherRole("a"));assert.ok(g.tapes[0].flags.p);
});
test("retaking a campus track preserves its partner, including a restored scan",()=>{
  const {g,attempt,until}=play(12);
  until(()=>g.pair&&g.status==="playing",true);
  const [a,b]=g.tapes;
  attempt.act("retake",a.id);
  assert.equal(g.goal(),"p");assert.equal(g.tapes[0],b);
  attempt.act("restore");
  assert.deepEqual(g.tapes,[a,b]);assert.equal(g.goal(),"hub");
});
for(const id of [8,9,10,11,12])test("campus "+id+" retries to C with a slow echo, stops before combat and verifies every tick",()=>{
  const {g,attempt,until}=play(id);
  until(()=>g.time>=24);
  until(()=>g.pair&&g.status==="playing",true);
  assert.equal(g.slowTape.info.role,"a");
  const tapes=g.tapes.slice();
  assert.equal(g.waitSteps,0);
  attempt.act("mark","hub");
  until(()=>g.waitSteps>0);
  assert.equal(g.near(),"hub");
  assert.ok(g.waitSteps>15*30);
  assert.match(g.instructions().note,/秒後同步/);
  const firstAt=g.time;
  until(()=>g.yard.running);
  assert.equal(g.waitSteps,0);
  until(()=>g.status==="caught"||g.status==="review");
  assert.ok(EchoLoopUI.canRetryHub(g));
  const start=attempt.ticks;
  EchoLoopUI.retryHub(attempt);
  assert.equal(attempt.retries,1);
  assert.equal(g.status,"playing");
  assert.deepEqual(g.tapes,tapes);
  assert.equal(g.near(),"hub");
  assert.ok(g.time>firstAt&&Math.abs(g.time+1-g.slowTape.info.at)<.04);
  assert.equal(g.yard.active,false);
  assert.equal(g.waitSteps,0);
  assert.equal(attempt.ticks-start,Math.round(g.time*30));
  assert.ok(!EchoLoopUI.canRetryHub(g));
  until(()=>g.status==="won",true);
  assert.deepEqual(EchoRecords.verify(attempt.proof()),attempt.result());
});
test("08 north and south bells follow their coordinates, arrival uses continuous contact even on a moving pad occupant",()=>{
  const {g,attempt,go,until}=play(8);
  assert.equal(g.level.labels.a,"A 北鐘");
  assert.equal(g.level.labels.b,"B 南鐘");
  assert.ok(g.level.points.a.z<0&&g.level.points.b.z>0);
  assert.match(EchoLoopUI.approach(g,false,true).note,/Alt/);
  assert.doesNotMatch(EchoLoopUI.approach(g,true,true).note,/Alt/);
  assert.doesNotMatch(EchoLoopUI.approach(g,false,false).note,/Alt/);
  go("a");
  const arrival=g.describeRecording().at;
  until(()=>g.time>23);
  attempt.step(0,1);
  assert.equal(g.instructions().tone,"safe");
  attempt.act("rewind");
  assert.equal(g.tapes[0].info.at,arrival);
  assert.equal(g.slowTape,null);
});
test("HKU's pool and bank rails block both direct movement and map routes, with both bridges usable",()=>{
  const {g,attempt}=play(8);
  for(const [bank,dir] of [[-6.05,1],[-2.23,-1]]){
    Object.assign(g.player,{x:bank-dir,z:0});
    for(let j=0;j<45;j++)attempt.step(dir,0);
    assert.ok((bank-g.player.x)*dir>=.4);
    assert.equal(g.pathTo(bank-dir*.1,0),null);
    for(const z of [-3,3]){
      const path=g.pathTo(-4,z);
      assert.ok(path?.length);
      assert.ok(path.every(p=>g.valid(p.x,p.z,0)));
    }
  }
  for(let i=-604;i<=-224;i+=2)for(let j=-209;j<=209;j+=2)
    assert.equal(g.valid(i/100,j/100,0),false);
});
test("old 1.10.3 bridge recordings verify at their original times without changing new routes",()=>{
  for(const {proof,result} of legacy){
    assert.deepEqual(EchoRecords.verify(proof),result);
    assert.throws(()=>EchoRecords.verify({...proof,version:8}),/invalid-run/);
    const {g,attempt,until}=play(proof.level);
    assert.equal(g.valid(-4,g.level.paths[0][2]+.1,0),false);
    until(()=>g.status==="won",true);
    assert.equal(attempt.proof().version,8);
    assert.deepEqual(EchoRecords.verify(attempt.proof()),attempt.result());
  }
});
test("an early campus rewind identifies the missing step without spending a slot",()=>{
  for(const id of [8,9,10,11,12]){
    const {g,go,attempt}=play(id);
    for(const target of g.level.tracks.a){
      attempt.act("rewind");
      assert.match(g.message,/尚未/);
      assert.ok(g.message.includes(g.level.labels[target]));
      assert.equal(g.tapes.length,0);
      assert.equal(g.status,"playing");
      go(target);
    }
    assert.equal(g.rewindBlock,"");
    attempt.act("rewind");assert.equal(g.tapes.length,1);
  }
});
test("09 bridge assist eases past both edges in either direction, without bypassing a closed gate",()=>{
  for(const sign of [-1,1])for(const dir of [1,-1]){
    const {g,attempt}=play(9);
    Object.assign(g.player,{x:dir===1?-6.12:-2.17,z:sign*1.18});
    for(let n=0;n<46;n++){
      const v=g.bridgeInput({x:dir,z:0});
      assert.ok(Math.abs(Math.hypot(v.x,v.z)-1)<1e-8);
      attempt.step(v.x,v.z);
      assert.ok(g.valid(g.player.x,g.player.z,g.player.y));
    }
    assert.ok(dir===1?g.player.x>-2:g.player.x<-6.4);
    Object.assign(g.player,{x:5.19,z:g.level.gate+sign*1.19});
    assert.deepEqual(g.bridgeInput({x:.5,z:-.5}),{x:.5,z:-.5});
    for(let n=0;n<50;n++){
      const v=g.bridgeInput({x:1,z:0});
      attempt.step(v.x,v.z);
    }
    assert.ok(g.player.x>5.4&&g.player.x<g.level.gates[0].x-.33);
  }
});
for(const id of [9,12])test("operation "+id+" re-arms beyond an expired gate with both tapes and the cleared yard intact",()=>{
  const {g,go,until,attempt}=play(id);
  until(()=>g.yard.done,true);
  const tapes=g.tapes.slice(),tags=g.stats.tags;
  if(id===12){go("e");assert.equal(g.part,0);assert.equal(g.timer,0);}
  for(const station of g.level.after)go(station);
  assert.ok(g.latched);assert.ok(g.timer>0);
  attempt.act("point",7.86,g.level.gate);
  until(()=>!g.route);assert.ok(g.player.x>7);
  until(()=>!g.timer);
  assert.ok(!g.latched);assert.ok(g.player.x<g.level.gates[0].x);
  assert.equal(g.goal(),g.level.after[0]);assert.equal(g.yard.done,true);
  assert.deepEqual(g.tapes,tapes);
  for(const station of g.level.after)go(station);
  go("goal");
  assert.equal(g.status,"won");assert.equal(g.stats.tags,tags);
  assert.deepEqual(EchoRecords.verify(attempt.proof()),attempt.result());
});
test("the sundial supports timed keyboard interaction even without automatic alignment",()=>{
  const {g,attempt,until}=play(10);
  until(()=>g.yard.done,true);
  assert.equal(g.near(),"hub");assert.equal(g.autoDial,false);
  until(()=>!g.aligned);attempt.act("use");assert.ok(!g.latched);
  until(()=>g.aligned);attempt.act("use");assert.ok(g.latched);
  const {x,z}=g.level.points.goal;
  attempt.act("point",x,z);until(()=>g.status==="won");
  assert.deepEqual(EchoRecords.verify(attempt.proof()),attempt.result());
});
test("old seven-level awards survive expansion, campus awards require the correct five wins",()=>{
  const book=new EchoRecords.Book(),completed=new Set([1,2,3,4,5,6,7]);
  for(const n of completed)book.write("medal/"+n+"/classic","gold");
  assert.ok(book.earned(completed).has("allSeven"));
  assert.ok(book.earned(completed).has("goldSeven"));
  for(let n=8;n<=12;n++){
    assert.ok(!book.earned(completed).has("campus"));
    const {attempt,g,until}=play(n);
    until(()=>g.status==="won",true);
    book.finish(attempt,completed,"courier");
  }
  for(const award of ["campus","campusGold","all12"])assert.ok(book.earned(completed).has(award),award);
});
test("campus boards accept verified runs and isolate campuses, quiz modes and city history",async()=>{
  const env={DB:openLocalDatabase()};
  const send=(path,data)=>worker.fetch(new Request("https://game.example/api/"+path,{
    method:data?"POST":"GET",headers:{"content-type":"application/json","oai-authenticated-user-id":"tester"},
    body:data&&JSON.stringify(data)}),env);
  try{
    for(const id of [8,9,10,11,12]){
      const {attempt,g,until}=play(id);
      until(()=>g.status==="won",true);
      const res=await send("scores",{nickname:"新生",proof:attempt.proof()});
      assert.equal(res.status,200);assert.equal((await res.json()).mine.rank,1);
      for(const [level,mode] of [[id,"polyu"],[7,"classic"]]){
        const other=await send("standings?level="+level+"&mode="+mode);
        assert.deepEqual((await other.json()).entries,[]);
      }
    }
    assert.equal((await send("standings?level=13&mode=classic")).status,400);
  }finally{env.DB.close();}
});
