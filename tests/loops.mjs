import assert from "node:assert/strict";
import test from "node:test";
import "../dist/server/index.js";
import "../dist/loop-ui.js";
import "../dist/academy.js";

function session(level=1,quiz=false){
  const g=EchoCampaign.createMission(level);
  g.quizEnabled=quiz;g.start();
  const run=new EchoRecords.Attempt(g);
  const act=(...args)=>run.act(...args);
  const until=(condition,max=1900)=>{
    for(let i=0;i<max&&!condition();i++)run.step(0,0);
    assert.ok(condition(),g.status+" "+g.time+" "+g.message);
  };
  const mark=name=>{act("mark",name);until(()=>!g.route);};
  const settle=()=>until(()=>g.status==="playing");
  function crane(){
    mark("crane");
    until(()=>g.yard.running);
    act("pulse");
    until(()=>g.yard.done);
    if(!g.player.use)act("use");
    assert.equal(g.player.use,"crane");
  }
  const rewind=()=>{act("rewind");settle();};
  const lift=()=>{mark("lift");until(()=>g.liftY===EchoSim.H);};
  const lock=()=>{lift();mark("lock");assert.equal(g.player.use,"lock");};
  const win=()=>{lift();until(()=>g.door>=.76);mark("core");assert.equal(g.status,"won");};
  return {g,run,act,until,mark,settle,crane,rewind,lift,lock,win};
}

test("completed routes keep their own final objective instead of the opening instructions",()=>{
  const {g,crane,rewind,lock,win}=session();
  crane();rewind();lock();rewind();win();
  assert.deepEqual(EchoLoopUI.completed(g),{heading:g.level.won,note:"行動完成",step:"5 / 5"});
  const secret=EchoLoopUI.completed({level:g.level,ventUsed:true});
  assert.equal(secret.step,"2 / 2");assert.match(secret.note,/秘密通道/);
  for(const level of EchoCampaign.levels.slice(1)){
    const result=EchoLoopUI.completed({level});
    assert.equal(result.heading,level.won);
    assert.equal(result.step,level.tasks.length+" / "+level.tasks.length);
  }
});
test("touch prompts name buttons and preserve station letters",()=>{
  assert.match(EchoLoopUI.touchMessage(EchoCampaign.levels[0].welcome),/點「倒帶」/);
  assert.equal(EchoLoopUI.touchMessage("站在 E，按 E"),"站在 E，點「互動」");
  assert.equal(EchoLoopUI.touchMessage("按住 T 四倍快轉"),"按住「加速等待」四倍快轉");
  assert.equal(EchoLoopUI.touchMessage("站在 A 按 R 倒帶。"),"站在 A 點「倒帶」。");
});

