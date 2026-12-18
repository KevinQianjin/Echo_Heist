import test from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import {openLocalDatabase} from "../tools/local-d1.mjs";
import "../dist/replay.js";

function player(quiz=false,defend=true) {
  const g=EchoCampaign.createMission(7);
  g.quizEnabled=quiz;g.start();
  const run=new EchoRecords.Attempt(g),history=new EchoReplay.History();
  history.capture(g);
  function act(name,...args){run.act(name,...args);history.capture(g);}
  function step(){
    if(defend&&g.yard.running){
      const y=g.yard;
      if(y.orbs.some(o=>!o.reflected)&&!(y.ready.reflect>g.time))act("ability","reflect");
      if(y.energy>=6&&!g.player.giant)act("ability","super");
      if(!g.charging&&y.allows(g,y.pick(g)))act("pulse");
    }
    run.step(0,0);history.capture(g);
  }
  function until(check){
    for(let i=0;i<1750&&!check();i++)step();
    assert.ok(check(),g.message);
  }
  function mark(id){act("mark",id);until(()=>!g.route);}
  function answer(){act("answer",true);act("advance");}
  function rewind(){
    act("rewind");
    if(g.status==="question"){assert.equal(g.pendingQuiz,"rewind");answer();}
    assert.equal(g.status,"rewinding");until(()=>g.status==="playing");
  }
  function ride(){mark("car");until(()=>g.liftY===g.level.upper);}
  function operator(){mark("a");assert.equal(g.shotTarget,null);}
  return {g,run,history,act,step,until,mark,answer,rewind,ride,operator};
}

for(const quiz of [false,true]){
  test("the same core crosses a rewind and produces a verified "+(quiz?"PolyU":"classic")+" score", async()=>{
    const {g,run,mark,ride,rewind,answer,operator}=player(quiz,true);
    operator();rewind();mark("source");assert.equal(g.cargo,"carried");
    ride();mark("shelf");assert.equal(g.cargo,"shelf");assert.equal(g.storedRound,2);
    mark("shelf");assert.equal(g.cargo,"shelf");assert.equal(g.gatePowered(),false);
    rewind();assert.equal(g.cargo,"shelf");mark("source");assert.equal(g.cargo,"shelf");
    ride();mark("shelf");assert.ok(g.boost);assert.equal(g.gatePowered(),true);mark("goal");
    if(quiz){assert.equal(g.status,"question");assert.equal(g.pendingQuiz,"finish");answer();}
    assert.equal(g.status,"won");
    const result=run.result();
    assert.deepEqual(EchoRecords.verify(run.proof()),result);
    assert.equal(result.medal,"gold");assert.equal(result.perfect,quiz);
    const book=new EchoRecords.Book(null),completed=new Set([1,2,3,4,5,6]);
    for(const id of completed)book.write("medal/"+id+"/classic","gold");
    assert.ok(book.earned(completed).has("goldSet"));
    assert.ok(book.earned(completed).has("campaign"));
    assert.equal(result.paired,true);assert.equal(result.misses,0);
    book.write("best/7/"+result.mode,{ticks:10,retries:0,proof:{version:1}});
    book.write("relay/7/"+result.mode,{ticks:20,retries:0,proof:{version:2}});
    book.write("bridge/7/"+result.mode,{ticks:30,retries:0,proof:{version:3}});
    book.write("yard/7/"+result.mode,{ticks:40,retries:0,proof:{version:4}});
    assert.equal(book.best(7,result.mode,"yard").ticks,40);
    const receipt=book.finish(run,completed);
    assert.equal(book.best(7,result.mode,"bridge").ticks,30);
    assert.equal(book.best(7,result.mode,"relay").ticks,20);
    assert.equal(book.best(7,result.mode).ticks,result.ticks);
    assert.equal(book.best(7,result.mode,true).ticks,10);
    assert.ok(receipt.added.includes("marksman"));assert.ok(receipt.added.includes("duo"));
    assert.throws(()=>EchoRecords.verify({...run.proof(),version:1}),/invalid-run/);
    assert.throws(()=>EchoRecords.verify({...run.proof(),version:2}),/invalid-run/);
    assert.throws(()=>EchoRecords.verify({...run.proof(),version:3}),/invalid-run/);
    assert.throws(()=>EchoRecords.verify({...run.proof(),events:run.events.map(e=>e[0]==="pulse"?["pulse",true]:e)}),/invalid-run/);
    assert.ok(receipt.added.includes("courier"));assert.equal(completed.size,7);

    const db=openLocalDatabase();
    try {
      const url="https://game.example",env={DB:db};
      await db.prepare("INSERT INTO scores (player,level,mode,nickname,ticks,retries,medal) VALUES (?,?,?,?,?,?,?)")
        .bind("one",7,result.mode,"原版",10,0,"gold").run();
      await db.prepare("INSERT INTO scores (player,level,mode,nickname,ticks,retries,medal) VALUES (?,?,?,?,?,?,?)")
        .bind("one",7,"relay-"+result.mode,"舊接力",20,0,"gold").run();
      await db.prepare("INSERT INTO scores (player,level,mode,nickname,ticks,retries,medal) VALUES (?,?,?,?,?,?,?)")
        .bind("one",7,"bridge-"+result.mode,"光橋",30,0,"gold").run();
      await db.prepare("INSERT INTO scores (player,level,mode,nickname,ticks,retries,medal) VALUES (?,?,?,?,?,?,?)")
        .bind("one",7,"yard-"+result.mode,"舊對戰",40,0,"gold").run();
      const yard=await worker.fetch(new Request(url+"/api/standings?level=7&legacy=4&mode="+result.mode),env);
      assert.deepEqual((await yard.json()).entries.map(r=>r.ticks),[40]);
      const upload=await worker.fetch(new Request(url+"/api/scores",{
        method:"POST",headers:{"oai-authenticated-user-id":"one","content-type":"application/json"},
        body:JSON.stringify({nickname:"接力手",proof:run.proof()})}),env);
      assert.equal(upload.status,200);assert.equal((await upload.json()).mine.rank,1);
      const ranked=await worker.fetch(new Request(url+"/api/standings?level=7&mode="+result.mode),env);
      assert.deepEqual((await ranked.json()).entries.map(r=>r.ticks),[result.ticks]);
      const old=await worker.fetch(new Request(url+"/api/standings?level=7&legacy=1&mode="+result.mode),env);
      assert.deepEqual((await old.json()).entries.map(r=>r.ticks),[10]);
      const relay=await worker.fetch(new Request(url+"/api/standings?level=7&legacy=2&mode="+result.mode),env);
      assert.deepEqual((await relay.json()).entries.map(r=>r.ticks),[20]);
      const bridge=await worker.fetch(new Request(url+"/api/standings?level=7&legacy=3&mode="+result.mode),env);
      assert.deepEqual((await bridge.json()).entries.map(r=>r.ticks),[30]);
    }finally{db.close();}
  });
}

