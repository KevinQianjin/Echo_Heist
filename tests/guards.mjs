import test from "node:test";
import assert from "node:assert/strict";
import "../dist/server/index.js";
import "../dist/pilot.js";
import model from "../models/pilot.json" with {type:"json"};

function begin(id){
  const g=EchoCampaign.createMission(id);
  g.start();
  const attempt=new EchoRecords.Attempt(g);
  const step=(n=1)=>{for(let i=0;i<n;i++)attempt.step(0,0);};
  return {g,attempt,step};
}
test("travel has no shot, guard or reticle target in any mission",()=>{
  for(let level=1;level<=12;level++){
    const {g,attempt,step}=begin(level);
    for(let i=0;i<60;i++){
      assert.equal(g.shotTarget,null);
      assert.equal(g.yard.enemies.length,0);
      attempt.act("pulse",0,0,0);
      step();
    }
    assert.equal(g.yard.orbs.length,0);assert.equal(g.shots.length,0);
    assert.equal(g.misses,0);
  }
});

test("misses and assisted shots share the half-second interval, third-shot lock and idle reset",()=>{
  for(const id of [1,2,3,4,5,6,7]){
    const {g,step}=begin(id);
    const r=g.level.receiver;
    if(id===7)Object.assign(g.player,{x:.2,y:2,z:0,layer:"upper"});
    else Object.assign(g.player,g.level.points[r.station]);
    if(id===7)g.cargo="carried";
    // Use the same clock, holding the machinery still for this boundary test.
    g.stepMechanisms=()=>{};
    g.updatePatrol=()=>{};
    g.yard.enter(g);
    if(id===6){g.phase=1;g.contacts.add("goal");}
    if(id===5){g.phase=1;g.contacts.add("b");}
    const miss=()=>g.pulse(99000,99000,99000);
    miss();step(14);g.pulse();assert.equal(g.shots.length,1);
    step();miss();assert.equal(g.burst,2);step(15);
    miss();assert.ok(g.hot);assert.equal(g.shots.length,3);
    for(let i=0;i<45;i++){g.pulse();miss();step();}
    assert.equal(g.shots.length,3);assert.ok(!g.hot&&!g.charging);
    miss();step(30);assert.equal(g.burst,0);miss();
    assert.deepEqual(g.shots.map(s=>s.burst),[1,2,3,1,1]);
    assert.equal(g.misses,5);
  }
});

test("trying to leave a locked station keeps guards live, and a saved shot never reopens them",()=>{
  const {g,attempt,step}=begin(1);
  attempt.act("mark","crane");step(65);
  assert.equal(g.shotTarget,"yard");assert.equal(g.yard.enemies.length,1);
  const bot=g.yard.bots[0];
  const elapsed=g.yard.elapsed;
  attempt.act("mark","lift");step(2);assert.equal(g.shotTarget,"yard");
  assert.equal(g.route,null);assert.ok(g.yard.elapsed>elapsed);
  for(let i=0;i<40;i++)attempt.step(1,0);
  assert.equal(g.near(),null);assert.equal(g.yard.enemies.length,1);
  assert.ok(g.player.x<=g.yard.field[1]&&g.player.x>-3.3);
  attempt.act("mark","crane");step(50);
  assert.equal(g.yard.bots[0],bot);
  attempt.act("pulse");attempt.act("rewind");step(22);
  assert.equal(g.round,2);assert.equal(g.tapes[0].shots[0].link,"gold");
  step(Math.ceil(g.tapes[0].duration/EchoSim.STEP)+1);assert.ok(g.lit.gold);assert.equal(g.yard.active,false);
  assert.equal(g.shotTarget,null);
});

function reachLock(stage){
  const id=stage>=9?stage-1:Math.min(stage,7);
  const run=begin(id),{g,attempt,step}=run;
  const pilot=new EchoPilot.Pilot(g,model.policies[id]);
  for(let tick=0;tick<2600&&!pilot.stalled;tick++){
    if(g.yard.running&&g.yard.stage===stage)return run;
    pilot.decide(attempt);step();
  }
  assert.fail("Could not reach encounter "+stage);
}

