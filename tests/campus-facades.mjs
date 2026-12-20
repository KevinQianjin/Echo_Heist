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
  "operative","nailong-mesh","cast","yard-art","campus-facades","campus-scene","warehouse","port-match","port-art","relay-art"])
  await import("../dist/"+name+".js");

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