for(const quiz of [false,true]){
  test("both lift rides are preserved, but waiting no longer defeats the guards, quiz="+quiz,()=>{
    const {g,run,mark,ride,rewind,step,until,act}=player(quiz,false);
    mark("a");rewind();assert.ok(g.guarded);
    mark("source");ride();act("mark","shelf");until(()=>g.yard.running);
    for(let i=0;i<670;i++)step();
    assert.equal(g.yard.charge,0);assert.equal(g.storedRound,0);
    assert.equal(g.yard.running,true);assert.equal(g.gatePowered(),false);
    assert.ok(!run.events.some(e=>e[0]==="pulse"));
    assert.throws(()=>EchoRecords.verify(run.proof()),/invalid-run/);
  });
}

test("the bridge activates on recorded power, without a target during the approach",()=>{
  const {g,act,mark,until,rewind}=player();
  mark("source");assert.equal(g.cargo,"source");
  mark("a");act("pulse");assert.equal(g.shots.length,0);
  rewind();
  const recording=JSON.stringify(g.tapes[0]);
  mark("source");assert.equal(g.shotTarget,null);
  assert.equal(g.lit.gold,undefined);until(()=>g.bridgeOpen);
  assert.ok(g.powered&&g.lit.gold);assert.equal(JSON.stringify(g.tapes[0]),recording);
});

