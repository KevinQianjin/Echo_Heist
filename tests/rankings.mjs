import test from "node:test";
import assert from "node:assert/strict";
import {openLocalDatabase} from "../tools/local-d1.mjs";
import worker from "../dist/server/index.js";

// Two recordings, a moving lift, and the vault door all participate in this route.
function warehouse(extraTicks=0,retries=0){
  const events=[["mark","crane"],["walk",29+extraTicks,0,0],["pulse"],["walk",12,0,0],["rewind"],["walk",21,0,0],
    ["mark","lift"],["walk",270,0,0],["mark","lock"],["walk",35,0,0],["rewind"],["walk",21,0,0],
    ["mark","lift"],["walk",390,0,0],["mark","core"],["walk",83,0,0]];
  for(let i=0;i<retries;i++)events.unshift(["retry"]);
  return {version:7,level:1,quiz:false,events};
}
test("all valid levels can be launched regardless of progress, without granting medals",()=>{
  assert.equal(EchoRecords.freeSelection,true);
  const book=new EchoRecords.Book();
  for(const ids of [[],[1],[1,3],[7],[1,2,3,4,5,6,7]]){
    const completed=new Set(ids);
    for(const {id} of EchoCampaign.levels){
      assert.equal(EchoRecords.canPlay(id,completed),true);
      if(!ids.includes(id))assert.equal(book.highest(id,completed),null);
    }
    for(const id of [0,13,1.5,"1"])assert.equal(EchoRecords.canPlay(id,completed),false);
    assert.deepEqual([...completed],ids);
    assert.equal(book.earned(completed).has("campaign"),[1,2,3,4,5,6].every(id=>completed.has(id)));
  }
});
test("a five-second launch leaves every mission and its score untouched until play",()=>{
  for(const {id} of EchoCampaign.levels){
    const game=EchoCampaign.createMission(id),run=new EchoRecords.Attempt(game);
    game.beginCountdown();
    assert.equal(game.countdownMs,5000);
    const before=JSON.stringify([game.player,game.drone,game.frames,game.tapes,game.yard]);
    for(const ms of [850,150,1950,2049]){
      game.advanceCountdown(ms);
      run.step(1,0);
      assert.equal(game.status,"countdown");
      assert.equal(game.time,0);
      assert.equal(game.shotTarget,null);
    }
    assert.equal(game.countdownMs,1);
    assert.equal(JSON.stringify([game.player,game.drone,game.frames,game.tapes,game.yard]),before);
    game.advanceCountdown(20);
    assert.equal(game.status,"playing");
    assert.equal(game.time,0);
    assert.equal(run.ticks,0);
    assert.deepEqual(run.events,[]);
    run.step(0,0);
    assert.equal(run.ticks,1);
    assert.equal(game.time,EchoSim.STEP);
    game.retry();
    assert.equal(game.status,"playing");
  }
});
test("leaving a countdown cancels the pending start and a fresh launch gets all five seconds",()=>{
  const game=EchoCampaign.createMission(7);
  game.beginCountdown();game.advanceCountdown(4999);game.reset();
  game.advanceCountdown(6000);
  assert.equal(game.status,"ready");
  game.beginCountdown();game.advanceCountdown(3000);
  assert.equal(game.countdownMs,2000);
  game.advanceCountdown(2000);
  assert.equal(game.status,"playing");
  assert.equal(game.time,0);
});
test("the sequential frontier still tracks gaps in saved progress",()=>{
  assert.equal(EchoRecords.frontier(new Set([4,6])),1);
  assert.equal(EchoRecords.frontier(new Set([1,3,4])),2);
  assert.equal(EchoRecords.frontier(new Set([1,2,3,4,5])),6);
  assert.equal(EchoRecords.frontier(new Set([1,2,3,4,5,6])),7);
  assert.equal(EchoRecords.frontier(new Set([1,2,3,4,5,6,7])),8);
  assert.equal(EchoRecords.frontier(new Set(EchoCampaign.levels.map(l=>l.id))),12);
});
test("gold and silver thresholds include their final tick and a retry rules out gold",()=>{
  for(const [i,[gold,silver]] of EchoRecords.limits.entries()){
    assert.equal(EchoRecords.medalFor(i+1,gold*30,0),"gold");
    assert.equal(EchoRecords.medalFor(i+1,gold*30,1),"silver");
    assert.equal(EchoRecords.medalFor(i+1,silver*30,3),"silver");
    assert.equal(EchoRecords.medalFor(i+1,silver*30+1,0),"bronze");
  }
});
test("different players share ranks, repeat uploads keep one best, quiz and level boards are isolated",async()=>{
  const env={DB:openLocalDatabase()},url="https://game.example";
  const request=(path,player,body)=>worker.fetch(new Request(url+path,{method:body?"POST":"GET",
    headers:{...(player?{"oai-authenticated-user-id":encodeURIComponent(player)}:{}),"content-type":"application/json"},
    body:body?JSON.stringify(body):undefined}),env);
  const entry=(id,extra=0,retries=0)=>request("/api/scores",id,{nickname:id,proof:warehouse(extra,retries)}).then(r=>r.json());
  const board="/api/standings?level=1&mode=classic";
  try{
    assert.equal((await request("/api/scores",null,{nickname:"訪客",proof:warehouse()})).status,401);
    const unfinished=warehouse();unfinished.events.pop();
    assert.equal((await request("/api/scores","one",{nickname:"一",proof:unfinished})).status,422);
    // Old runs remain readable, but must never be re-scored using the new combat rules.
    await env.DB.prepare("INSERT INTO scores (player,level,mode,nickname,ticks,retries,medal) VALUES (?,?,?,?,?,?,?)")
      .bind("prior",1,"guard-classic","舊",790,0,"gold").run();
    const previous=await (await request(board+"&legacy=5","prior")).json();
    assert.equal(previous.mine.ticks,790);
    for(const version of [5,6]){
      const old={...warehouse(),version};
      assert.equal((await request("/api/scores","prior",{nickname:"舊",proof:old})).status,422);
    }
    assert.deepEqual((await (await request(board,"prior")).json()).entries,[]);
    const first=await entry("晴",4);assert.equal(first.mine.rank,1);
    const second=await entry("雲",0);assert.equal(second.entries.length,2);assert.equal(second.mine.rank,1);
    const tie=await entry("晴",0);assert.deepEqual(tie.entries.map(e=>e.rank),[1,1]);
    const third=await entry("山",0,1);assert.equal(third.mine.rank,3);
    await Promise.all([entry("雲",9),entry("雲",5),entry("雲",0)]);
    const motionProof={...warehouse(2),motion:true};
    const played=await request("/api/scores","晴",{nickname:"鏡頭",proof:motionProof});
    assert.equal(played.status,200);
    assert.deepEqual((await played.json()).entries.map(x=>x.nickname),["鏡頭"]);
    const separate=await (await request(board+"&motion=1","晴")).json();
    assert.equal(separate.mine.ticks,EchoRecords.verify(motionProof).ticks);
    assert.equal((await request("/api/standings?level=2&mode=classic&motion=1","晴")).status,400);
    assert.equal((await request(board+"&motion=1&legacy=5","晴")).status,400);
    assert.throws(()=>EchoRecords.verify({...motionProof,level:2}));
    assert.throws(()=>EchoRecords.verify({...motionProof,motion:"yes"}));
    const publicBoard=await (await request(board,null)).json();assert.equal(publicBoard.entries.length,3);
    assert.equal(publicBoard.signedIn,false);assert.equal(publicBoard.mine,null);
    assert.ok(publicBoard.entries.every(x=>!Object.hasOwn(x,"player")));
    const otherDevice=await (await request(board,"晴")).json();assert.equal(otherDevice.mine.ticks,831);
    assert.equal((await (await request(board+"&ticks=837&retries=0","晴")).json()).placement,3);
    assert.deepEqual((await (await request("/api/standings?level=1&mode=polyu",null)).json()).entries,[]);
    assert.deepEqual((await (await request("/api/standings?level=2&mode=classic",null)).json()).entries,[]);
  }finally{env.DB.close();}
});
