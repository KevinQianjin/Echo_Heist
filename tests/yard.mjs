import test from "node:test";
import assert from "node:assert/strict";
import "../dist/server/index.js";

function enter(){
  const g=EchoCampaign.createMission(7);
  g.start();
  const run=new EchoRecords.Attempt(g);
  let assisting=false;
  const assist=()=>{assisting=true;};
  const step=(n=1,x=0,z=0,sprint=false)=>{
    for(let i=0;i<n;i++){
      if(assisting&&g.shotTarget&&!g.charging&&g.yard.allows(g,g.yard.pick(g)))run.act("pulse");
      run.step(x,z,sprint);
    }
  };
  function until(test){
    for(let i=0;i<1770&&!test();i++)step();
    assert.ok(test(),g.message);
  }
  const mark=id=>{run.act("mark",id);until(()=>!g.route);};
  const rewind=()=>{run.act("rewind");until(()=>g.status==="playing");};
  mark("a");rewind();mark("source");run.act("mark","shelf");until(()=>g.yard.running);
  return {g,run,y:g.yard,assist,step,until,mark,rewind};
}

test("a lost escort offers retry with the operator tape and its verified score counts the retry once",()=>{
  const {g,run,y,until,rewind,assist}=enter();
  assert.equal(y.health,5);assert.equal(y.shield,2);assert.equal(y.enemies.length,3);
  assert.equal(new Set(y.enemies.map(o=>o.name)).size,3);
  assert.ok(EchoYard.hidden({x:0,y:3,z:3},{x:5,y:3,z:3}));
  assert.ok(!EchoYard.hidden({x:0,y:4.6,z:3},{x:5,y:4.6,z:3}));
  until(()=>y.orbs.length>0);until(()=>y.shield===1);
  assert.equal(y.health,5);until(()=>y.health===4);
  assert.equal(y.shield,0);
  assert.equal(g.cargo,"carried");const tape=g.tapes[0];
  until(()=>g.status==="caught");
  assert.ok(!y.done&&y.health===0);assert.equal(g.shotTarget,null);
  assert.equal(g.failureTitle,"防線失守");
  run.act("retry");
  assert.equal(g.status,"playing");assert.equal(g.yard.health,5);assert.equal(g.yard.active,false);
  assert.equal(g.cargo,"source");assert.equal(g.round,2);assert.equal(g.tapes[0],tape);
  run.act("mark","source");until(()=>g.cargo==="carried");
  run.act("mark","shelf");assist();until(()=>g.storedRound===2);rewind();run.act("mark","goal");
  until(()=>g.stats.decoys>0);assert.equal(g.storedRound,2);
  until(()=>g.status==="won");const result=EchoRecords.verify(run.proof());
  assert.ok(result.decoys>0);assert.equal(result.retries,1);
});

test("course inputs replay with jump, sprint, roll, shield and the same recorded bubble paths",()=>{
  const {g,y,run,step,until,rewind,assist}=enter();
  const press=key=>run.act("ability",key);
  press("jump");step(10,1,0,true);
  assert.ok(g.player.air>1&&g.player.x>.9&&!g.route);step(17);
  assert.equal(g.player.air,0);
  press("roll");const start=g.player.x;step(4,1);
  assert.ok(g.player.roll>0&&g.player.x>start+.7);
  press("reflect");const untilTime=y.until.reflect;
  step();press("reflect");assert.equal(y.until.reflect,untilTime);
  run.act("mark","shelf");
  const aim=()=>{
    const foe=g.yard.pick(g);
    if(foe&&!g.charging)run.act("pulse",...[foe.x,foe.y,foe.z].map(n=>Math.round(n*1000)));
  };
  for(let i=0;i<950&&y.energy<3;i++){aim();step();}
  assert.ok(y.energy>=3);
  press("roar");assert.ok(y.enemies.some(b=>b.sleep>0));
  for(let i=0;i<950&&y.energy<6;i++){aim();step();}
  press("super");step();assert.ok(g.player.giant&&y.shield===4);
  assist();until(()=>g.storedRound===2);
  assert.ok(g.stats.tags>0&&g.delivery.shots.some(s=>s.id==="yard"));
  const recorded=JSON.stringify(g.delivery);
  assist();rewind();run.act("mark","goal");until(()=>g.status==="won");
  assert.equal(JSON.stringify(g.delivery),recorded);
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
  const proof=run.proof();
  const alter=e=>({...proof,events:[e,...proof.events]});
  assert.throws(()=>EchoRecords.verify(alter(["ability","free-energy"])),/invalid-run/);
  for(const wrong of [["reflect",0],["roll",3143],["roll",1.5],["roll",0,1]])
    assert.throws(()=>EchoRecords.verify(alter(["ability",...wrong])),/invalid-run/);
  assert.throws(()=>EchoRecords.verify(alter(["walk",4,0,0,3])),/invalid-run/);
});

test("a stationary roll uses the recorded camera bearing and verifies after both loops",()=>{
  const {run,g,step,until,mark,rewind,assist}=enter();
  step(4,0,-1);step();const start=g.player.x;
  run.act("ability","roll",1571);step(8);
  assert.ok(g.player.x>start+1&&Math.abs(g.yard.rollAngle-1.571)<.001);
  step(10);assist();mark("shelf");rewind();run.act("mark","goal");until(()=>g.status==="won");
  assert.equal(g.status,"won");
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
});

test("the disruptor slows an unshielded courier without taking the core",()=>{
  const {g,y}=enter();y.shield=0;
  y.impact(g,{...EchoYard.body(g.player),i:2,slow:true});
  assert.equal(g.cargo,"carried");assert.ok(y.stolen>0&&y.until.slow>g.time);
});

test("reflected and missed orbs do not take hearts, and supplies restore the indicated resource",()=>{
  const {g,y,run,step}=enter();
  const orb={...EchoYard.body(g.player),i:0};
  run.act("ability","reflect");assert.ok(!y.impact(g,orb));
  assert.ok(orb.reflected);assert.equal(y.shield,2);
  y.health=2;y.shield=0;y.energy=0;
  y.items=[0,1,2].map(kind=>({...g.player,kind,until:g.time+1}));
  step();assert.equal(y.health,4);assert.equal(y.shield,2);
  assert.equal(y.energy,2);assert.equal(y.items.length,0);
  const route=g.route;
  run.act("pulse",90000,1000,82000);step(6);
  assert.equal(g.misses,1);assert.equal(g.route,route);assert.equal(y.health,4);
});

test("the first guard leaves five seconds for aiming before launching a bubble",()=>{
  const game=EchoCampaign.createMission(1);
  game.start();
  const attempt=new EchoRecords.Attempt(game);
  attempt.act("mark","crane");
  while(!game.yard.orbs.length&&game.time<10)attempt.step(0,0);
  assert.ok(game.yard.orbs.length);
  assert.ok(game.yard.elapsed>=5&&game.yard.elapsed<5.15);
});