test("the recorded escort relays shots, opens the express lane and verifies on the server",()=>{
  const {g,act,step,mark,until,rewind,run,operator}=player();
  operator();rewind();mark("source");until(()=>g.bridgeOpen);
  act("mark","shelf");until(()=>g.player.layer==="ramp");
  assert.ok(g.cargo==="carried"&&g.player.y>0&&g.player.y<2);
  assert.equal(g.shotTarget,null);until(()=>!g.route);
  assert.equal(g.liftY,0);assert.equal(g.cargo,"shelf");
  rewind();assert.equal(g.tapes.length,2);assert.ok(g.echoShots.length>0);
  act("mark","shelf");until(()=>g.yard.boss);
  assert.equal(g.boost,false);assert.equal(g.yard.boss.max,9);
  until(()=>g.yard.boss.fast);until(()=>!g.route);
  assert.equal(g.boost,true);assert.equal(g.gatePowered(),true);
  act("mark","goal");const start=g.time;
  for(let n=0;n<100&&g.status!=="won";n++)step();
  assert.ok(g.time-start<1.7);
  const result=EchoRecords.verify(run.proof());
  assert.equal(result.paired,true);assert.equal(result.tags,9);assert.ok(result.points>1000);
  assert.throws(()=>EchoRecords.verify({...run.proof(),events:run.events.filter(e=>e[0]!=="pulse")}),/invalid-run/);
  g.reset();assert.equal(g.bridgeOpen,false);assert.equal(g.stylePoints,0);
});

test("requesting B or the exit continues across the lift, while steering cancels an automatic route",()=>{
  const {g,run,mark,rewind,act,until}=player();
  mark("a");rewind();mark("source");
  act("mark","shelf");assert.equal(g.route.action,"car");
  run.step(-1,0);assert.equal(g.trip,null);assert.equal(g.route,null);
  act("mark","shelf");until(()=>g.cargo==="shelf");assert.equal(g.storedRound,2);
  rewind();act("mark","goal");until(()=>g.status==="won");
  const score=EchoRecords.verify(run.proof());
  assert.ok(score.hits>0);assert.ok(!g.trip);
});

test("the express route can collect and dispatch with one destination, even after a missed shot",()=>{
  const {g,run,mark,rewind,act,until,operator}=player();
  operator();rewind();mark("source");until(()=>g.bridgeOpen);
  mark("shelf");rewind();
  assert.equal(g.goal(),"goal");assert.match(g.rewindHint(),/點出口.*經 B/);
  assert.match(g.readout().detail,/點出口.*經 B/);
  act("mark","goal");assert.match(g.readout().detail,/經 B.*出口/);
  until(()=>g.yard.running);act("pulse",99000,99000,99000);
  until(()=>g.gatePowered());assert.ok(g.route);until(()=>g.status==="won");
  assert.equal(EchoRecords.verify(run.proof()).misses,1);
});

test("combos reset after a miss or timeout and continue past the fifth hit",()=>{
  const {g,act,until,mark,rewind}=player(false,false);
  mark("a");rewind();mark("source");act("mark","shelf");until(()=>g.yard.running);
  for(let i=0;i<6;i++){act("pulse");until(()=>!g.charging);}
  assert.equal(g.chain,6);assert.equal(g.maxCombo,6);assert.equal(g.stylePoints,2100+g.stats.tags*250);
  act("pulse",72000,1200,9000);until(()=>!g.charging);assert.equal(g.chain,0);
  act("pulse");until(()=>!g.charging);assert.equal(g.chain,1);
  const before=g.time;until(()=>g.time>before+1.8);assert.equal(g.chain,0);
});

test("bridge, character and accuracy rewards survive the new guard rules",()=>{
  const {g,run,operator,mark,ride,rewind,until}=player(false,true);
  operator();rewind();mark("source");ride();mark("shelf");rewind();
  assert.ok(g.paired);assert.equal(g.shotTarget,null);
  ride();mark("shelf");mark("goal");
  const score=EchoRecords.verify(run.proof());assert.equal(score.paired,true);
  assert.equal(score.misses,0);assert.equal(score.medal,"gold");
  const book=new EchoRecords.Book(null),completed=new Set([1,2,3,4,5,6]);
  for(const id of completed)book.write("dragon/"+id,true);
  const awards=book.finish(run,completed,"nailong").added;
  for(const id of ["marksman","duo","perfectRelay","dragon"])assert.ok(awards.includes(id),id);
});

