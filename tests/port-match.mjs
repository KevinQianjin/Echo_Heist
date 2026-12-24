import test from "node:test";
import assert from "node:assert/strict";
import THREE from "../dist/vendor/three.min.js";
import "../dist/simulation.js";
import "../dist/operations.js";
import "../dist/expert.js";
import "../dist/guard-policy.js";
import "../dist/yard.js";
import "../dist/transfer.js";
globalThis.THREE=THREE;
await import("../dist/port-match.js");

const V=THREE.Vector3,level=EchoCampaign.levels[6];
function create(){
  const sounds=[];
  const m=new EchoPort.Match(level,(event,pan=0)=>sounds.push({event,pan}));
  m.play();
  return {m,sounds};
}

test("port round crosses both walkways, respects cover, returns down the slope and leaves the lift intact",()=>{
  const before=JSON.stringify(level),{m,sounds}=create();
  m.player.z=0;m.yaw=Math.PI/2;
  m.advance(1.96,{z:1});
  assert.ok(m.player.y>.85&&m.player.y<1.2);
  m.advance(4,{z:1});assert.ok(m.player.x>9.9);assert.equal(m.player.y,level.upper);
  m.advance(6,{z:-1,run:true});assert.ok(m.player.x< -10);assert.equal(m.player.y,0);
  assert.ok(sounds.some(e=>e.event==="grateStep")&&sounds.some(e=>e.event==="deckStep"));
  m.player.z=-1;m.advance(1,{z:1});
  assert.ok(m.player.x< -6.7&&m.player.x> -7);
  assert.equal(JSON.stringify(level),before);
  assert.equal(EchoCampaign.createMission(7).liftY,0);
});

test("first-person and shoulder views share an aim point and preserve look direction, including while zoomed",()=>{
  for(const [w,h] of [[390,760],[1220,600],[860,390]]){
    const {m}=create();m.w=w;m.h=h;m.look(.27,-.24);
    const focus=m.eye.clone().addScaledVector(m.forward,6),yaw=m.yaw,tilt=m.tilt;
    const shoulder=m.camera.position.clone();
    for(const first of [true,false]){
      m.switchView();assert.equal(m.first,first);
      const v=focus.clone().project(m.camera);
      assert.ok(Math.hypot(v.x,v.y)<.00001);
      assert.equal(m.yaw,yaw);assert.equal(m.tilt,tilt);
      if(first)assert.equal(m.camera.position.distanceTo(m.eye),0);
      else assert.ok(shoulder.distanceTo(m.camera.position)<.00001);
    }
    const wide=m.camera.fov;
    m.advance(.55,{aim:true});assert.ok(m.camera.fov<wide-15);
    m.look(.2,1e4);assert.ok(m.tilt<1);
    m.look(-.1,-1e4);assert.ok(m.tilt>-.9);
  }
});

test("aimed light balls start at the visible toy, score once and briefly light the balloon's ring",()=>{
  const {m,sounds}=create();m.tip=new V(-7.435,1.277,2.569);
  assert.equal(m.pick(),m.bots[0]);
  m.pulse();m.pulse();
  assert.equal(m.orbs.length,1);assert.deepEqual(m.orbs[0].p,m.tip);
  m.advance(.27);assert.equal(m.playerScore,1);assert.ok(m.bots[0].tag>0);
  assert.ok(m.hit>0&&sounds.some(e=>e.event==="sparkle"));
  m.advance(.62,{fire:true});assert.equal(m.playerScore,1);
});

test("Nailong in each outfit cheers, with no movement or score change, even before play and after a win",()=>{
  const sounds=[];
  const m=new EchoPort.Match(level,event=>sounds.push(event),"nailong");
  const player=m.player.clone();
  m.cheer();m.cheer();m.advance(.5);
  assert.deepEqual(sounds,["nailong"]);assert.equal(m.time,0);
  assert.ok(m.trick>0&&m.trick<EchoPort.danceDuration);
  m.play();assert.equal(m.trick,0);
  m.cheer();m.advance(.24);m.pause();const remaining=m.trick;
  m.advance(1);assert.equal(m.trick,remaining);
  m.play();m.advance(1.28);
  assert.equal(m.trick,0);assert.ok(m.player.equals(player));
  assert.equal(m.playerScore,0);
  m.playerScore=99;m.advance(30);
  assert.equal(m.status,"over");assert.equal(m.trick,EchoPort.danceDuration);
  assert.equal(sounds.at(-1),"win");m.advance(2);
  assert.equal(m.time,30);assert.equal(m.trick,0);assert.equal(m.playerScore,99);
  for(const avatar of ["courier","mint"]){
    const cues=[];
    const other=new EchoPort.Match(level,name=>cues.push(name),avatar);
    other.cheer();assert.equal(other.trick,EchoPort.danceDuration);
    assert.deepEqual(cues,["nailong"]);
  }
});

