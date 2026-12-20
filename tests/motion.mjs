import test from "node:test";
import assert from "node:assert/strict";
import "../dist/motion.js";
import "../dist/academy.js";
import "../dist/input.js";
import "../dist/server/index.js";
const {Tracker}=EchoMotion;

// Synthetic mirrored joint positions in torso lengths. This does not record
// a player and is independent of MediaPipe, network access and camera hardware.
function person({lean=0,x=0,left=[0,.94],right=[0,.94],step=0,lift=0,feet=true,scale=.22}={}){
  const p=Array(33).fill(null);
  const j=(index,u,v)=>p[index]={x:.5-(x+u)*scale/(4/3),y:.32+(v-lift)*scale,visibility:.96};
  j(11,lean-.36,0);j(12,lean+.36,0);j(23,-.22,1);j(24,.22,1);
  if(left)j(15,lean-.36-left[0],left[1]);
  if(right)j(16,lean+.36+right[0],right[1]);
  if(feet){
    j(25,-.22,1.8+step);j(26,.22,1.8);
    j(27,-.22,2.58+step);j(28,.22,2.58);
  }
  return p;
}
function rig(mode="upper",scale=.22){
  let clock=0;
  const tracker=new Tracker(mode);
  const events=[];
  function sample(pose={},phase="walk",dt=50){
    const {controls}=tracker.sample(pose===null?[]:person({scale,...pose}),4/3,clock+=dt,phase);
    if(controls.event)events.push(controls.event);
    return controls;
  }
  function hold(pose={},ms=200,phase="walk"){
    let last;
    for(let i=0;i<ms;i+=50)last=sample(pose,phase);
    return last;
  }
  hold({},2100);hold({lean:-.23},400);hold({lean:.23},400);
  hold({right:[.06,.31]},650);hold({},750);
  assert.ok(tracker.ready);
  return {sample,hold,tracker,events};
}
test("calibration needs stable torso measurements and full mode requires ankles",()=>{
  const t=new Tracker("full");
  for(let n=0;n<90;n++)assert.equal(t.sample(person({feet:false}),4/3,n*40).seen,false);
  for(let n=0;n<65;n++)t.sample(person({x:n%2?-.16:.16}),4/3,4000+n*40);
  assert.equal(t.step,0);
  const half=rig();
  assert.equal(half.hold({feet:false,lean:.25}).right,1);
});
test("neutral drift stays still, left/right and aiming are mirrored at both viewing distances",()=>{
  for(const scale of [.19,.31]){
    const {hold,sample,events}=rig("upper",scale);
    for(let i=0;i<600;i++){
      const c=sample({lean:.046*Math.sin(i),right:[.08,.32]});
      assert.equal(Math.abs(c.right)+Math.abs(c.turn)+Math.abs(c.tilt)+c.forward,0);
    }
    assert.ok(hold({lean:-.25}).right<-.8);
    assert.ok(hold({lean:.25}).right>.8);
    const v=hold({right:[.49,.09]});assert.ok(v.turn>.55&&v.tilt<0);
    assert.equal(sample().turn,0);
    assert.equal(hold({left:[0,.32]}).forward,1);
    assert.equal(sample().forward,0);
    assert.equal(hold({left:[0,.06]}).run,true);
    assert.equal(hold({left:[.9,.22]},300,"training").orbit,true);
    assert.deepEqual(events,[]);
  }
});
test("combat requires a fresh hand raise after moving, a missed sample or a menu",()=>{
  const {sample,hold,events}=rig();
  const high={left:[0,.21]};
  hold(high);hold(high,500,"fight");
  assert.deepEqual(events,[]);
  sample({},"fight");hold(high,900,"fight");assert.deepEqual(events,["fire"]);
  sample({},"fight");hold(high,250,"fight");
  assert.deepEqual(sample(null,"fight"),EchoMotion.idle());
  hold(high,200,"fight");sample({},"idle");hold(high,200,"fight");
  sample({},"fight");sample(high,"fight",700);hold(high,150,"fight");
  assert.deepEqual(events,["fire","fire"]);
});
test("consistent hold to rewind, isolated reach to interact, no repeated triggers",()=>{
  const {sample,hold,events}=rig();
  const up={left:[.15,-.47],right:[.13,-.46]};
  hold(up,850);sample();assert.deepEqual(events,[]);
  hold(up,2000);hold({});hold({left:[.85,.19]},950);
  assert.deepEqual(events,["rewind","use"]);
  hold(up,1400,"fight");assert.deepEqual(events,["rewind","use"]);
});
test("alternating steps, running, side steps, jumps, crouches and shields do not emit shots",()=>{
  const {hold,sample,events}=rig("full");
  assert.equal(hold({step:-.29}).forward,1);
  assert.equal(sample({step:.3}).run,true);
  assert.equal(hold({},670).forward,0);
  assert.ok(hold({x:.33}).right>.25);
  hold({},200,"fight");
  hold({lift:.22},200,"fight");hold({},200,"fight");hold({lift:-.21},200,"fight");
  hold({},200,"fight");hold({left:[-.55,.23],right:[-.55,.29]},330,"fight");
  hold({},200,"fight");hold({left:[.72,.15],right:[.74,.19]},220,"fight");
  hold({left:[-.14,.34],right:[-.17,.38]},100,"fight");
  assert.deepEqual(events,["jump","roll","reflect","power"]);
});
test("seated trainee can sprint to the light, look at the guide and orbit without a mouse",()=>{
  const s=new EchoAcademy.Training(new EchoRecords.Book());
  s.go(1);
  const {sample}=rig();
  const play=(pose,frames)=>{
    for(let i=0;i<frames;i++)s.update(.05,sample(pose,"training"));
  };
  play({left:[0,.065]},18);assert.ok(s.sprinted&&s.reached);
  play({right:[.59,.31]},9);assert.ok(s.turned);
  play({left:[.91,.26]},6);play({},30);
  assert.equal(s.lesson,2);
});
test("a dropped left shoulder reinforces the lean, holding a knee cannot keep walking",()=>{
  const p=person({lean:-.11});
  p[11].y+=.012;p[12].y-=.012;
  assert.ok(EchoMotion.body(p,4/3,false).lean<-.19);
  const full=rig("full");
  assert.equal(full.hold({step:-.25},2200).forward,0);
  assert.equal(full.sample({step:.25}).forward,1);
  const {hold}=rig();
  hold({},150,"fight");hold({left:[0,.31]},250,"fight");
  assert.equal(hold({left:[0,.31]},400).forward,0);
  hold({});assert.equal(hold({left:[0,.31]}).forward,1);
});
test("academy pose actions pop balloons, dodge and reflect, replay both pads and collect the core",()=>{
  const book=new EchoRecords.Book(),s=new EchoAcademy.Training(book);
  const {sample}=rig();
  s.go(2);
  function tick(pose={}){
    const phase=s.beat||s.rewindTime?"idle":s.lesson===3?"defence":s.enemy?"fight":"walk";
    const c=sample(pose,phase);
    // Stub the rendered sight as aligned. All movement and action windows are real.
    if(c.event)s.action(c.event==="reflect"?"block":c.event,{on:true});
    s.update(.05,c);
  }
  function until(done,pose={}){
    for(let i=0;i<210&&!done();i++)tick(pose);
    assert.ok(done(),s.lesson+" "+s.hint);
  }
  for(let i=1;i<=3;i++){
    tick();until(()=>s.t>=s.readyAt);
    until(()=>s.hits===i,{left:[0,.3]});
  }
  until(()=>s.lesson===3&&s.incoming?.progress>.78);
  until(()=>s.dodged,{left:[.82,.2]});
  until(()=>s.incoming?.progress>.78);
  until(()=>s.reflected,{left:[-.61,.25],right:[-.64,.3]});
  until(()=>s.lesson===4);
  function approach(to){
    const heading=Math.atan2(to.x-s.player.x,s.player.z-to.z);
    const diff=()=>EchoAcademy.wrap(heading-s.yaw);
    until(()=>Math.abs(diff())<.055,{right:[.06+.57*Math.sign(diff()),.31]});
    tick();
    until(()=>s.lesson===6||Math.hypot(s.player.x-to.x,s.player.z-to.z)<.64,{left:[0,.33]});
    tick();
  }
  for(const lesson of [4,5]){
    until(()=>s.lesson===lesson);
    if(lesson===5){
      tick();until(()=>s.cleared,{left:[0,.23]});tick();
    }
    approach(s.home);
    until(()=>!!s.tape,{left:[0,-.46],right:[0,-.47]});
    until(()=>!!s.echo);approach(s.away);
    until(()=>s.opened);
  }
  approach(EchoAcademy.core);
  assert.equal(s.lesson,6);assert.ok(book.read("academy/graduate"));
});
test("both motion modes can navigate 01 with marker reaches, a centred shot and two saved echoes",()=>{
  for(const mode of ["upper","full"]){
    const {sample}=rig(mode),game=EchoCampaign.createMission(1),run=new EchoRecords.Attempt(game);
    run.motion=true;game.beginCountdown();game.advanceCountdown(5000);
    const shots=new EchoInput.Shots(),book=new EchoRecords.Book();
    const view={follow:{orbit:null},shotAt(cursor){
      assert.deepEqual(cursor,{x:0,y:0});
      const enemy=game.yard.bots[0];
      return {aligned:true,coords:[enemy.x,enemy.y,enemy.z].map(n=>Math.round(n*1000))};
    }};
    function play(pose,ticks){
      for(let i=0;i<ticks;i++){
        const phase=game.status!=="playing"?"idle":game.shotTarget?"fight":"walk";
        const c=sample(pose,phase,1000/30);
        if(c.event==="use"){
          const target=EchoMotion.destination(game,EchoSim.H);
          if(target)run.act("mark",target);else run.act("use");
        }
        if(c.event==="rewind")run.act("rewind");
        if(c.event==="fire")shots.fire(run,view,{x:0,y:0});
        run.step(c.right,-c.forward,c.run);
      }
    }
    const reach=()=>play({left:[.84,.2]},9);
    const rewind=()=>{play({left:[0,-.44],right:[0,-.44]},35);play({},25);};
    reach();play({},29);assert.ok(game.shotTarget);
    play({left:[0,.24]},6);play({},14);assert.equal(game.player.use,"crane");
    rewind();reach();play({},270);assert.equal(game.liftY,EchoSim.H);
    reach();play({},38);assert.equal(game.player.use,"lock");
    rewind();reach();play({},390);reach();play({},95);
    assert.equal(game.status,"won");assert.equal(game.tapes.length,2);
    assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
    book.finish(run,new Set(),"agent");
    assert.equal(book.best(1,"classic"),null);
    assert.equal(book.best(1,"classic","motion").ticks,run.ticks);
  }
});
