// Optional artwork build. Install @napi-rs/canvas 1.2.1 locally for this
// command only. The web game and offline bundle use the checked-in files.
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
const {createCanvas,loadImage}=createRequire(import.meta.url)("@napi-rs/canvas");
import fs from "node:fs";
import T from '../dist/vendor/three.min.js'
globalThis.THREE=T;
globalThis.document={createElement:()=>createCanvas(1,1)};
globalThis.matchMedia=()=>({matches:true});
globalThis.devicePixelRatio=1;
const here=new URL('../dist/',import.meta.url);
for(const name of "simulation operations expert guard-policy yard transfer campus harbor hong-kong hillside vista stations depot-materials operative nailong-mesh nailong-rig wardrobe threads cast yard-art transfer-scene campus-detail campus-facades campus-scene facilities warehouse software port-match beluga port-art relay-art mouse input follow".split(' '))await import(new URL(name+'.js',here));
EchoHills.art=await loadImage(fileURLToPath(new URL("assets/ridges.webp",here)));
for(const key of ["clouds","relief"])EchoVista[key]=await loadImage(fileURLToPath(new URL("assets/"+key+".webp",here)));
EchoCampusDetail.stone=await loadImage(fileURLToPath(new URL("assets/masonry.webp",here)));
EchoCampusDetail.leaf=await loadImage(fileURLToPath(new URL("assets/botany.webp",here)));
EchoCampusDetail.twig=await loadImage(fileURLToPath(new URL("assets/branches.webp",here)));
const out=resolve(process.argv[2] || fileURLToPath(new URL('assets/',here)))+'/';
fs.mkdirSync(out,{recursive:true});
const save=(name,c,quality=89)=>fs.writeFileSync(out+name+'.webp',c.toBuffer("image/webp",quality));
const shots=[[-5,4.4,-6,15,5,-1.8,47],[6.02,3.28,-.21,20.5,1.29,-1.56,46],[-1.22,5.28,6.66,16,4.21,-1.42,46],[-6,4,3,18,7.38,-1,46],[-6,5,-6,17,5.4,-1.8,44]];
for(const [i,shot] of shots.entries()){
 const id=i+8;
 for(const hour of [6,12,18,21]){
   const g=EchoCampaign.createMission(id);g.start();
   const model=buildWarehouse(g.level,'courier',hour);
   const w=1360,h=792,sky=createCanvas(w,h),c=createCanvas(w,h),rain=createCanvas(w,h);
   const weather=new HarborWeather(sky,rain,id,model.fixed.userData.lighting);
   weather.resize(w,h);
   const scene=new SoftwareView(c,model.fixed,model.live);
   scene.resize(w,h);
   const [x,y,z,u,v,q,f]=shot;
   const camera=new T.PerspectiveCamera(f,w/h,.1,110);
   camera.position.set(x,y,z);camera.lookAt(u,v,q);camera.updateMatrixWorld(true);
   weather.draw({camera,arena:true,model,game:g},1.44);
   model.animate(g,1.44,camera,false,null,null,false);
   model.fixed.updateMatrixWorld(true);model.live.updateMatrixWorld(true);
   scene.draw(camera);
   sky.getContext("2d").drawImage(c,0,0);
   sky.getContext("2d").drawImage(rain,0,0);
   const resized=createCanvas(w/2,h/2);
   const ctx=resized.getContext("2d");ctx.imageSmoothingQuality="high";ctx.drawImage(sky,0,0,w/2,h/2);
   save(DepotArt.campusLighting(id).time===hour?'station-'+id:'campus-'+id+'-'+hour,resized);
   if(hour===12){
     const group=new T.Group(),root=model.fixed.getObjectByName('campus-landmark');
     root.removeFromParent();group.add(root);
     root.position.set(0,0,0);
     // Retain the characteristic shape without the distant hillside, columns
     // of trees or the buildings behind the HKUST sundial.
     for(const child of root.children){
       if(id===9&&child.position.z< -10||id===10&&(Math.abs(child.position.x)>4||Math.abs(child.position.z)>7))child.visible=false;
       if(id===10&&child.isGroup&&Math.abs(child.rotation.y+.24)>.001)child.visible=false;
       if(child.isGroup&&Math.abs(child.position.z)>9.76&&child.position.y<0)child.visible=false;
     }
     const ortho=new T.OrthographicCamera(-30,30,20,-20,.1,130);
     ortho.position.set(-44,19,21);ortho.lookAt(0,0,0);ortho.updateMatrixWorld();
     group.updateMatrixWorld(true);
     const bounds=new T.Box3(),P=new T.Vector3();
     group.traverseVisible(o=>{
       const pos=o.geometry?.attributes.position;
       if(pos)for(let j=0;j<pos.count;j++)bounds.expandByPoint(P.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld).applyMatrix4(ortho.matrixWorldInverse));
     });
     const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
     const ww=Math.max(size.x,size.y*1.59)*1.025,hh=ww/1.59;
     ortho.left=center.x-ww*.5;ortho.right=center.x+ww*.5;
     ortho.bottom=bounds.min.y-hh*.015;ortho.top=ortho.bottom+hh;ortho.updateProjectionMatrix();
     const b=createCanvas(1,1),mini=new SoftwareView(b,group,new T.Group());
     mini.resize(768,484);mini.draw(ortho);
     const thumb=createCanvas(384,242);
     thumb.getContext('2d').drawImage(b,0,0,384,242);
     save('landmark-'+id,thumb,94);
   }
   console.log('rendered',id,hour);
 }
}
