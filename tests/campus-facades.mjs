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
    putImageData(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},fill(){},
    save(){},restore(){},translate(){},scale(){},measureText(){return {width:1};},fillText(){}
  };}};
}};
globalThis.matchMedia=()=>({matches:true});
for(const name of ["simulation","operations","expert","guard-policy","yard","transfer","campus","harbor",
  "operative","nailong-mesh","cast","yard-art","campus-facades","campus-scene","warehouse","port-match","port-art","relay-art","follow","view"])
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
