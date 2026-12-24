import test from "node:test";
import assert from "node:assert/strict";
import T from "../dist/vendor/three.min.js";

globalThis.THREE=T;
// Geometry tests only. The scene builder needs a canvas for its map atlas.
globalThis.document={createElement(){
  const gradient=()=>({addColorStop(){}});
  return {getContext(){return {
    canvas:this,createLinearGradient:gradient,createRadialGradient:gradient,
    getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4)};},
    putImageData(){},drawImage(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){},
    save(){},restore(){},translate(){},scale(){},setLineDash(){},strokeText(){},stroke(){},arc(){},measureText(){return {width:1};},fillText(){}
  };}};
}};
globalThis.matchMedia=()=>({matches:true});
for(const name of ["simulation","operations","expert","guard-policy","yard","transfer","campus","harbor","hillside","vista",
  "operative","nailong-mesh","nailong-rig","wardrobe","threads","cast","yard-art","campus-detail","campus-facades","campus-scene","warehouse","port-match","beluga","port-art","relay-art","follow","view"])
  await import("../dist/"+name+".js");

test("campus water stays local to the courtyard, pavilion and north-facing bay",()=>{
  const sites=["courtyard-pool","campus-lake","clear-water-bay"];
  for(let id=8;id<=12;id++){
    const g=EchoCampaign.createMission(id),model=buildWarehouse(g.level);
    const water=model.live.children.filter(o=>sites.includes(o.name));
    assert.deepEqual(water.map(o=>o.name),id<11?[sites[id-8]]:[]);
    if(!water.length)continue;
    const {min,max}=new T.Box3().setFromObject(water[0]);
    assert.ok(max.y<0);
    if(id===8)assert.ok(min.x>=-6.051&&max.x<=-2.229&&min.z>=-2.101&&max.z<=2.101);
    if(id===9)assert.ok(min.z>=-6.101&&max.z<=6.101&&max.x>17);
    if(id===10)assert.ok(max.z< -10&&max.y< -3);
  }
});
test("the four campus light presets change sky, shadows and lamps without changing mission state",()=>{
  assert.equal(DepotArt.campusLighting(7,21),null);
  for(const id of [8,9,10,11,12]){
    const g=EchoCampaign.createMission(id),before=JSON.stringify(g);
    assert.equal(DepotArt.campusLighting(id,0).time,[18,6,12,18,21][id-8]);
    const azimuths=new Set(),skies=new Set();
    for(const hour of [6,12,18,21]){
      const {fixed,lamps}=buildWarehouse(g.level,"courier",hour);
      const l=fixed.userData.lighting;
      assert.equal(l.time,hour);assert.equal(lamps.filter(lamp=>lamp.street).length,hour===12?0:id===10?4:8);
      skies.add(l.sky.join());azimuths.add(l.from.join());
      assert.equal(JSON.stringify(g),before);
    }
    assert.equal(skies.size,4);assert.equal(azimuths.size,4);
  }
});
test("CUHK marks the timed exit on both rails and dims them on expiry",()=>{
  const g=EchoCampaign.createMission(9),model=buildWarehouse(g.level);
  const lamps=model.live.children.filter(o=>o.name==="water-bridge-light");
  assert.equal(lamps.length,2);
  for(const [latched,timer,color] of [[false,0,0x334862],[true,7,0x65fff0],[true,2.9,0xffdb84],[false,0,0x334862]]){
    Object.assign(g,{latched,timer});
    model.animate(g,0,new T.PerspectiveCamera(),false,null,null,null);
    assert.ok(lamps.every(o=>o.material.color.getHex()===color));
  }
});
test("the HKU southern bell is visible over the arcade in isometric view, and the clock tower fits the opening lens",()=>{
  const game=EchoCampaign.createMission(8),{fixed}=buildWarehouse(game.level);
  const follow=new FollowCamera();
  follow.setWalls(fixed,8);
  const overview=new T.OrthographicCamera(-16,16,10,-10,.1,100);
  const view=Object.assign(Object.create(WarehouseView.prototype),{
    game,follow,overview,stage:{dataset:{},style:{setProperty(){}}},scene:{},right:new T.Vector3(),resize(){}
  });
  view.setCamera("isometric");
  const {x,z}=game.level.points.b;
  const ray=new T.Raycaster(new T.Vector3(x,.13,z),overview.getWorldDirection(new T.Vector3()).negate());
  assert.equal(ray.intersectObject(fixed,true).length,0);
  follow.centered=true;follow.resize(1440,900,false);follow.update(game,0);
  const tower=fixed.getObjectByName("campus-landmark");
  const bounds=new T.Box3().setFromObject(tower,true);
  const peak=new T.Vector3(tower.position.x,bounds.max.y,tower.position.z).project(follow.camera);
  assert.ok(peak.y<.95&&peak.y>.3&&Math.abs(peak.x)<.9);
});
test("CityU's folded roof fits the portrait opening in both touch and mouse follow views",()=>{
  const g=EchoCampaign.createMission(12),{fixed}=buildWarehouse(g.level);
  const building=fixed.getObjectByName("campus-landmark");
  for(const centered of [false,true]){
    const lens=new FollowCamera();lens.centered=centered;lens.setWalls(fixed,12);
    lens.resize(390,844,false);lens.update(g,0);
    const p=new T.Vector3();let left=Infinity,right=-Infinity;
    building.traverse(o=>{
      const pos=o.geometry?.attributes.position;
      if(!pos)return;
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
        if(p.y<5.2)continue; // Exclude foreground trees and steps.
        p.project(lens.camera);left=Math.min(left,p.x);right=Math.max(right,p.x);
      }
    });
    assert.ok(left>-.97&&left<-.7&&right>.7&&right<.97);
  }
});
test("two overlapping Nailong tapes render one body at most and reappear independently as they separate",()=>{
  const g=EchoCampaign.createMission(11);g.start();
  const model=buildWarehouse(g.level,"nailong"),camera=new T.PerspectiveCamera();
  const visible=i=>model.live.getObjectByName("echo-"+i).visible;
  g.tapes=[1,2].map(id=>({id,frames:[{...g.player}],duration:1,shots:[],flags:{}}));
  const draw=first=>model.animate(g,0,camera,first,null,null,null);
  draw(false);assert.ok(!visible(1)&&!visible(2));
  for(const t of g.tapes)Object.assign(t.frames[0],g.level.points.a);
  draw(false);assert.ok(visible(1)&&!visible(2));
  Object.assign(g.tapes[1].frames[0],g.level.points.b);
  draw(false);assert.ok(visible(1)&&visible(2));
  Object.assign(g.player,g.level.points.b);
  draw(true);assert.ok(visible(1)&&!visible(2));
  assert.equal(g.tapes.length,2);
});
test("PolyU close guards have bounded projected size, stay shootable and leave room for the crosshair",()=>{
  const g=EchoCampaign.createMission(11);
  g.start();g.yard.enter(g);g.yard.spawn(g,1);
  const camera=new T.PerspectiveCamera(62,1.6,.1,100);
  camera.updateMatrixWorld();
  const view=Object.assign(Object.create(WarehouseView.prototype),{
    game:g,mode:"follow",camera,point:new T.Vector3(),w:1440,h:900
  });
  const [b]=g.yard.bots;
  for(const bot of g.yard.bots)Object.assign(bot,{x:0,y:0,z:1});
  for(const depth of [.4,.9,1.6,3,8]){
    b.z=-depth;
    const scale=buildYard.lensScale(camera,b);
    assert.ok(scale>0&&scale<=1);
    assert.ok(.77*scale*camera.projectionMatrix.elements[5]/depth<.28);
    assert.equal(view.shotAt({x:0,y:0}).target,b);
    const [bar]=view.layoutGuardBars();
    assert.ok(bar.y+bar.h/2<view.h/2-18);
  }
  assert.equal(buildYard.lensScale(camera,b),1);
});

