import test from "node:test";
import assert from "node:assert/strict";
import "../dist/server/index.js";
import "../dist/quiz.js";

function depot(final=false){
  const g=EchoCampaign.createMission(7);
  g.start();
  if(final){g.storedRound=1;g.round=2;}
  g.cargo=final?"shelf":"carried";
  Object.assign(g.player,{x:1.05,y:2,z:0,layer:"upper"});
  const y=g.yard;
  y.enter(g);
  const step=(n=1)=>{for(let i=0;i<n;i++){g.time+=EchoSim.STEP;y.advance(g,EchoSim.STEP);}};
  return {g,y,step};
}

test("a perfect counter has a 200 ms window and applies only once per input",()=>{
  for(const delay of [.199,.2,.201]){
    const {g,y}=depot();
    y.ability(g,"reflect");g.time+=delay;
    const orb={...EchoYard.body(g.player),i:0,turn:.64,seeking:.57};
    assert.equal(y.impact(g,orb),false);
    assert.equal(orb.reflected,true);
    assert.equal(orb.turn+orb.seeking,0);
    assert.equal(orb.power||1,delay<=.2?2:1);
    assert.equal(g.battle.perfectReflect,delay<=.2);
    const second={...EchoYard.body(g.player),i:1};
    y.impact(g,second);
    assert.equal(second.power,undefined);
    Object.assign(orb,EchoYard.body(y.bots[0]),{y:y.bots[0].y});
    y.impact(g,orb);
    assert.equal(y.bots[0].hp,delay<=.2?1:2);
    assert.equal(g.chain,1);
    assert.equal(g.shots.length,0);
  }
});

test("perfect rolls refund cooldown and a timed jump avoids an incoming hit",()=>{
  for(const key of ["roll","jump"]){
    const {g,y}=depot();
    const o=EchoYard.body(g.player);
    y.ability(g,key);
    g.time+=.15;y.pose(g);
    assert.equal(y.impact(g,o),true);
    assert.equal(y.defense,key);
    assert.equal(y.contacts,0);
    if(key==="roll")assert.ok(Math.abs(y.ready.roll-1.2)<1e-7);
  }
});

test("a sustained streak rewards aim and reflections, never echo hits",()=>{
  const {g,y}=depot();
  const [a,b,c]=y.bots;
  y.tag(g,a,true);
  assert.equal(g.chain,0);
  for(const foe of [a,a,b])y.tag(g,foe);
  assert.equal(g.chain,3);assert.equal(y.energy,4);
  y.tag(g,b);assert.ok(y.quick);
  y.tag(g,b);assert.ok(y.comboPower);
  y.throwBall(g,[]);
  assert.equal(g.launch.power,2);
  assert.equal(g.launch.cooldown,.32);
  assert.equal(y.comboPower,false);
  for(let i=0;i<3;i++)y.tag(g,c);
  assert.equal(y.until.fury,g.time+3);
  assert.equal(g.battle.best,8);
  g.time+=1.81;assert.equal(g.chain,0);
  y.tag(g,c);assert.ok(y.done);
  assert.equal(g.battle.untouched,true);
  assert.equal(g.battle.best,8);
});

test("reinforcements, guided bubbles, rotating barrage and a finite weak spot are playable in sequence",()=>{
  const {g,y,step}=depot(true);
  assert.equal(y.stage,8);
  assert.deepEqual(EchoYard.rosters[8],{waves:2,count:6,hp:18});
  for(const b of y.enemies)y.tag(g,b,false,b.hp);
  const king=y.boss;
  assert.equal(y.defeated,3);assert.equal(y.phase,1);
  y.tag(g,king,false,4);
  assert.equal(y.phase,2);assert.equal(y.enemies.length,3);
  assert.equal(y.defeated,3);assert.equal(y.remaining,7);
  y.tag(g,king,false,2);
  assert.equal(king.hp,5);
  step(17);assert.ok(y.dangerZone);
  step(17);assert.ok(y.orbs.some(o=>o.seeking>0));assert.equal(king.guard,0);
  for(const b of y.bots.slice(1))y.tag(g,b);
  assert.equal(y.defeated,5);
  y.tag(g,king,false,3);
  assert.equal(y.phase,3);assert.ok(king.guard>0);
  step(34);
  assert.equal(y.orbs.filter(o=>o.turn).length,7);
  assert.ok(y.weakUntil>g.time&&y.weakUntil-g.time<=.83);
  assert.equal(king.guard,0);
  y.tag(g,king);
  assert.ok(y.done&&g.battle.king);assert.equal(y.defeated,6);
  assert.equal(y.remaining,0);assert.equal(y.orbs.length,0);
  assert.equal(y.dangerZone,null);assert.equal(y.sound.name,"kingWin");
});

