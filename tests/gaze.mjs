import test from "node:test";
import assert from "node:assert/strict";
import T from "../dist/vendor/three.min.js";
import "../dist/simulation.js";
import "../dist/operations.js";
import "../dist/expert.js";
import "../dist/guard-policy.js";
import "../dist/yard.js";
import "../dist/transfer.js";
import "../dist/nailong-mesh.js";
import "../dist/nailong-rig.js";

globalThis.THREE=T;
globalThis.matchMedia=()=>({matches:false});
globalThis.DepotArt={surface:()=>({canvas:{},fillRect(){},createLinearGradient:()=>({addColorStop(){}})})};
await import("../dist/follow.js");
await import("../dist/port-match.js");
await import("../dist/relay-art.js");
await import("../dist/cast.js");

function kit(level){
  function obj(geometry,material,x,y,z,parent){
    const o=new T.Mesh(geometry,material);
    o.position.set(x,y,z);parent.add(o);return o;
  }
  return {level,avatar:"nailong",live:new T.Group(),obj,mat:color=>new T.MeshBasicMaterial({color}),
    beam(){},group:(x,y,z,parent)=>{const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;},
    box:(x,y,z,w,h,d,m,parent)=>obj(new T.BoxGeometry(w,h,d),m,x,y,z,parent)};
}

function depotRig(){
  const g=EchoCampaign.createMission(7);g.start();
  const f=new FollowCamera();f.resize(1120,590,false);f.update(g,0);
  const rig=EchoPort.relay(kit(g.level),new T.Group(),()=>({root:new T.Group(),draw(){}}),()=>{});
  let clock=0;
  function draw(cursor,n=1,{first=false,target=null}={}){
    let state;
    const aim=cursor?{point:target||{x:5,y:2,z:-2},aligned:!!target,cursor}:null;
    for(let i=0;i<n;i++)state=rig.draw(g,f.camera,first,false,aim,clock+=1/60,f.orbit)[0];
    return state;
  }
  return {g,f,draw};
}

test("the whole body turns with the lens, with no cursor feedback or changes to the recorded pose",()=>{
  const {g,f,draw}=depotRig();
  const before=JSON.stringify([g.player,g.frames,g.shots]);
  const actor=EchoCast.make(kit(g.level),0),start=draw(null).player.angle;
  f.pan(-380,-45);
  for(let i=1;i<=60;i++){
    f.update(g,i/60);
    const p=draw({x:-1,y:1}).player;
    actor.pose(p,0,p.angle,false,null);actor.root.updateMatrixWorld(true);
    const body=actor.body.getWorldDirection(new T.Vector3());
    const look=f.camera.getWorldDirection(new T.Vector3());look.y=0;
    assert.ok(body.dot(look.normalize())>.999);
    if(i===1)assert.ok(p.angle>start&&p.angle-start<.19);
  }
  const far=draw({x:-1,y:1}).player;
  assert.ok(Math.sin(far.angle-start)>.99&&far.lookPitch<0);
  assert.equal(draw(null,55).player.angle,far.angle);
  assert.equal(draw({x:-1,y:0},4,{first:true}).player.lookYaw,undefined);
  assert.equal(JSON.stringify([g.player,g.frames,g.shots]),before);
});

test("turning in place shifts weight, lifts alternating feet, and settles without altering the stance",()=>{
  const {g,f,draw}=depotRig();
  const actor=EchoCast.make(kit(g.level),0);
  draw(null);
  const position=actor.body.children.find(o=>o.isMesh).geometry.attributes.position;
  const toes=[-1,1].map(side=>Array.from({length:position.count},(_,i)=>i)
    .find(i=>side*position.getX(i)>.07&&position.getY(i)<.012));
  assert.ok(toes.every(Number.isInteger));
  const raised=new Set();
  let lag=false,p;
  f.pan(375,0);
  for(let i=0;i<70;i++){
    f.update(g,(i+1)/60);
    p=draw({x:.94,y:.08}).player;
    actor.pose(p,0,p.angle,false,null);
    if(!p.pivot)continue;
    if(Math.abs(p.pivot.hip)>.18)lag=true;
    const lifts=toes.map(i=>position.getY(i));
    assert.ok(Math.min(...lifts)<.02);
    lifts.forEach((h,j)=>{if(h>.05)raised.add(j);});
  }
  assert.equal(raised.size,2);assert.ok(lag);assert.equal(p.pivot,undefined);
  g.player.air=.8;
  assert.equal(draw({x:-1,y:0},8).player.pivot,undefined);
});