test("missing a moving target cannot block the B handoff or dispatch",()=>{
  const {g,run,operator,mark,act,ride,rewind,until}=player();
  operator();rewind();mark("source");ride();mark("shelf");rewind();
  ride();act("mark","shelf");until(()=>g.yard.running);act("pulse",70000,20000,70000);until(()=>!g.charging);
  assert.equal(g.misses,1);assert.equal(g.gatePowered(),false);
  until(()=>!g.route);assert.equal(g.cargo,"carried");assert.equal(g.gatePowered(),true);
  mark("goal");assert.equal(EchoRecords.verify(run.proof()).misses,1);
  const book=new EchoRecords.Book(null);
  assert.ok(!book.finish(run,new Set(),"courier").added.includes("marksman"));
});

test("retry restores the last valid cargo station, and restarting clears it",()=>{
  const {g,mark,act,ride,rewind,operator}=player();
  operator();rewind();mark("source");act("retry");assert.equal(g.cargo,"source");
  mark("source");ride();mark("shelf");act("retry");assert.equal(g.cargo,"shelf");assert.equal(g.released,false);
  ride();mark("shelf");assert.equal(g.cargo,"shelf");
  rewind();ride();mark("shelf");assert.ok(g.boost);assert.equal(g.cargo,"carried");act("retry");assert.equal(g.cargo,"shelf");assert.equal(g.gatePowered(),false);
  ride();mark("shelf");rewind();assert.equal(g.cargo,"shelf");
  g.reset();g.start();assert.equal(g.cargo,"source");assert.equal(g.storedRound,0);assert.equal(g.round,1);
});

test("an unstored carried core returns to its source on rewind",()=>{
  const {g,mark,rewind,operator}=player();
  operator();rewind();mark("source");assert.equal(g.cargo,"carried");rewind();assert.equal(g.cargo,"source");assert.equal(g.storedRound,0);
});

test("a recorded operator leaving A causes a real failure and a bounded five-second replay",()=>{
  const {g,run,history,act,step,until,mark,rewind,operator}=player();
  operator();until(()=>g.time>=6);mark("source");rewind();
  until(()=>g.time>=3);mark("source");mark("car");
  until(()=>g.status==="caught");
  const clip=history.lastFailure,frames=clip.frames,last=frames.at(-1);
  assert.equal(clip.title,"升降台半途停機");assert.equal(clip.round,2);
  assert.equal(frames.length,151);assert.ok(Math.abs(last.time-frames[0].time-5)<1e-9);
  assert.deepEqual(last.player,{x:g.player.x,y:g.player.y,z:g.player.z});
  assert.equal(last.lift,g.liftY);assert.ok(last.lift>0&&last.lift<g.level.upper);assert.equal(last.caught,true);
  for(const f of frames){
    const echo=EchoSim.readTape(g.tapes[0],f.time);
    assert.deepEqual(f.echoes[0],{id:g.tapes[0].id,x:echo.x,y:echo.y,z:echo.z});
  }
  const events=EchoReplay.events(clip),lost=events.find(e=>e.text==="A 供電踏板斷開");
  assert.ok(lost);assert.equal(events.at(-1).text,clip.title);
  assert.ok(Math.abs(last.time-lost.time-1)<=EchoSim.STEP+.0001);
  const before=JSON.stringify(run.proof());
  for(let i=0;i<10;i++){step();EchoReplay.events(clip);}
  assert.equal(JSON.stringify(run.proof()),before);assert.equal(history.lastFailure,clip);
  act("retry");assert.equal(history.lastFailure,null);assert.equal(g.cargo,"source");
  assert.equal(g.guarded,false);operator();rewind();assert.equal(g.guarded,true);
  mark("source");mark("car");until(()=>g.onTop);
});

test("a short warehouse failure shows only the captured part of this loop",()=>{
  const g=EchoCampaign.createMission(1);g.start();
  const history=new EchoReplay.History();history.capture(g);
  // Start inside the patrol cone to cover a short clip without loading another mission's log.
  for(let i=0;i<60&&g.status==="playing";i++){
    const drone=EchoSim.patrolAt(g.time+EchoSim.STEP);
    Object.assign(g.player,{x:drone.x+Math.sin(drone.angle),z:drone.z+Math.cos(drone.angle),y:EchoSim.H,layer:"upper"});
    g.tick(EchoSim.STEP);history.capture(g);
  }
  assert.equal(g.status,"caught");assert.equal(history.lastFailure.title,"被巡邏機發現");
  assert.equal(history.lastFailure.frames[0].time,0);assert.ok(history.lastFailure.frames.length<151);
  assert.ok(EchoReplay.events(history.lastFailure).some(e=>e.text==="巡邏機開始警戒"));
});