test("a stun cancels the telegraph but never strands a boss behind its shield",()=>{
  const {g,y,step}=depot(true);
  for(const b of y.enemies)y.tag(g,b,false,b.hp);
  y.tag(g,y.boss,false,4);
  step(16);assert.ok(y.dangerZone);
  g.player.x=4.4;
  y.ability(g,"roar");
  assert.equal(y.dangerZone,null);
  assert.equal(y.boss.tele,0);
  step(30);assert.ok(y.allows(g,y.boss));
  step(60);assert.equal(y.boss.sleep,0);
});

test("a super clears only nearby hostile bubbles and spends the charge once",()=>{
  const {g,y}=depot();
  const p=EchoYard.body(g.player);
  const reflected={...p,reflected:true},far={...p,x:8};
  y.orbs=[{...p},reflected,far];y.energy=6;
  y.ability(g,"super");y.pose(g);
  assert.deepEqual(y.orbs,[reflected,far]);
  assert.equal(y.energy,0);assert.equal(y.shield,4);assert.ok(g.player.giant);
  g.time+=6.1;y.pose(g);assert.equal(y.shield,2);assert.ok(!g.player.giant);
});

test("the first six gold medals still count and the seventh unlocks both new collections",()=>{
  const b=new EchoRecords.Book(),done=new Set([1,2,3,4,5,6]);
  for(const id of done)b.write("medal/"+id+"/classic","gold");
  assert.ok(b.earned(done).has("goldSet"));
  assert.ok(!b.earned(done).has("goldSeven"));
  b.write("guard/7/polyu",{ticks:740,retries:0,proof:{version:6}});
  const {g}=depot(true);g.quizEnabled=true;
  const a=new EchoRecords.Attempt(g);a.ticks=760;
  g.status="won";Object.assign(g.battle,{best:8,perfectReflect:true,untouched:true,king:true});
  const result=b.finish(a,done,"courier");
  for(const name of ["allSeven","goldSeven","parry","untouched","eight","king"])assert.ok(result.added.includes(name),name);
  assert.equal(b.best(7,"polyu","guard").ticks,740);assert.equal(b.best(7,"polyu").ticks,760);
  assert.equal(b.medal(7,"classic"),null);assert.equal(b.medal(7,"polyu"),"gold");
});

test("PolyU bookmarks and per-subject history survive settings changes and local reloads",()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const q=new EchoQuiz.Library(storage),physics=EchoQuiz.practice.find(x=>x.subject==="physics");
  assert.equal(q.progress("physics").percent,null);
  const math=q.add("math","3 + 9",["12"],"加法");
  q.record(physics,false);q.record(physics,true);q.record(math,true);
  assert.equal(q.review()[0].q.id,physics.id);
  q.bookmark(physics,false);q.bookmark(math,true);
  q.configure({...q.settings,subject:"physics",enabled:false});
  const copy=new EchoQuiz.Library(storage);
  assert.deepEqual(copy.progress("physics"),{right:1,total:2,percent:50});
  assert.deepEqual(copy.progress("math"),{right:1,total:1,percent:100});
  assert.deepEqual(copy.review().map(x=>x.q.id),[math.id]);
  assert.equal(copy.review(false).length,2);
  assert.equal(copy.review()[0].q.why,"加法");
  assert.equal(copy.pool().some(x=>x.id===math.id),false);
});

test("private browsing still allows review when storage is unavailable",()=>{
  const q=new EchoQuiz.Library({getItem(){throw Error();},setItem(){throw Error();}});
  assert.equal(q.record(EchoQuiz.practice[0],false),false);
  assert.equal(q.review().length,1);
});