test("opposing orbs score on interception, stop at freight and flash the player shield only once",()=>{
  const {m}=create();
  const orb=(x,z,vx,mine=false)=>({p:new V(x,1.27,z),v:new V(vx,0,0),age:0,mine});
  m.orbs=[orb(-8.28,1,26,true),orb(-7.25,1,-4)];
  m.advance(.15);assert.equal(m.playerScore,1);assert.equal(m.orbs.length,0);
  m.orbs=[orb(-7.38,-1,26,true)];m.advance(.1);
  assert.equal(m.orbs.length,0);assert.equal(m.playerScore,1);
  m.orbs=[orb(-7.66,m.player.z,-5),orb(-7.6,m.player.z,-5)];
  m.advance(.3);assert.ok(m.shield>0);assert.equal(m.botScore,1);
  assert.ok(m.side>0);
});

test("port clock, charge, team entry and results are independent of frame rate and pause",()=>{
  const results=[];
  for(const fps of [20,60]){
    const {m,sounds}=create();
    m.advance(1.54,{fire:true});assert.equal(m.burst,1);
    m.advance(.02);m.advance(.05,{fire:true});
    for(let i=0;i<2;i++){m.advance(.49);m.advance(.04,{fire:true});}
    assert.ok(m.recharge>1.43);
    m.advance(.5);assert.ok(m.recharge>0);
    m.pause();const snapshot=[m.time,m.recharge,m.player.x,m.orbs.length,m.playerScore];
    m.pulse();m.advance(20,{fire:true,z:1});
    assert.deepEqual([m.time,m.recharge,m.player.x,m.orbs.length,m.playerScore],snapshot);
    m.play();m.advance(1.2);assert.equal(m.recharge,0);assert.equal(m.heat,0);
    assert.ok(sounds.some(s=>s.event==="charge"));assert.equal(m.bots[2].active,false);
    for(let i=0;i<fps*29;i++)m.advance(1/fps);
    assert.equal(m.bots[2].active,true);assert.equal(m.status,"over");assert.equal(m.time,30);
    assert.ok(sounds.some(s=>s.event==="toss"&&Math.abs(s.pan)>.01));
    results.push([m.playerScore,m.botScore]);
    m.play();assert.equal(m.time,0);assert.equal(m.playerScore+m.botScore,0);
  }
  assert.deepEqual(results[0],results[1]);
});

test("free aim follows the pointer independently of camera rotation and zoom",()=>{
  const {m}=create();
  m.look(.16,0);
  const {yaw,tilt}=m;
  for(const first of [false,true]){
    if(m.first!==first)m.switchView();
    for(const zoom of [0,1]){
      m.zoom=zoom;m.placeCamera();
      m.aimAt(.09,.1);
      assert.equal(m.pick(),null);
      const p=m.bots[0].p.clone().project(m.camera);
      assert.ok(Math.abs(p.x)>.05&&Math.abs(p.x)<1&&Math.abs(p.y)<1);
      m.aimAt((p.x+1)/2,(1-p.y)/2);
      assert.equal(m.pick(),m.bots[0]);
      assert.equal(m.yaw,yaw);
      assert.equal(m.tilt,tilt);
    }
  }
});

test("the practice camera can look around without steering, firing or losing its heading",()=>{
  for(const first of [true,false]){
    const {m}=create();
    m.first=first;m.placeCamera();
    const {yaw,tilt}=m,start=m.player.angle,dir=m.forward.clone();
    m.beginOrbit();m.look(2.71,.22);m.advance(.3,{fire:true});
    assert.ok(m.forward.dot(dir)<-.78);
    assert.equal(m.delay,0);assert.equal(m.player.angle,start);
    assert.equal(m.yaw,yaw);assert.equal(m.tilt,tilt);
    m.endOrbit();m.advance(.13);assert.ok(m.orbit);
    m.advance(.23);assert.equal(m.orbit,null);
    assert.ok(m.forward.distanceTo(dir)<1e-6);
    m.panX=.43;m.advance(.56);
    assert.ok(Math.abs(m.yaw-yaw-.43)<.001);
    assert.equal(m.player.angle,Math.PI-m.yaw);
  }
});

test("a high shot from the starting line does not drop the shoulder camera behind the lower rail",()=>{
  const {m}=create();
  m.look(0,-.69);
  assert.ok(m.camera.position.x< -10.03||m.camera.position.z>4.49);
  assert.ok(m.camera.position.y>1);
});
