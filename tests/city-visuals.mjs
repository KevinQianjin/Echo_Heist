import test from "node:test";
import assert from "node:assert/strict";
import THREE from "../dist/vendor/three.min.js";
globalThis.THREE=THREE;
globalThis.matchMedia=()=>({matches:false});
// These tests exercise the real Three.js scene graph without rasterising
// decorative signage. tools/render_city.mjs separately checks rendered pixels.
globalThis.document={createElement(){
  const gradient=()=>({addColorStop(){}});
  return {getContext(){return new Proxy({
    canvas:this,createLinearGradient:gradient,createRadialGradient:gradient,
    measureText(){return {width:16};}
  },{get:(t,key)=>key in t?t[key]:()=>{}});}};
}};
for(const name of ["simulation","harbor","vista","streetscape","hong-kong","warehouse"])
  await import("../dist/"+name+".js");

test("only the ferry pier has an open water plane and it stays below the route",()=>{
  for(let id=1;id<=7;id++){
    const kit=buildWarehouse({id},"courier",null,{create:kit=>kit});
    assert.equal(kit.lighting.district,id);
    const update=HongKong.build(kit,[]),camera=new THREE.PerspectiveCamera();
    update(0,camera);
    kit.live.updateMatrixWorld(true);
    const district=kit.live.getObjectByName("district-set");
    const water=district.getObjectByName("victoria-harbour-surface");
    const street=district.getObjectByName("district-ground");
    assert.equal(!!water,id===7);
    assert.equal(!!street,id!==7);
    const surface=water||street,bounds=new THREE.Box3().setFromObject(surface);
    assert.ok(bounds.max.y<0);
    assert.ok(bounds.max.y-bounds.min.y<1e-5);
    const transform=surface.matrixWorld.clone(),uv=surface.material.map;
    const version=uv.version;
    camera.position.set(5,8,10);camera.lookAt(3,1,2);
    update(31,camera);kit.live.updateMatrixWorld(true);uv.updateMatrix();
    assert.ok(surface.matrixWorld.equals(transform));
    assert.ok(uv.matrix.equals(new THREE.Matrix3()));
    assert.equal(uv.version,version);
    update(32,new THREE.OrthographicCamera());
    assert.equal(district.parent.visible,false);
    update(33,camera);
    assert.equal(district.parent.visible,true);
  }
});

test("city skies wait for their own relief atlas, with no outdoor textures needed underground",()=>{
  assert.equal(EchoVista.available(4),true);
  assert.equal(EchoVista.available(1),false);
  EchoVista.clouds={width:6144};
  EchoVista.relief={width:6144};
  assert.equal(EchoVista.available(10),true);
  assert.equal(EchoVista.available(6),false);
  EchoVista.districts={width:6144};
  for(const id of [1,2,3,5,6,7])assert.equal(EchoVista.available(id),true);
});

test("city horizon follows yaw and projection without following camera height or elapsed time",t=>{
  const spy=t.mock.method(EchoVista,"project",()=>{});
  const camera=new THREE.PerspectiveCamera(61,16/9,.1,120);
  camera.setViewOffset(1280,720,36,0,1280,720);
  const weather=Object.assign(Object.create(HarborWeather.prototype),{
    id:1,loaded:true,w:1280,h:720,panorama:{width:6144}
  });
  const frame=seconds=>{
    camera.updateMatrixWorld(true);weather.horizon({camera},seconds);
  };
  frame(0);
  camera.position.y+=3.35;frame(15);
  assert.equal(spy.mock.callCount(),1);
  camera.rotation.y=-.5;frame(24);
  assert.equal(spy.mock.callCount(),2);
  const [,yaw,,cx]=spy.mock.calls[1].arguments;
  assert.ok(Math.abs(yaw-.5)<1e-6);
  assert.ok(Math.abs(cx-604)<1e-6);
  camera.rotation.y=0;frame(49);
  assert.deepEqual(spy.mock.calls[2].arguments.slice(1),spy.mock.calls[0].arguments.slice(1));
});

test("the GPU sky follows the eye, keeps its bearing and yields to the route map",()=>{
  const camera=new THREE.PerspectiveCamera(60,16/9,.1,100);
  const scene=new THREE.Scene(),gpu={capabilities:{isWebGL2:true,maxTextureSize:8192}};
  // Geometry only. No GPU upload is needed to inspect the camera transforms.
  const panorama={width:6144,height:2208,pixels:new Uint8Array(4)};
  const weather=Object.assign(Object.create(HarborWeather.prototype),{
    id:7,loaded:true,panorama,w:1280,h:720,back:document.createElement().getContext()
  });
  weather.horizon({camera,scene,gpu});
  const dome=weather.dome,rotation=dome.quaternion.clone();
  camera.position.set(-13,5,2);camera.rotation.y=2.74;
  weather.horizon({camera,scene,gpu});
  assert.equal(weather.dome,dome);
  assert.ok(dome.position.equals(camera.position)&&dome.quaternion.equals(rotation));
  weather.horizon({camera:new THREE.OrthographicCamera(),scene,gpu});
  assert.equal(dome.visible,false);
  weather.horizon({camera,scene,gpu});
  assert.equal(dome.visible,true);
  weather.dispose();
  assert.equal(scene.children.length,0);
});
