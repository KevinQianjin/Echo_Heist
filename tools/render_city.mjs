// Optional artwork build. Install @napi-rs/canvas 1.2.1 locally for this
// command only. The web game and offline bundle use the checked-in files.
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const {createCanvas,loadImage}=createRequire(import.meta.url)("@napi-rs/canvas");
import fs from "node:fs";
import assert from "node:assert/strict";
import T from '../dist/vendor/three.min.js'
globalThis.THREE=T;
globalThis.document={createElement:()=>createCanvas(1,1)};
globalThis.matchMedia=()=>({matches:true});
globalThis.devicePixelRatio=1;
const here=new URL('../dist/',import.meta.url);
for(const name of "simulation operations expert guard-policy yard transfer campus expert-scenes harbor streetscape hong-kong hillside vista stations depot-materials operative nailong-mesh nailong-rig wardrobe threads cast yard-art transfer-scene campus-detail campus-facades campus-scene facilities warehouse software port-match beluga port-art relay-art mouse input follow".split(' '))await import(new URL(name+'.js',here));
for(const key of ["clouds","districts"])EchoVista[key]=await loadImage(fileURLToPath(new URL("assets/"+key+".webp",here)));
EchoCampusDetail.stone=await loadImage(fileURLToPath(new URL("assets/masonry.webp",here)));
EchoCampusDetail.leaf=await loadImage(fileURLToPath(new URL("assets/botany.webp",here)));
EchoCampusDetail.twig=await loadImage(fileURLToPath(new URL("assets/branches.webp",here)));
const out=resolve(process.argv[2] || fileURLToPath(new URL("assets/",here)));
fs.mkdirSync(out,{recursive:true});
const shots=[
  // x, y, z, yaw, downward pitch, vertical fov
  [-4,3.45,4.1,.23,.136,60],
  [-4,3.2,3.9,.615,.076,58],
  [-4,3.5,3,.23,.05,56],
  [-4,3.5,3,.23,.065,60],
  [-4,3.6,3,.23,.06,61],
  [-4,3.9,3,.63,.075,60],
  [-4,3.45,3,.114,.062,61]
];
const w=1360,h=792;
for(const [i,[x,y,z,yaw,pitch,f]] of shots.entries()){
  const id=i+1,g=EchoCampaign.createMission(id);g.start();
  const model=buildWarehouse(g.level,"courier");
  const sky=createCanvas(w,h),world=createCanvas(w,h),rain=createCanvas(w,h);
  const weather=new HarborWeather(sky,rain,id,model.fixed.userData.lighting);
  const scene=new SoftwareView(world,model.fixed,model.live);
  weather.resize(w,h);scene.resize(w,h);
  const camera=new T.PerspectiveCamera(f,w/h,.1,110);
  camera.position.set(x,y,z);camera.rotation.set(-pitch,-yaw,0,"YXZ");
  const view={camera,model,game:g,arena:true},ctx=sky.getContext("2d");
  const render=(t)=>{
    camera.updateMatrixWorld(true);
    model.animate(g,t,camera,false,null,null,false);
    model.fixed.updateMatrixWorld(true);model.live.updateMatrixWorld(true);
    weather.draw(view,t);
  };
  // Compare only the backdrop. Vehicles, machinery and foreground weather
  // on the other two canvases are allowed to move.
  render(1.7);
  const sample=()=>Buffer.from(ctx.getImageData(0,0,w,h).data.buffer);
  const start=sample();
  camera.position.y+=3.35;camera.rotation.y+=1.2;render(15);
  if(id!==4)assert.ok(!start.equals(sample()),"the skyline must follow the lens");
  camera.rotation.y=-yaw;render(29);
  assert.ok(start.equals(sample()),"the skyline moved with time or lift height in "+id);
  camera.position.y=y;render(1.7);
  scene.draw(camera);
  ctx.drawImage(world,0,0);ctx.drawImage(rain,0,0);
  const resized=createCanvas(w/2,h/2),target=resized.getContext("2d");
  target.imageSmoothingQuality="high";target.drawImage(sky,0,0,w/2,h/2);
  const file="station-"+id+".webp";
  fs.writeFileSync(resolve(out,file),resized.toBuffer("image/webp",82));
  console.log(file,g.level.title,"skyline matched");
}
