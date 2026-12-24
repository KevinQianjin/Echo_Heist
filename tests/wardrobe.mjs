import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import T from "../dist/vendor/three.min.js";
globalThis.THREE=T;
const store=new Map();
globalThis.localStorage={
  getItem:k=>store.get(k)??null,
  setItem:(k,v)=>store.set(k,v)
};
for(const name of ["simulation","operations","expert","guard-policy","yard","transfer",
    "wardrobe","warehouse","port-match","beluga","port-art"])
  await import("../dist/"+name+".js");

const require=createRequire(import.meta.url);
function reload(){
  delete require.cache[require.resolve("../dist/wardrobe.js")];
  require("../dist/wardrobe.js");
}
const fitKey="echo-heist-outfits-v2";
const initial=()=>Array.from({length:13},(_,i)=>EchoWardrobe.initial(i));
const badge="data:image/webp;base64,MTIz";

test("each campus opens with its own monogram, palette and independent outfit",()=>{
  const W=EchoWardrobe;
  assert.deepEqual(W.campus,["HKU","CUHK","HKUST","PolyU","CityUHK"]);
  assert.equal(W.names.length,6);
  const palettes=new Set();
  for(let i=0;i<13;i++){
    const s=W.get(i);
    if(i>=8){
      assert.equal(s.front,"school");assert.equal(s.back,"number");
      palettes.add(W.palette(s,i).main);
    }else assert.ok(Number.isInteger(s.front)&&!s.team);
    s.id="not a saved outfit";
    assert.notEqual(W.get(i).id,s.id);
  }
  assert.equal(palettes.size,5);
});

test("temporary pictures never enter storage, opted-in copies share one thumbnail and removal persists",()=>{
  const W=EchoWardrobe,fits=initial();
  Object.assign(fits[0],{id:"mint",front:"custom",custom:badge});
  W.save(fits);
  assert.equal(W.get(0).custom,badge);
  assert.ok(!store.get(fitKey).includes(badge));
  fits[0].remember=true;fits[3]={...fits[0]};
  W.save(fits);
  const saved=JSON.parse(store.get(fitKey));
  assert.deepEqual(saved.images,[badge]);
  assert.equal(saved.fits[0].custom,saved.fits[3].custom);
  W.save(initial());
  assert.ok(!store.get(fitKey).includes(badge));
});

test("old avatar choices migrate without replacing individual fits or accepting remote images",()=>{
  store.clear();store.set("echo-heist-avatar-v1","courier");
  reload();
  const W=EchoWardrobe;
  assert.equal(W.get(8).id,"courier");assert.equal(W.get(8).front,"school");
  const fits=initial();
  Object.assign(fits[2],{front:"custom",custom:"https://example.com/logo",remember:true,size:1050});
  Object.assign(fits[1],{id:"mint",back:"school"});
  fits[8].id="invalid";
  W.save(fits);
  assert.equal(W.get(2).custom,"");assert.equal(W.get(2).size,110);
  assert.notEqual(W.get(1).back,"school");
  reload();
  assert.equal(EchoWardrobe.get(1).id,"mint");
  assert.equal(EchoWardrobe.get(8).id,"mint");
  assert.equal(EchoWardrobe.get(0).id,"courier");
  store.clear();
});

test("upload refuses an oversized file or a mislabeled SVG before decoding",async()=>{
  const W=EchoWardrobe;
  await assert.rejects(W.upload({size:5*1024*1024+1}),/5 MB/);
  await assert.rejects(W.upload(new Blob(["<svg></svg>"],{type:"image/png"})),/PNG/);
});

function launcher(){
  const kit=buildWarehouse(null,"nailong",null,{level:7,s:EchoWardrobe.get(7),create:k=>k});
  return EchoPort.build({...kit,level:{id:7}},[],{preview:true});
}
const pose=()=>({player:new T.Vector3(),tilt:0,first:true,nailong:true,zoom:0,hit:0,
   stride:0,recharge:0,motion:1,trick:0,kick:0,heat:0});