function landmark(id){
  const {fixed}=buildWarehouse(EchoCampaign.createMission(id).level);
  fixed.updateMatrixWorld(true);
  return fixed.getObjectByName("campus-landmark");
}
test("the three HKU doorways open through the brickwork to recessed doors",()=>{
  const main=landmark(8);
  const ray=new T.Raycaster();
  function hit(x,y){
    ray.set(main.localToWorld(new T.Vector3(x,y,6.5)),new T.Vector3(1,0,0));
    return ray.intersectObject(main,true)[0];
  }
  for(const x of [-2.08,0,2.08]){
    const door=hit(x,1.73),arch=hit(x,3.516);
    assert.equal(door.object.material.name,"oak");
    assert.ok(door.distance>arch.distance+.6);
    assert.equal(hit(x,5.45).object.material.name,"sash");
  }
});
test("campus landmarks stay outside the course and all facade maps fit the software sampler",()=>{
  for(let id=8;id<=12;id++){
    const model=landmark(id),bounds=new T.Box3().setFromObject(model,true);
    assert.ok(bounds.min.x>10.55,"landmark "+id+" at "+bounds.min.x);
    const checked=new Set();
    model.traverse(o=>{
      if(!o.isMesh||checked.has(o.geometry))return;
      checked.add(o.geometry);
      const {position,normal,uv}=o.geometry.attributes;
      assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
      // Normalising the extruded Float32 outlines may round just past 0 or 1.
      if(o.material.map)assert.ok(uv.array.every(n=>n>=-1e-7&&n<=1+1e-7),id+" "+o.material.name);
    });
  }
});

