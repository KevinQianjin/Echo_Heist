// Extract the actual game topology and rest-space garments, including UVs.
// NODE_PATH=<@napi-rs/canvas install>/node_modules node tools/rig_source.mjs /tmp/rig
import fs from "node:fs";
import {resolve} from "node:path";
import {createRequire} from "node:module";
import T from "../dist/vendor/three.min.js";
const {createCanvas,loadImage}=createRequire(import.meta.url)("@napi-rs/canvas");
globalThis.THREE=T;
globalThis.document={createElement:()=>createCanvas(1,1)};
globalThis.matchMedia=()=>({matches:true});
for(const n of ["simulation","harbor","hong-kong","stations","depot-materials","nailong-mesh","wardrobe","threads","cast","warehouse"])
  await import("../dist/"+n+".js");
const atlas=await loadImage("dist/assets/patches.webp"),resolveImage=EchoWardrobe.source;
EchoWardrobe.source=(s,m)=>typeof m==="number"?atlas:resolveImage(s,m);
const dest=resolve(process.argv[2]);
fs.mkdirSync(dest,{recursive:true});
const rig={arms:NailongMesh[0].arms,parts:[]};
for(const id of ["nailong","mint","courier"]){
  const s={...EchoWardrobe.initial(1),id};
  const actor=buildWarehouse(null,id,null,{level:1,s,create:kit=>EchoCast.make(kit,0)});
  // Bind sleeves at the exact elbow of the supplied asset, not an idle keyframe.
  actor.pose({x:0,y:0,z:0,bind:true},0,0,false,null);
  actor.body.updateMatrixWorld(true);
  let count=0;
  actor.body.traverse(o=>{
    if(!o.isMesh)return;
    const k=count++,skin=o.name==="nailong-skin"||k<3,i=skin?(k<3?k:3):k;
    if(skin&&id!=="nailong")return;
    const g=o.geometry,points=[],v=new T.Vector3();
    for(let k=0;k<g.attributes.position.count;k++){
      if(skin)v.fromArray(NailongMesh[[1,2,3,0][i]].points,k*3).multiplyScalar(1e-4);
      else v.fromBufferAttribute(g.attributes.position,k).applyMatrix4(o.matrixWorld);
      points.push(v.toArray());
    }
    const name=skin?["Mouth","Iris","Pupil","Body"][i]:o.name||id+"-"+i;
    let binding=skin?i===3?"Skin":"Head":"Spine";
    for(let a=o;a;a=a.parent){
      if(a.name==="headwear")binding="Head";
      if(a.userData.bone)binding=a.userData.bone;
    }
    let map=null;
    if(o.material.map){
      map=(skin?"skin":id)+".png";
      fs.writeFileSync(resolve(dest,map),o.material.map.image.toBuffer("image/png"));
    }
    const indices=g.index?Array.from(g.index.array):points.map((_,j)=>j);
    rig.parts.push({name,binding,points,indices,uv:map?Array.from(g.attributes.uv.array):null,
      map,color:o.material.color.toArray(),outfit:skin?"Dragon":id});
  });
}
fs.writeFileSync(resolve(dest,"geometry.json"),JSON.stringify(rig));
