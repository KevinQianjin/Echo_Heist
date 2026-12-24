// End-to-end CPU frame benchmark. Run from the project root with @napi-rs/canvas
// available as for render_campus.mjs. This measures a renderer, not a physical phone.
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
const {createCanvas,loadImage}=createRequire(import.meta.url)("@napi-rs/canvas");
const dir=resolve(process.argv[2]||"dist");
const file=name=>pathToFileURL(resolve(dir,name+".js"));
const T=globalThis.THREE=(await import(file("vendor/three.min"))).default;
globalThis.document={createElement:()=>createCanvas(1,1)};
globalThis.matchMedia=()=>({matches:false});
globalThis.devicePixelRatio=1;
for(const s of "simulation operations expert guard-policy yard transfer campus harbor hong-kong hillside vista stations depot-materials operative nailong-mesh nailong-rig wardrobe threads cast yard-art transfer-scene campus-detail campus-facades campus-scene facilities warehouse software port-match beluga port-art relay-art mouse input follow".split(' '))
  if(fs.existsSync(file(s)))await import(file(s));
EchoHills.art=await loadImage(dir+"/assets/ridges.webp");
if(globalThis.EchoVista)for(const key of ["clouds","relief"])EchoVista[key]=await loadImage(dir+"/assets/"+key+".webp");
if(globalThis.EchoCampusDetail){
  EchoCampusDetail.stone=await loadImage(dir+"/assets/masonry.webp");
  EchoCampusDetail.leaf=await loadImage(dir+"/assets/botany.webp");
  EchoCampusDetail.twig=await loadImage(dir+"/assets/branches.webp");
}
const n=Number(process.argv[3]||45);
for(const id of [8,9,10,11,12]){
  const g=EchoCampaign.createMission(id);g.start();
  const model=buildWarehouse(g.level,'mint',12);
  const canvas=createCanvas(1,1),renderer=new SoftwareView(canvas,model.fixed,model.live);
  for(const [w,h] of [[1440,900],[844,390]]){
    const cam=new T.PerspectiveCamera(57,w/h,.1,110);
    const sky=new HarborWeather(createCanvas(w,h),createCanvas(w,h),id,model.fixed.userData.lighting);
    sky.resize(w,h,true);
    renderer.resize(w,h,true);
    const frames=[];
    for(let j=-20;j<n;j++){
      const t=(j+20)/30;
      const start=performance.now();
      cam.position.set(g.player.x-3.71,2.83,g.player.z+1.23*Math.sin(t));cam.lookAt(8,1.91,-1.5);cam.updateMatrixWorld(true);
      model.animate(g,t,cam,false,null,null,false);
      sky.draw({camera:cam,arena:true,model,game:g},t);
      renderer.draw(cam);
      const ms=performance.now()-start;
      if(j>=0)frames.push(ms);
    }
    frames.sort((a,b)=>a-b);
    const mean=frames.reduce((a,b)=>a+b)/frames.length;
    console.log([id,w+"x"+h,renderer.w+"x"+renderer.h,mean.toFixed(2),frames[Math.floor(n*.95)].toFixed(2),(1000/mean).toFixed(1)].join("\t"));
  }
}
