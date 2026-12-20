import test from "node:test";
import assert from "node:assert/strict";
import "../dist/motion.js";
import "../dist/academy.js";
import "../dist/input.js";
import "../dist/server/index.js";
import THREE from "../dist/vendor/three.min.js";
globalThis.THREE=THREE;
await import("../dist/follow.js");
await import("../dist/view.js");
const {Tracker}=EchoMotion;
const radians=d=>d*Math.PI/180;

// Synthetic mirrored joint positions in torso lengths. This does not record
// a player and is independent of MediaPipe, network access and camera hardware.
function person({lean=0,x=0,left=[0,.94],right=[0,.94],step=0,knee=step,ankle=step,lift=0,feet=true,scale=.22,yaw=0,pelvis=yaw}={}){
  const p=Array(33).fill(null);
  const j=(index,u,v)=>{
    const a=radians(index<23?yaw:pelvis);
    p[index]={x:.5-(x+u*Math.cos(a))*scale/(4/3),y:.32+(v-lift)*scale,
      z:u*Math.sin(a)*scale/(4/3),visibility:.96};
  };
  j(11,lean-.36,0);j(12,lean+.36,0);j(23,-.22,1);j(24,.22,1);
  if(left)j(15,lean-.36-left[0],left[1]);
  if(right)j(16,lean+.36+right[0],right[1]);
  if(feet){
    j(25,-.22,1.8+knee);j(26,.22,1.8);
    j(27,-.22,2.58+ankle);j(28,.22,2.58);
  }
  return p;
}
function rig(mode="upper",scale=.22,turn="immersive",speed="light",neutral={}){
  let clock=0;
  const tracker=new Tracker(mode,turn,speed);
  const events=[];
  function sample(pose={},phase="walk",dt=50){
    const {controls}=tracker.sample(pose===null?[]:person({scale,...neutral,...pose}),4/3,clock+=dt,phase);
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
    const walking=hold({right:[.49,.09]});assert.equal(walking.yawStep,0);
    sample({right:[.06,.31]},"fight");
    const v=sample({right:[.55,.09]},"fight");assert.ok(v.yawStep>.50&&v.pitchStep<0);
    assert.equal(sample({},"fight").yawStep,0);sample();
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
  play({yaw:20},9);assert.ok(s.turned);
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
    const yaw=diff()*90/Math.PI;
    for(let i=0;i<9;i++)tick({yaw});
    for(let i=0;i<7;i++)tick();
    assert.ok(Math.abs(diff())<.055,"body turn should aim the walk at the pad");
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
test("turning the torso turns once, stops at rest and recentres only in direct mode",()=>{
  for(const mode of ["upper","full"])for(const turn of ["immersive","direct"]){
    for(const dt of [33,50,80]){
      const {sample}=rig(mode,.20,turn);
      let net=0;
      const stay=(yaw,ms)=>{
        for(let i=0;i<ms;i+=dt){
          const c=sample({yaw},"walk",dt);
          assert.equal(c.right,0);assert.equal(c.forward,0);net+=c.yawStep;
        }
      };
      const check=expected=>assert.ok(Math.abs(net-radians(expected))<radians(1.5),net+" vs "+expected);
      stay(30,600);check(turn==="direct"?30:60);
      const stop=net;stay(30,1800);assert.equal(net,stop);
      stay(0,530);check(turn==="direct"?0:60);
      stay(-22,580);check(turn==="direct"?-22:16);
      stay(0,500);check(turn==="direct"?0:16);
      stay(-22,580);stay(0,550);check(turn==="direct"?0:-28);
    }
  }
});
test("metric shoulders take priority over image depth, leaning stays separate and noisy rotations never accumulate",()=>{
  const {sample}=rig("upper",.19,"immersive","light",{yaw:4});
  const p=person({yaw:-17}),world=person({yaw:30,scale:.42});
  assert.ok(Math.abs(EchoMotion.body(p,4/3,false,world).yaw-radians(30))<1e-6);
  for(let i=0;i<600;i++){
    const c=sample({yaw:4+Math.sin(i*.17)*3,lean:.02*Math.cos(i)});
    assert.equal(c.yawStep,0);assert.equal(c.forward,0);
  }
  for(let i=0;i<7;i++){
    const lean=sample({lean:.25});
    assert.equal(lean.yawStep,0);assert.ok(lean.right>.3);
  }
  sample(null);
  for(let i=0;i<14;i++)assert.equal(sample({yaw:-28}).yawStep,0,"reacquisition needs neutral shoulders");
  sample();sample();
  let net=0;
  for(let i=0;i<14;i++)net+=sample({yaw:34,pelvis:4}).yawStep;
  assert.ok(Math.abs(net-radians(60))<radians(3));
});
test("small hand lifts scale to the calibrated rest position with quick release and adjustable sensitivity",()=>{
  for(const scale of [.17,.31]){
    const {tracker,hold,sample}=rig("upper",scale,"immersive","light",{left:[0,1.04]});
    for(let i=0;i<80;i++)assert.equal(sample({left:[0,1.04+.042*Math.sin(i)]}).forward,0);
    assert.equal(sample({left:[0,.91]}).forward,0);
    assert.ok(sample({left:[0,.91]},"walk",60).forward>.59);
    assert.equal(sample().forward,0);
    tracker.setSensitivity("steady");
    assert.equal(hold({left:[0,.91]}).forward,0);
    tracker.setSensitivity("very");
    assert.ok(hold({left:[0,.96]}).forward>.5);
    assert.equal(sample().forward,0);
    assert.equal(hold({left:[0,.31],right:[0,.30]}).forward,0,"two raised hands must not walk");
    assert.equal(hold({left:[.8,.46]}).forward,0);
  }
});
test("low knee and heel lifts both start a step; a resting foot, a single noisy frame and missing legs cannot drive",()=>{
  for(const part of ["ankle","knee"]){
    const {hold,sample,tracker}=rig("full");
    assert.equal(sample({[part]:.059}).forward,0);
    assert.equal(sample().forward,0);
    assert.ok(hold({[part]:.059},100).forward>.6);
    assert.equal(hold({},235).forward,0);
    assert.equal(sample({feet:false}).forward,0);
    assert.ok(hold({[part]:-.060},120).forward>.6);
    hold({},360);tracker.setSensitivity("steady");
    assert.equal(hold({[part]:.059},175).forward,0);
    tracker.setSensitivity("very");assert.ok(hold({[part]:.041},140).forward>.6);
    for(let i=0;i<80;i++){
      const c=sample({feet:false});assert.equal(c.forward,0);
    }
  }
});
test("01 camera and walk direction follow a 30 degree body sweep in both views without a held-wrist drift",()=>{
  for(const mode of ["follow","first"]){
    const g=EchoCampaign.createMission(1);g.start();
    const follow=new FollowCamera();
    follow.reset(mode==="first");follow.resize(1260,720,false);follow.centered=true;follow.update(g,0);
    const view=Object.assign(Object.create(WarehouseView.prototype),{game:g,follow,mode,camera:follow.camera});
    const start=follow.travelYaw,{sample}=rig();
    for(let i=1;i<=40;i++){
      const c=sample({yaw:i<=20?30:0,right:[.55,.2]});
      follow.look(c.turn,c.tilt,.05,c.yawStep,c.pitchStep);follow.update(g,i*.05);
    }
    const v=view.keyboardVector(0,-1);
    assert.ok(Math.abs(follow.travelYaw-start-radians(60))<.035);
    assert.ok(Math.abs(Math.atan2(v.x,-v.z)-follow.travelYaw)<1e-6);
    const matrix=follow.camera.matrixWorld.elements;
    assert.ok(Math.abs(Math.atan2(-matrix[8],matrix[10])-follow.travelYaw)<1e-6);
  }
});
test("perspective during a standing turn does not count as lifting the nearer foot",()=>{
  const {sample,tracker}=rig("full");
  sample();let total=0;
  for(let i=0;i<20;i++){
    const frame=person({yaw:35,ankle:.11,knee:.065}),world=person({yaw:35});
    const {controls:c}=tracker.sample(frame,4/3,tracker.last+40,"walk",world);
    assert.equal(c.forward,0);total+=c.yawStep;
  }
  assert.ok(Math.abs(total-radians(70))<.04);
});
test("a one-frame yaw outlier cannot leave an immersive turn behind",()=>{
  const {sample}=rig();
  for(const yaw of [0,0,23,0,0,0,0,0,0,-24,0,0,0,0,0]){
    assert.equal(sample({yaw}).yawStep,0);
  }
});
test("actual academy projection accepts torso turns and wrist corrections on all three balloons",async()=>{
  await import("../dist/academy-scene.js");
  const camera=new THREE.PerspectiveCamera(56,1280/720,.07,120);
  const screen=Object.assign(Object.create(EchoRooftop.Renderer.prototype),{camera,w:1280,h:720});
  const s=new EchoAcademy.Training(new EchoRecords.Book());
  s.go(2);
  const {sample}=rig();
  const play=(pose,n)=>{
    for(let j=0;j<n;j++){
      const c=sample(pose,"fight");
      if(c.event)s.action(c.event,screen.place(s,false));
      s.update(.05,c);
    }
  };
  const error=()=>{
    const dx=s.enemy.x-s.player.x,dz=s.player.z-s.enemy.z;
    return EchoAcademy.wrap(Math.atan2(dx,dz)-Math.asin(.56/Math.hypot(dx,dz))-s.yaw);
  };
  for(let hit=1;hit<=3;hit++){
    play({},10);
    if(Math.abs(error())>radians(11)){
      for(let n=0;n<3&&Math.abs(error())>radians(11);n++){
        play({yaw:Math.max(-36,Math.min(36,error()*90/Math.PI))},8);
        play({},8);
      }
    }
    const hand={right:[.06,.31]};
    play(hand,2);
    const delta=error();
    const depth=Math.hypot(s.enemy.x-s.player.x,s.player.z-s.enemy.z)+4;
    const pitch=Math.atan2(2.37-s.enemy.y,depth);
    const aim={right:[.06+delta/1.65,.31+(pitch-s.pitch)/.91]};
    play(aim,4);
    assert.equal(screen.place(s,false).on,true,"red sight for balloon "+hit);
    play({...aim,left:[0,.22]},2);
    assert.equal(s.hits,hit);
  }
  assert.equal(s.misses,0);
});
