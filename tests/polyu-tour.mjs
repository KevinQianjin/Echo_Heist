import test from "node:test";
import assert from "node:assert/strict";
import T from "../dist/vendor/three.min.js";
globalThis.THREE=T;
globalThis.matchMedia=()=>({matches:true});
globalThis.document={createElement(){
  const grad=()=>({addColorStop(){}});
  return {getContext(){return new Proxy({
    canvas:this,createLinearGradient:grad,createRadialGradient:grad,measureText(){return {width:10};}
  },{get:(o,k)=>k in o?o[k]:()=>{}});}};
}};
for(const name of ["simulation","harbor","vista","warehouse","polyu-geo","polyu-plan","polyu-world","polyu-tour"])
  await import("../dist/"+name+".js");

const plan=PolyUPlan;
const makeKit=()=>buildWarehouse({id:11,campus:true},"courier",12,{create:k=>k});
test("PolyU building shells, sub-volumes and the three raised decks share the same metre grid",()=>{
  assert.equal(Object.keys(PolyUGeo.campus).length,60);
  assert.equal(plan.decks.length,3);
  assert.equal(plan.sites.length,20);
  assert.equal(new Set(plan.sites.map(s=>s.code)).size,20);
  for(const [code,[,p]] of plan.buildings){
    assert.ok(p.every(Number.isFinite)&&p.length>=6&&p.length%2===0,code);
  }
  for(const site of plan.sites){
    assert.ok(plan.free(site.x,site.z),site.code);
    const t=plan.target(site);
    assert.ok(Math.abs(Math.sin(t.yaw)*(site.tz-site.z)+Math.cos(t.yaw)*(site.tx-site.x))<.001,site.code);
  }
});

test("all twenty stops remain connected around walls, planters, columns and bridge edges",()=>{
  // Keep the real exterior, replacing only cosmetic branches and the character.
  globalThis.EchoCampusDetail={build:()=>({tree(){},frond(){}})};
  globalThis.EchoCast={make:()=>({})};
  const model=PolyUWorld.build(makeKit());
  const seen=new Uint8Array(450*850),index=(x,z)=>(z+320)*450+x+240;
  const queue=[[-26,155]];
  while(queue.length){
    const [x,z]=queue.pop(),i=index(x,z);
    if(seen[i])continue;
    seen[i]=1;
    if(!model.clear(x,z))continue;
    seen[i]=2;
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
  }
  for(const {code,x,z} of plan.sites)assert.equal(seen[index(x,z)],2,code);
  for(const code of ["V","M","L","CD","Z","X","Y","VA","VS","ICON"])
    assert.ok(model.fixed.getObjectByName("PolyU · "+code),code);
  const angle=new T.PerspectiveCamera();
  angle.position.set(-35,2,148);model.update(angle);
  const close=model.fixed.getObjectByName("L · reveal").parent;
  assert.ok(close.visible);
  angle.position.set(-125,350,-200);model.update(angle);
  assert.equal(close.visible,false);
  angle.position.set(-35,2,148);model.update(angle);
  assert.equal(close.visible,true);
});

test("sprinting cannot tunnel through the library, while flight clears the roof",()=>{
  const p={x:-24,z:156};
  plan.walk(p,112,0);
  assert.ok(p.x<0&&p.x>-24);
  assert.ok(!plan.free(7,154));
  assert.ok(PolyUTour.flyHeight(7,154)>26);
  assert.ok(PolyUTour.flyHeight(-4,84)>79);
  assert.ok(PolyUTour.flyHeight(198,155)>=10);
  assert.ok(!plan.free(-360,0));
  assert.ok(plan.free(131,148));
});

test("the sculpted tower has finite positions and a UV per vertex",()=>{
  const g=new T.Group(),m=new T.MeshStandardMaterial();
  PolyUWorld.innovation(g,{glass:m,white:m,stone:m,metal:m});
  const bounds=new T.Box3().setFromObject(g);
  assert.ok(bounds.max.y>64&&bounds.max.y<82);
  assert.ok(bounds.min.x<-60&&bounds.max.x>5);
  for(const child of g.children){
    assert.ok(child.geometry.attributes.position.array.every(Number.isFinite));
    assert.equal(child.geometry.attributes.uv.count,child.geometry.attributes.position.count);
  }
});