test("all twelve sites confine movement, jumping, rolling, paths and both escort encounters",()=>{
  const exits=[null,[-1,1],[-2.45,2.65],[-7.65,-3.18],[-1,0],[-1.7,0],[2.85,0],[-1.62,2],[-1.62,2]];
  for(let stage=1;stage<=13;stage++){
    const {g,attempt}=reachLock(stage),y=g.yard;
    const [left,right,north,south]=y.field;
    const [x,z]=exits[stage]??[-8.5,0];
    const sample=()=>{
      assert.equal(g.status,"playing","encounter "+stage);
      assert.equal(g.shotTarget,"yard");
      assert.equal(g.yard,y);
      if(y.depot)assert.equal(g.player.layer,"upper");
      assert.ok(y.enemies.length>0);
      for(const p of [g.player,...y.enemies]){
        assert.ok(p.x>=left&&p.x<=right&&p.z>=north&&p.z<=south,
          "outside encounter "+stage+" at "+p.x+","+p.z);
      }
    };
    sample();
    attempt.step(.01,0);
    attempt.act("point",x,z);
    assert.equal(g.route,null);
    assert.equal(g.pathTo(x,z),null);
    assert.ok(!g.valid(x,z,g.player.y));
    const start=y.elapsed;
    attempt.act("ability","roll",-1571);
    for(const [dx,dz] of [[-1,0],[0,1],[1,0],[0,-1]]){
      if(dz===1)attempt.act("ability","jump");
      for(let i=0;i<36;i++){attempt.step(dx,dz,true);sample();}
    }
    assert.ok(y.elapsed>start+4.7);
    assert.ok(y.ready.roll>0&&y.ready.jump>0);
    if(stage<=6){
      attempt.act("mark",g.level.receiver.station);
      for(let i=0;i<70&&g.route;i++){attempt.step(0,0);sample();}
      assert.equal(g.near(),g.level.receiver.station,"return to station "+stage);
    }
  }
});

test("a route planned before activation cannot pass through the protected area",()=>{
  const {g,attempt,step}=begin(1);
  const p=g.level.points.crane;
  Object.assign(g.player,{x:p.x+1.25,z:p.z});
  attempt.act("point",p.x-3.3,p.z);
  assert.ok(g.route);
  step(2);
  assert.ok(g.yard.running);assert.equal(g.route,null);
  attempt.act("mark","lift");step();
  assert.equal(g.route,null);
  attempt.act("mark","crane");step(20);
  attempt.act("pulse");step(5);
  assert.ok(g.yard.done);
  attempt.act("mark","lift");step(65);
  assert.equal(g.player.layer,"lift");
  assert.equal(g.yard.running,false);
});

test("rewinding an unfinished fight keeps the saved echoes and resets the entire encounter",()=>{
  for(const stage of [1,2,3,4,5,6,7,8]){
    const {g,attempt,step}=reachLock(stage),y=g.yard;
    const tapes=JSON.stringify(g.tapes),round=g.round;
    const before=g.stats.returns;
    if(stage>1){attempt.act("pulse");step(6);assert.ok(y.charge>0);}
    attempt.act("rewind");assert.equal(g.status,"rewinding");
    step(17);
    assert.equal(g.round,round);
    assert.equal(g.status,"playing");
    assert.notEqual(g.yard,y);assert.equal(g.yard.active,false);
    assert.equal(g.yard.charge,0);assert.equal(g.yard.orbs.length,0);
    assert.equal(JSON.stringify(g.tapes),tapes);
    assert.equal(g.stats.returns,before+1);
  }
});

test("E stays powered during a dodge but only a player back on E can complete the link",()=>{
  const {g,attempt,step}=reachLock(6);
  for(let i=0;i<12;i++)attempt.step(0,1);
  assert.equal(g.near(),null);
  while(g.time<13.47&&g.status==="playing")step();
  assert.equal(g.phase,2);assert.ok(g.active("goal"));
  const y=g.yard;
  y.spawn(g,1);
  const last=y.bots.at(-1);
  for(const b of y.bots)b.hp=b===last?1:0;
  y.charge=y.total-1;
  assert.ok(y.allows(g,last));
  attempt.act("pulse");step(6);
  assert.ok(y.done);assert.equal(g.status,"playing");
  assert.equal(g.returnStation,"goal");
  attempt.act("mark","goal");step(20);
  assert.equal(g.near(),"goal");assert.equal(g.status,"won");
});

test("a reflected finishing bubble clears all other incoming bubbles and the escort fence",()=>{
  const {g,step}=reachLock(7),y=g.yard;
  const last=y.bots[0];last.hp=1;y.bots[1].hp=y.bots[2].hp=0;y.charge=y.total-1;
  const orb={x:last.x,y:last.y,z:last.z,i:0,wave:y.wave,life:2,dx:0,dy:0,dz:0};
  y.orbs=[orb,{...orb,reflected:true}];
  step();
  assert.ok(y.done);assert.equal(y.orbs.length,0);assert.equal(g.shotTarget,null);
  assert.ok(y.permits(-1,2));
});

test("stepping off the crane during a confirmed hit clears the field but does not record a false operator",()=>{
  const {g,attempt,step}=begin(1);
  attempt.act("mark","crane");
  for(let i=0;i<80&&g.route;i++)step();
  for(let i=0;i<8;i++)attempt.step(1,0);
  const b=g.yard.enemies[0];
  assert.equal(g.near(),"crane");
  attempt.act("pulse",...[b.x,b.y,b.z].map(t=>Math.round(1000*t)));
  assert.equal(g.launch.hit,true);
  for(let i=0;i<4;i++)attempt.step(1,0);
  assert.equal(g.near(),null);assert.equal(g.returnStation,"crane");
  assert.equal(b.hp,0);assert.equal(g.yard.damage.at(-1).loss,1);
  assert.ok(g.yard.done&&!g.player.use&&!g.flags.crane);
  assert.equal(g.shotTarget,null);assert.ok(g.yard.permits(0,0));
  attempt.act("mark","crane");step(22);
  assert.equal(g.player.use,"crane");assert.equal(g.returnStation,null);
  attempt.act("rewind");step(20);
  assert.equal(g.tapes[0].frames.at(-1).use,"crane");
});