test("the five campuses use rooted branching trees with distinct three-dimensional foliage",()=>{
  const branches=new Set();
  for(let id=8;id<=12;id++){
    const {fixed}=buildWarehouse(EchoCampaign.createMission(id).level,"mint",12);
    const tree=fixed.getObjectByName("campus-tree");
    assert.ok(tree);
    const bark=tree.getObjectByName("furrowed-bark");
    const leaves=tree.getObjectByName("leaf-sprays");
    assert.deepEqual(tree.children,[bark,leaves]);
    assert.ok(bark.geometry.attributes.position.count>420);
    assert.ok(leaves.material.alphaTest>.25&&leaves.material.side===T.DoubleSide);
    const {position,uv}=leaves.geometry.attributes;
    leaves.geometry.computeBoundingBox();
    const extent=leaves.geometry.boundingBox.getSize(new T.Vector3());
    assert.ok(Math.min(extent.x,extent.y,extent.z)>.36);
    assert.ok(position.array.every(Number.isFinite)&&uv.array.every(v=>v>=0&&v<=1));
    branches.add(Array.from(position.array.slice(0,21)).join());
  }
  assert.equal(branches.size,5);
});

function fitting(id){
  const s={...EchoWardrobe.initial(8),id};
  return buildWarehouse(null,id,null,{level:8,s,create:kit=>EchoCast.make(kit,0)});
}
test("the armature bake covers the exact supplied topology, sleeves and jacket",()=>{
  const actor=fitting("mint");
  const jacket=actor.body.getObjectByName("embroidered-jacket");
  assert.equal(NailongRig.hem.length,jacket.geometry.attributes.position.count);
  assert.equal(NailongRig.body.length,NailongMesh[0].points.length*2);
  assert.ok(NailongRig.hem.some(v=>v>0&&v<255));
  for(let i=0;i<NailongRig.body.length;i+=6){
    const [head,arm,fore,leg,low,foot]=NailongRig.body.slice(i,i+6);
    assert.ok(head+arm+leg<=255&&fore<=arm&&foot<=low&&low<=leg);
  }
});

test("the sailor, cap and headset have separate reach targets, including reduced-motion preview",()=>{
  const hands=new Set();
  for(const id of ["nailong","mint","courier"]){
    const actor=fitting(id);
    const a=Object.freeze({x:0,y:0,z:0,signature:.61});
    actor.pose(a,.61,0,false,null);
    const v=actor.body.getObjectByName("nailong-skin").geometry.attributes.position;
    const palm=new T.Vector3();
    let count=0;
    for(const i of NailongMesh[0].arms){
      if(NailongMesh[0].points[i*3]>0||NailongMesh[0].points[i*3+1]>8000)continue;
      palm.add(new T.Vector3().fromBufferAttribute(v,i));count++;
    }
    palm.divideScalar(count);
    assert.ok(palm.y>1.58&&palm.x<0,id+" wrist should reach the head");
    hands.add(palm.y.toFixed(2));
  }
  assert.equal(hands.size,3);
});

test("the support foot holds its ground, the cloth trails a turn and scrubbing resets the pose",()=>{
  globalThis.matchMedia=()=>({matches:false});
  try{
    const actor=fitting("mint"),skin=actor.body.getObjectByName("nailong-skin");
    const coat=actor.body.getObjectByName("embroidered-jacket").geometry.attributes.position;
    const sole=NailongRig.body.findIndex((w,k)=>k%6===5&&w===255&&NailongMesh[0].points[(k-5)/2]<0);
    assert.ok(sole>=0);
    const position=skin.geometry.attributes.position;
    const foot=()=>new T.Vector3().fromBufferAttribute(position,Math.floor(sole/6)).applyMatrix4(actor.body.matrixWorld);
    const pose=(z,t,angle=0,walking=true)=>{
      actor.pose(Object.freeze({x:0,y:0,z,walking,forward:1,strafe:0}),t,angle,false,null);
      actor.root.updateMatrixWorld(true);
      assert.ok(position.array.every(Number.isFinite));
    };
    pose(0,0);const start=foot(),hem=coat.getZ(0);
    for(let n=1;n<=9;n++){
      pose(.04*n,n/60);
      const v=foot();assert.ok(Math.abs(v.y-start.y)<.006&&Math.abs(v.z-start.z)<.026);
    }
    pose(.36,.18,.25,false);
    assert.ok(Math.abs(coat.getZ(0)-hem)>.001);
    pose(0,0);assert.ok(foot().distanceTo(start)<1e-6);
  }finally{globalThis.matchMedia=()=>({matches:true})}
});