test("free look preserves the turned body, head and hands as the camera swings past the front",()=>{
  const {g,f,draw}=depotRig();
  f.pan(148,66);for(let i=1;i<50;i++)f.update(g,i/60);
  const cursor={x:.66,y:.27},before=draw(cursor,60),home=f.yaw;
  const press={currentTarget:{},pointerId:2,button:2,pointerType:"mouse",clientX:40,clientY:175};
  f.begin(press);
  for(let i=1;i<=72;i++){
    if(i<=32)f.turn({...press,clientX:40+i*18,clientY:175+i});
    if(i===41)assert.ok(f.end(press));
    f.update(g,i/60);
    const pose=draw(f.orbit?null:cursor);
    assert.ok(Math.abs(pose.player.angle-before.player.angle)<.001);
    assert.ok(Math.abs(pose.player.lookPitch-before.player.lookPitch)<.001);
    assert.ok(Math.abs(pose.twist-before.twist)<.001);
    assert.equal(pose.player.pivot,undefined);
  }
  assert.equal(f.yaw,home);assert.equal(f.orbit,null);
});

test("fine adjustments reach the contact while the feet stay aligned with the walking basis",()=>{
  const {g,f,draw}=depotRig();
  Object.assign(g.player,{x:1,y:g.level.upper,z:0,layer:"upper"});
  Object.assign(g.frames[0],g.player);
  const target={x:g.player.x+4,y:3.4,z:g.player.z};
  g.yard.enter(g);f.yaw=Math.PI/2;f.update(g,.1);
  g.tick(EchoSim.STEP,0,-1);
  const {player:p,twist}=draw({x:.6,y:0},40,{target:{...target,z:g.player.z}});
  assert.ok(Math.abs(p.angle-Math.PI/2)<.001);
  assert.ok(Math.abs(twist)<.001&&Math.abs(p.lookYaw)<.001);
  assert.ok(Math.abs(p.forward)<.001&&p.strafe>.999);
  assert.equal(g.player.angle,Math.PI);
});

test("a touch shot adjusts the hands without swinging the body out from under the camera",()=>{
  const {g,draw}=depotRig(),start=draw(null).player.angle;
  g.pulse(-3000,1800,-1000);
  assert.equal(g.shots.length,0);
  g.yard.enter(g);g.pulse(-3000,1800,-1000);
  const shot=draw(null,14);
  assert.equal(shot.player.angle,start);assert.ok(Math.abs(shot.twist)>.4);
  for(let i=0;i<16;i++)g.tick(EchoSim.STEP);
  assert.equal(draw(null,60).player.angle,start);
  draw({x:.75,y:.7},14);
  g.rewind();
  for(let i=0;i<18;i++)g.tick(EchoSim.STEP);
  assert.equal(draw(null).player.angle,start);
});

test("the dragon's head follows the face joint while the torso and feet keep their rest positions",()=>{
  const actor=EchoCast.make(kit(EchoCampaign.levels[6]),0);
  const meshes=[];actor.body.traverse(o=>{if(o.isMesh)meshes.push(o);});
  const skin=meshes.find(m=>m.geometry.attributes.position.count===NailongMesh[0].points.length/3);
  const face=meshes.filter(m=>m!==skin);
  const p={x:0,y:0,z:0};
  actor.pose(p,0,0,false,null);
  const positions=skin.geometry.attributes.position,rest=positions.clone();
  actor.pose({...p,lookYaw:1.15,lookPitch:.34},0,0,false,null);
  actor.body.updateMatrixWorld(true);
  assert.equal(face.length,3);
  for(const part of face)assert.ok(part.matrixWorld.equals(face[0].matrixWorld));
  const a=new T.Vector3(),b=new T.Vector3();
  let moved=0;
  for(let i=0;i<positions.count;i++){
    a.fromBufferAttribute(rest,i);b.fromBufferAttribute(positions,i);
    if(a.y<1.3)assert.ok(a.distanceTo(b)<1e-6);
    if(a.y>=1.62){
      if(a.distanceTo(b)>.05)moved++;
      assert.ok(a.applyMatrix4(face[0].matrixWorld).distanceTo(b)<1e-6);
    }
  }
  assert.ok(moved>150);
  actor.pose(p,0,0,false,null);
  for(let i=0;i<positions.count;i++){
    assert.ok(a.fromBufferAttribute(rest,i).distanceTo(b.fromBufferAttribute(positions,i))<1e-6);
  }
});