test("double damage can clear the field before the pressure band or second beat",()=>{
  for(const id of [5,6]){
    const {g,step}=reachLock(id);
    const y=g.yard;y.spawn(g,y.waves.length-1);
    const last=y.bots.at(-1);
    for(const b of y.bots)b.hp=b===last?2:0;
    y.charge=y.total-2;
    y.tag(g,last,false,2,{});
    assert.equal(y.remaining,0);assert.ok(y.done);
    assert.equal(y.damage.at(-1).loss,2);assert.equal(g.shotTarget,null);
    assert.equal(g.phase,1);assert.equal(g.status,"playing");
    for(let i=0;i<300&&g.status==="playing"&&(id===6||g.phase<2);i++)step();
    if(id===5){
      assert.equal(g.phase,2);assert.ok(g.timer>3);
      assert.ok(g.charge>=.58&&g.charge<=.76);
    }else{
      assert.equal(g.status,"won");assert.ok(g.time>=13.4);
    }
  }
});

test("a late clear on the observatory preserves valid C and D until the next send",()=>{
  const {g,step}=reachLock(6);
  const y=g.yard;
  for(let i=0;i<550&&g.time<21;i++){y.grace=g.time+2;step();}
  assert.equal(g.phase,2);assert.equal(g.status,"playing");
  while(y.running)for(const b of y.enemies)y.tag(g,b,false,b.hp,{});
  assert.ok(y.done);step(20);assert.equal(g.status,"playing");
  step(220);assert.equal(g.status,"won");assert.ok(g.time>=28.4);
});

test("a shield blocks a launch only while lit, never a confirmed hit in flight",()=>{
  const {g,attempt,step}=reachLock(3),y=g.yard,b=y.bots.find(o=>o.role===3);
  const shoot=()=>attempt.act("pulse",...[b.x,b.y,b.z].map(t=>Math.round(1000*t)));
  b.guard=.2;shoot();assert.equal(g.launch.hit,false);
  step(15);assert.equal(b.hp,b.max);assert.equal(y.damage.length,0);
  y.waveAt=y.elapsed-.95;b.guard=0;shoot();
  step(4);assert.ok(b.guard>0);assert.equal(b.hp,b.max-1);
  step(27);assert.equal(b.guard,0);shoot();step(4);
  assert.equal(b.hp,0);assert.ok(y.damage.at(-1).defeated);
});

test("reflections and echoes can clear C and replay its carrier without creating a fake shot",()=>{
  for(const echo of [false,true]){
    const {g,attempt,step}=reachLock(4),y=g.yard;
    for(const b of y.enemies)y.tag(g,b,echo,b.hp);
    assert.ok(y.done);assert.equal(g.shots.length,0);
    const linked=g.time;
    attempt.act("rewind");step(17);
    assert.equal(g.tapes.at(-1).linkAt,linked);
    assert.equal(g.lit.violet,undefined);
    step(Math.ceil(linked/EchoSim.STEP)+1);
    assert.equal(g.lit.violet,linked);assert.ok(g.active("c"));
  }
});

test("all trained routes face the intended formations at eight unseen control cadences",()=>{
  for(let id=1;id<=12;id++){
    for(const [stride,delay] of [[2,7],[3,11],[4,3],[5,1],[2,1],[3,5],[4,10],[5,7]]){
      const {g,attempt,step}=begin(id);
      const pilot=new EchoPilot.Pilot(g,model.policies[id],{stride,delay});
      const stages=new Set();
      let boss=false,fast=false;
      for(let n=0;n<2600&&g.status!=="won"&&!pilot.stalled;n++){
        if(g.yard.running){
          stages.add(g.yard.stage);
          boss||=!!g.yard.boss;fast||=!!g.yard.boss?.fast;
        }
        pilot.decide(attempt);step();
      }
      const label=[id,stride,delay].join("/");
      assert.equal(g.status,"won",label);
      assert.equal(g.stats.tags,[0,1,2,2,3,4,5,9,5,5,6,6,6][id],label);
      assert.equal(g.shotTarget,null);
      assert.deepEqual([...stages],id===7?[7,8]:[id>=8?id+1:id]);
      if(id===7||id===12)assert.ok(boss&&fast);
      assert.deepEqual(EchoRecords.verify(attempt.proof()),attempt.result());
    }
  }
});