test("the five campus districts keep the course clear, with a real mid-distance gallery and coast",()=>{
  const names=["pok-fu-lam-college","sha-tin-hill-college","bay-terrace","hung-hom-academic-wing","kowloon-tong-labs"];
  for(let i=0;i<5;i++){
    const game=EchoCampaign.createMission(i+8),{fixed}=buildWarehouse(game.level);
    const district=fixed.getObjectByName("campus-surroundings");
    const wings=district.children.filter(o=>o.name===names[i]);
    assert.ok(wings.length>=5);
    for(const o of [...wings,district.getObjectByName("west-gallery")]){
      const bounds=new T.Box3().setFromObject(o);
      assert.ok(!bounds.intersectsBox(new T.Box3(new T.Vector3(-12,-4,-7),new T.Vector3(12,15,7))));
      assert.ok(bounds.max.y-bounds.min.y>4);
    }
    const coast=district.getObjectByName("clear-water-headlands");
    assert.equal(Boolean(coast),i===2);
    if(coast){
      assert.ok(coast.getObjectByName("harbour-launch"));
      assert.equal(coast.children.filter(o=>o.name==="dinghy").length,4);
      assert.ok(new T.Box3().setFromObject(coast,true).max.z < -10);
    }
  }
});

test("the campus dome and CPU renderer agree on bearings, pitch and the 360 degree seam",()=>{
  const width=6144,height=2208,unit=width/(2*Math.PI);
  const panorama={campus:true,width,height,pixels:new Uint8ClampedArray(width*height*4)};
  const colors=new Uint32Array(panorama.pixels.buffer);
  for(let j=0;j<colors.length;j++)colors[j]=j;
  const dome=EchoVista.dome(panorama);
  const {position,uv}=dome.geometry.attributes;
  for(let i=0;i<position.count;i+=19){
    const v=new T.Vector3().fromBufferAttribute(position,i).normalize();
    if(Math.abs(v.y)>.99)continue;
    const angle=Math.atan2(v.x,-v.z);
    assert.ok(Math.cos(uv.getX(i)*2*Math.PI-angle)>.99999);
    assert.ok(Math.abs(uv.getY(i)*height-(1536-Math.asin(v.y)*unit))<.001);
  }
  const weather=Object.create(HarborWeather.prototype);
  const w=155,h=79;
  weather.dome=dome;weather.w=w;weather.panorama=panorama;
  weather.back={canvas:{width:w,height:h},putImageData(){},
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)})};
  function project(yaw,pitch){
    EchoVista.project(weather,yaw,pitch,w/2,h/2,88);
    return new Uint32Array(weather.skyPixels.data.buffer).slice();
  }
  for(const pitch of [-.51,0,.397]){
    assert.deepEqual(project(-Math.PI,pitch),project(Math.PI,pitch));
    for(const yaw of [-1.5,-.003,0,.002,1.5,3.14]){
      const frame=project(yaw,pitch);
      for(const [x,y] of [[77,39],[0,0],[124,69],[35,72]]){
        const u=(x-77)/88,v=(39-y)/88,z=Math.cos(pitch)+v*Math.sin(pitch);
        const column=(yaw+Math.atan2(u,z))*unit;
        const row=1536-Math.atan2(v*Math.cos(pitch)-Math.sin(pitch),Math.hypot(u,z))*unit;
        const pixel=frame[y*w+x];
        assert.ok(Math.abs(Math.floor(pixel/width)-row)<4);
        assert.ok(Math.cos((pixel%width-column)/unit)>.99998);
      }
    }
  }
  const parent=new T.Scene();parent.add(dome);weather.dispose();
  assert.equal(parent.children.length,0);
});

test("the bay swaps from map to horizon without losing animated water or reduced motion",()=>{
  const g=EchoCampaign.createMission(10);
  const before=[EchoVista.clouds,EchoVista.relief],previous=globalThis.matchMedia;
  try{
    EchoVista.clouds=EchoVista.relief={width:6144};
    globalThis.matchMedia=()=>({matches:false});
    const model=buildWarehouse(g.level);
    const glints=model.live.getObjectByName("bay-ripples"),plane=model.live.getObjectByName("clear-water-bay");
    const cam=new T.PerspectiveCamera();
    model.animate(g,1,cam);
    assert.ok(!plane.visible&&glints.visible);
    const first=glints.geometry.attributes.position.array.slice();
    model.animate(g,2,cam);
    assert.notDeepEqual(first,glints.geometry.attributes.position.array);
    model.animate(g,2,new T.OrthographicCamera());
    assert.ok(plane.visible&&!glints.visible);
    EchoVista.clouds=null;
    model.animate(g,3,cam);
    assert.ok(plane.visible&&!glints.visible);
    globalThis.matchMedia=()=>({matches:true});
    assert.equal(buildWarehouse(g.level).live.getObjectByName("bay-ripples"),undefined);
  }finally{
    [EchoVista.clouds,EchoVista.relief]=before;
    globalThis.matchMedia=previous;
  }
});