test("the whale stays below the reticle with its tail in frame at both zoom limits",()=>{
  const gun=launcher(),body=gun.root.getObjectByName("beluga-03"),p=new T.Vector3();
  for(const aspect of [16/9,4/3,1,390/844,360/900])for(const zoom of [0,1])for(const kick of [0,1]){
    const camera=new T.PerspectiveCamera((aspect<1?82:70)-zoom*17,aspect,.055,105);
    camera.position.set(2,3,-4);camera.rotation.set(.2,-.5,0);camera.updateMatrixWorld();
    const m={...pose(),zoom,kick};
    gun.draw(m,.33,camera);
    let top=-Infinity,right=-Infinity;
    body.traverseVisible(o=>{
      const v=o.geometry?.attributes.position;
      if(!v)return;
      for(let i=0;i<v.count;i++){
        p.fromBufferAttribute(v,i).applyMatrix4(o.matrixWorld).project(camera);
        top=Math.max(top,p.y);right=Math.max(right,p.x);
      }
    });
    assert.ok(top<-.045&&right<.97,`${aspect} / ${zoom}: ${top} ${right}`);
    assert.deepEqual(m.tip,body.getObjectByName("bubble-nozzle").getWorldPosition(p));
    assert.equal(m.grips.length,2);
  }
});

test("three readouts stay in sync through fire, accelerated recharge and switching view",()=>{
  const gun=launcher(),cam=new T.PerspectiveCamera(),m=pose();
  const lights=[];
  gun.root.traverse(o=>{if(o.userData.index!=null)lights.push(o)});
  assert.equal(lights.length,9);
  const tail=gun.root.getObjectByName("whale-tail");
  gun.draw(m,0,cam);
  const angle=tail.rotation.x;
  for(let i=0;i<=3;i++){
    m.heat=i/3;m.kick=+(i>0);
    gun.draw(m,0,cam);
    assert.equal(lights.filter(o=>o.material.isMeshBasicMaterial).length,3*(3-i));
  }
  assert.ok(tail.rotation.x>angle);
  m.player.angle=0;m.first=false;m.rechargeTime=1.12;m.recharge=.56;
  gun.draw(m,0,cam);
  assert.equal(lights.filter(o=>o.material.isMeshBasicMaterial).length,6);
  m.recharge=0;m.heat=0;m.kick=0;
  gun.draw(m,0,cam);
  assert.equal(tail.rotation.x,angle);
  assert.ok(m.tip.z>1&&m.tip.y>1);
});

test("an IndexedDB transaction migrates old opted-in thumbnails and deletion replaces that record",async()=>{
  store.clear();let snapshot;
  const fits=initial();Object.assign(fits[1],{id:"mint",front:"custom",remember:true,custom:badge});
  EchoWardrobe.save(fits);
  assert.ok(store.get(fitKey).includes(badge));
  globalThis.indexedDB={open(){
    const req={result:{transaction(){
      const tx={objectStore:()=>({
        put:value=>{snapshot=structuredClone(value);return {}},
        get:()=>({result:structuredClone(snapshot)})
      })};
      queueMicrotask(()=>tx.oncomplete());return tx;
    }}};
    queueMicrotask(()=>req.onsuccess());return req;
  }};
  try{
    reload();await EchoWardrobe.ready;
    assert.deepEqual(snapshot.images,[badge]);
    assert.ok(!store.get(fitKey).includes(badge));
    reload();await EchoWardrobe.ready;
    assert.equal(EchoWardrobe.get(1).custom,badge);
    fits[1].remember=false;
    await EchoWardrobe.save(fits);
    assert.deepEqual(snapshot.images,[]);
    reload();await EchoWardrobe.ready;
    assert.equal(EchoWardrobe.get(1).custom,"");
  }finally{delete globalThis.indexedDB;store.clear();reload()}
});