test("ten consecutive timeouts preserve the same A and B echoes, then allow a verified clear",()=>{
  const {g,run,act,until,crane,lock,rewind,win}=session();
  crane();rewind();lock();rewind();
  const pair=g.tapes.slice();
  for(let i=0;i<10;i++){
    until(()=>g.status==="review");
    assert.ok(g.review.timeout);
    assert.equal(g.time,60);
    assert.equal(g.round,3);
    const ticks=run.ticks;
    for(let j=0;j<60;j++)run.step(1,0);
    assert.equal(run.ticks,ticks);
    assert.equal(g.tapes[0],pair[0]);assert.equal(g.tapes[1],pair[1]);
    act("retry");
    assert.equal(EchoLoopUI.guide(g,false).title,"取走時間核心");
  }
  win();
  assert.equal(run.result().retries,10);
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
});
test("a full bank can cancel, replace a specific echo, and retake or restore just that operator",()=>{
  const {g,run,act,until,crane,lock,rewind,win,settle}=session();
  crane();rewind();lock();rewind();
  const [a,b]=g.tapes;
  until(()=>g.time>1);act("rewind");
  assert.equal(g.status,"review");assert.equal(g.canChoose(999),false);
  const position=g.player,time=g.time;
  act("cancel");
  assert.equal(g.player,position);assert.equal(g.time,time);
  assert.equal(g.tapes[0],a);assert.equal(g.tapes[1],b);
  act("retake",a.id);assert.equal(g.goal(),"crane");
  assert.deepEqual(g.tapes,[b]);
  act("restore");assert.deepEqual(g.tapes,[a,b]);
  lock();act("rewind");act("save",b.id);settle();
  assert.equal(g.tapes[0],a);assert.notEqual(g.tapes[1].id,b.id);
  const newer=g.tapes[1];
  act("retake",a.id);crane();rewind();
  assert.equal(g.tapes[0],newer);assert.equal(g.retaking,null);assert.equal(g.goal(),"core");
  win();
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
  const bad=structuredClone(run.proof());
  bad.events.find(e=>e[0]==="save")[1]=999;
  assert.throws(()=>EchoRecords.verify(bad),/invalid-run/);
});
test("late recording uses the start of the last uninterrupted hold, with an explicit override",()=>{
  const {g,act,until,crane,settle}=session();
  until(()=>g.time>=52);crane();act("rewind");
  assert.equal(g.status,"review");assert.ok(g.review.late);
  assert.ok(g.review.left<1.5&&g.review.left>=0);
  act("save",0);settle();
  assert.ok(g.craneStart>52);
  assert.equal(EchoLoopUI.guide(g,false).voice,"late");
  act("retake",g.tapes[0].id);
  crane();until(()=>g.time>54);act("rewind");settle();
  assert.ok(g.craneStart<5);
  act("mark","lift");until(()=>g.liftY===EchoSim.H);
  assert.ok(Math.abs(g.time-g.craneStart-EchoSim.ASCENT)<.10);
});
test("timeout save in PolyU mode waits for the same quizzes and remains verifiable",()=>{
  const {g,run,act,until,crane,lock,rewind,lift,mark,settle}=session(1,true);
  crane();until(()=>g.status==="review");
  assert.equal(g.review.late,false);assert.equal(g.review.role,"crane");
  act("save",0);assert.equal(g.status,"question");assert.equal(g.tapes.length,0);
  act("answer",true);act("advance");settle();
  lock();rewind();lift();until(()=>g.door>=.76);mark("core");
  assert.equal(g.pendingQuiz,"finish");act("answer",true);act("advance");
  assert.equal(g.status,"won");assert.equal(run.result().perfect,true);
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
});
test("leaving a console before rewinding never claims a held switch",()=>{
  const {g,run,act,crane,settle}=session();
  crane();act("use");act("use");assert.equal(g.player.use,"crane");
  run.step(0,1);assert.ok(g.flags.crane);assert.equal(g.goal(),"crane");
  act("rewind");assert.equal(g.review.partial,true);
  act("save",0);settle();assert.equal(g.goal(),"crane");assert.equal(g.craneStart,null);
  assert.equal(EchoLoopUI.guide(g,false).title,"吊車操作員");
});
test("E approaches a reachable console just outside its radius and never operates another floor",()=>{
  const {g,act,until}=session();
  Object.assign(g.player,{x:-4.35,z:1.88});
  assert.equal(g.near(),null);assert.equal(g.nearbyStation(),"crane");
  act("use");assert.equal(g.route.action,"crane");
  until(()=>g.yard.running);
  act("pulse");until(()=>g.yard.done);
  act("use");assert.equal(g.player.use,"crane");
  Object.assign(g.player,{x:1.24,z:-.41,y:1.5,layer:"lift",use:null});
  g.liftY=1.5;assert.equal(g.nearbyStation(),null);
});
test("every mission offers an explicit decision at zero, including the depot",()=>{
  for(let level=1;level<=7;level++){
    const {g,act,until}=session(level);
    until(()=>g.status==="review");
    assert.equal(g.review.timeout,true);assert.equal(g.tapes.length,0);
    g.cancelReview();assert.equal(g.status,"review");
    act("retry");assert.equal(g.time,0);assert.equal(g.status,"playing");
  }
});
test("the six new field captions have audio in the published game",async()=>{
  const {default:worker}=await import("../dist/server/index.js");
  const get=path=>worker.fetch(new Request("https://echo.test/"+path),{});
  assert.equal((await get("loop-ui.js")).status,200);
  assert.equal(Object.keys(EchoAcademy.fieldCaptions).length,6);
  for(const key of Object.keys(EchoAcademy.fieldCaptions)){
    const file=await get(EchoAcademy.fieldPaths[key]);
    assert.equal(file.status,200);assert.ok((await file.arrayBuffer()).byteLength>2500);
  }
});

test("only the normal route unlocks future vent prompts and the secret route keeps both achievements",()=>{
  const book=new EchoRecords.Book(null),completed=new Set();
  const first=session();
  first.crane();first.rewind();first.mark("lift");first.until(()=>first.g.liftY>1.52);
  first.mark("vent");first.until(()=>first.g.ventUsed);first.mark("core");
  assert.equal(first.g.status,"won");
  const result=book.finish(first.run,completed,"courier");
  assert.ok(result.added.includes("vent")&&result.added.includes("secret"));
  assert.equal(book.read("vent/unlocked"),null);
  const second=session();
  second.crane();second.rewind();second.lock();second.rewind();second.win();
  book.finish(second.run,completed,"courier");
  assert.equal(book.read("vent/unlocked"),true);
});

test("a timeout during a guard encounter cannot be recorded as an echo",()=>{
  const {g,act,until}=session();
  until(()=>g.time>58);
  act("mark","crane");
  until(()=>g.status==="review");
  assert.equal(g.review.blocked,true);
  assert.equal(g.canChoose(0),false);
  act("retry");
  assert.equal(g.tapes.length,0);
  assert.equal(g.yard.running,false);
});

test("the UI follows surviving operators, even when a new echo would have pushed A out",()=>{
  const {g,act,until,crane,rewind,lock,settle}=session();
  crane();rewind();lock();rewind();
  const a=g.tapes[0];
  until(()=>g.time>1);act("rewind");act("save",a.id);settle();
  assert.equal(g.round,4);
  assert.equal(g.goal(),"crane");
  assert.equal(EchoLoopUI.guide(g,false).title,"吊車操作員");
  act("retake",g.tapes.find(t=>!t.info.role).id);
  crane();rewind();
  assert.equal(EchoLoopUI.guide(g,false).title,"取走時間核心");
});

test("a retake of A cannot silently discard the saved operator when the player leaves the console",()=>{
  const {g,act,run,crane,rewind}=session();
  crane();rewind();
  const a=g.tapes[0];
  act("retake",a.id);
  crane();run.step(0,1);act("rewind");
  assert.ok(g.review.mismatch);assert.ok(g.retaking);
  act("restore");
  assert.equal(g.tapes[0],a);assert.equal(g.goal(),"lock");
});
