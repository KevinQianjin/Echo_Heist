/* Shared surface library. The two local atlases also travel in the offline build.
   Height and roughness are generated once per tile, never per frame. */
(()=>{
  "use strict";
  const T=THREE,{surface}=DepotArt;
  const library={build};
  if(typeof Image!=="undefined"){
    library.ready=Promise.all([["stone","assets/masonry.webp"],["leaf","assets/botany.webp"],["twig","assets/branches.webp"]].map(async ([key,url])=>{
      const img=new Image();
      img.src=url;
      try{await img.decode();library[key]=img}catch{} // procedural materials remain usable
    }));
  }
  function texture(c,color=false){
    const t=new T.CanvasTexture(c.canvas);
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=8;t.userData.prefilter=true;return t;
  }
  function build(k,index=k.level.id-8){
    const cache=new Map(),tiles=new Map();
    const {box,obj,group,beam,fixed,lighting}=k;
    function stone(name,variation=0){
      if(!library.stone)return null;
      const key=name+variation;
      if(cache.has(key))return cache.get(key);
      const floor=name==="campus-paving";
      const slot=floor?[3,4,4,3,5][index]:({brick:0,sandstone:1,porcelain:2})[name];
      if(slot===undefined)return null;
      if(!tiles.has(slot)){
        const edge=512,c=surface(edge,edge),height=surface(edge,edge),rough=surface(edge,edge);
        const n=slot===0?4:floor?1:2;
        const cell=edge/n;
        for(let a=0;a<n;a++)for(let b=0;b<n;b++){
          c.save();c.translate((a+a%2)*cell,(b+b%2)*cell);c.scale(a%2?-1:1,b%2?-1:1);
          c.drawImage(library.stone,(slot%3)*512+2,Math.floor(slot/3)*512+2,508,508,0,0,cell,cell);
          c.restore();
        }
        const image=c.getImageData(0,0,edge,edge),v=image.data;
        const bump=height.createImageData(edge,edge),grain=rough.createImageData(edge,edge);
        for(let j=0;j<v.length;j+=4){
          const r=v[j],g=v[j+1],b=v[j+2],gray=(r+2*g+b)*.25;
          // Pale mortar is recessed, just like the dark joints between the pavers.
          const body=slot===0?Math.min(1,Math.max(0,(r-g-37)/39)):
            Math.min(1,Math.max(0,(gray-[0,75,102,48,72,30][slot])/65));
          const relief=34+body*139+gray*.24;
          bump.data[j]=bump.data[j+1]=bump.data[j+2]=relief;bump.data[j+3]=255;
          const grit=236-body*(floor?84:24)+16*Math.sin(gray*.044);
          grain.data[j]=grain.data[j+1]=grain.data[j+2]=grit;grain.data[j+3]=255;
        }
        height.putImageData(bump,0,0);rough.putImageData(grain,0,0);
        tiles.set(slot,{map:texture(c,true),bumpMap:texture(height),roughnessMap:texture(rough)});
      }
      const m=new T.MeshStandardMaterial({...tiles.get(slot),roughness:floor?.84:.95,
        bumpScale:slot===0?.019:floor?.012:.007,metalness:floor?.065:0});
      m.name=name;
      const hue=floor?[0xfff6e6,0xcee2d9,0xf3ffff,0xe7cbce,0xd6e2fc][index]:0xffffff;
      m.color.setHex(hue).multiplyScalar([1,.84,1.06,.93][variation]);
      if(variation&1){
        m.map=m.map.clone();m.map.repeat.x=-1;m.map.offset.x=1;
        m.bumpMap=m.bumpMap.clone();m.bumpMap.repeat.x=-1;m.bumpMap.offset.x=1;
        m.roughnessMap=m.roughnessMap.clone();m.roughnessMap.repeat.x=-1;m.roughnessMap.offset.x=1;
      }
      cache.set(key,m);return m;
    }
    const canvasCells=[[2,0,620,623],[626,93,626,389],[3,746,617,389],[628,552,624,700]];
    const quad=new T.PlaneGeometry(1,1);
    // Crossed, non-billboard branch clusters surround a volume. The trunk,
    // branches and inner leaves stay solid from steep and overhead views.
    function frond(parent,slot,x,y,z,w,h,angle,tilt=0){
      if(!library.leaf)return;
      const id="botany"+slot;
      if(!cache.has(id)){
        const [u,v,sw,sh]=canvasCells[slot];
        const c=surface(512,Math.round(512*sh/sw));
        c.drawImage(library.leaf,u,v,sw,sh,0,0,c.canvas.width,c.canvas.height);
        const m=new T.MeshStandardMaterial({map:texture(c,true),side:T.DoubleSide,
          color:[0xa6c5b4,0xaecab4,0xd0dacb,0xf8e1bd][slot],roughness:.95,
          alphaTest:.42,alphaToCoverage:true});
        m.name="botanical-cutout";cache.set(id,m);
      }
      const o=obj(quad,cache.get(id),x,y,z,parent);
      o.scale.set(w,h,1);o.rotation.set(tilt,angle,0,"YXZ");
      o.castShadow=false;o.userData.foliage=true;
      return o;
    }
    // The CPU and GPU paths use the same rooted, forked trees. Each tree is
    // two meshes irrespective of the number of branch tips. Nothing faces the camera.
    function wood(){
      if(cache.has("bark"))return cache.get("bark");
      const c=surface(128,256),r=DepotArt.seeded(131);
      c.fillStyle="#644838";c.fillRect(0,0,128,256);
      for(let i=0;i<1150;i++){
        c.fillStyle=i%3?"#271f1d4c":"#f9deb641";
        c.fillRect(128*r(),r()*280-32,r()*2+.4,8+39*r());
      }
      const m=new T.MeshStandardMaterial({map:texture(c,true),roughness:.96});
      m.name="furrowed-bark";cache.set("bark",m);return m;
    }
    const wind={value:0};
    function lobes(){
      if(cache.has("lobes"))return cache.get("lobes");
      const c=surface(1152,768);
      if(library.twig){
        c.drawImage(library.twig,0,0,1152,768);
        // Suppress the pale neutral matte around the photographed sprays.
        const img=c.getImageData(0,0,1152,768),v=img.data;
        for(let k=0;k<v.length;k+=4){
          const neutral=Math.min(v[k],v[k+1],v[k+2]);
          if(neutral>172)v[k+3]=Math.min(v[k+3],(209-neutral)*7);
        }
        c.putImageData(img,0,0);
      }
      else{
        // Small angular leaves also work offline if image decoding was denied.
        const r=DepotArt.seeded(1071);
        for(let a=0;a<6;a++){
          const x=(a%3)*384+192,y=Math.floor(a/3)*384+192;
          for(let j=0;j<23;j++){
            const t=j*2.4,dist=55+83*r(),dx=dist*Math.cos(t),dy=dist*Math.sin(t);
            c.strokeStyle="#604026";c.lineWidth=4;
            c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
            for(let n=0;n<26;n++){
              const px=x+dx+35*(r()-.5),py=y+dy+34*(r()-.5),v=t+4*r();
              c.fillStyle=(a===3?["#bc562c","#8c3521","#e59a41"]:["#2e653d","#538a39","#859836"])[n%3];
              c.beginPath();c.moveTo(px-13*Math.cos(v),py-13*Math.sin(v));
              c.lineTo(px+9*Math.sin(v),py-9*Math.cos(v));
              c.lineTo(px+21*Math.cos(v),py+21*Math.sin(v));
              c.lineTo(px-9*Math.sin(v),py+9*Math.cos(v));c.fill();
            }
          }
        }
      }
      const m=new T.MeshStandardMaterial({map:texture(c,true),alphaTest:.35,side:T.DoubleSide,roughness:.92});
      m.name="leaf-sprays";m.alphaToCoverage=true;
      m.emissiveMap=m.map;m.emissive.setHex(0x777f63);m.emissiveIntensity=.36;
      if(!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches){
        m.onBeforeCompile=shader=>{
          shader.uniforms.echoTime=wind;
          shader.vertexShader="uniform float echoTime;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
            #include <begin_vertex>
            vec3 site=(modelMatrix*vec4(position,1.)).xyz;
            float breeze=sin(echoTime*1.73+site.x*1.6+site.z*.91);
            transformed.x+=.016*breeze+.007*sin(site.y*5.+echoTime*3.);
            transformed.y+=.008*breeze;
          `);
        };
      }
      cache.set("lobes",m);return m;
    }
    function tree(parent,x,y,z,h){
      const g=group(x,y,z,parent),V=T.Vector3;
      const rand=DepotArt.seeded((47183*x+8721*z+1019*h+729*index)|0);
      const pine=index===1,coast=index===2,autumn=index===3;
      const lean=coast?.149:pine?.058:.028;
      const leaves=[],leafUV=[],branches=[],woodUV=[];
      const slots=[[0,1,0,5],[2,2,0,2],[5,1,5,0],[3,3,1,3],[4,0,4,5]][index];
      g.name="campus-tree";
      g.rotation.y=coast?.26*Math.cos(z):rand()*6.283;
      g.scale.setScalar(h);
      function tri(arr,uv,a,b,c,x0,y0,x1,y1,x2,y2){
        arr.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
        uv.push(x0,y0,x1,y1,x2,y2);
      }
      function branch(a,b,r0,r1,n=5){
        const axis=b.clone().sub(a).normalize();
        // Overlap tapered segments underneath the bark at each fork.
        a=a.clone().addScaledVector(axis,-r0*.36);
        b=b.clone().addScaledVector(axis,r1*.39);
        const U=new V(1,0,.1).cross(axis).normalize(),V1=axis.clone().cross(U);
        let base,tip;
        for(let j=0;j<=n;j++){
          const t=j*2*Math.PI/n;
          const normal=U.clone().multiplyScalar(Math.cos(t)).addScaledVector(V1,Math.sin(t));
          const p=a.clone().addScaledVector(normal,r0),q=b.clone().addScaledVector(normal,r1);
          if(j){
            tri(branches,woodUV,base,p,tip,(j-1)/n,0,j/n,0,(j-1)/n,1);
            tri(branches,woodUV,p,q,tip,j/n,0,j/n,1,(j-1)/n,1);
          }
          base=p;tip=q;
        }
      }
      function spray(center,slot,dir,angle,w,d){
        // Fold each spray along a raised midrib so it has volume in profile.
        const a=new V(Math.cos(dir),0,Math.sin(dir));
        const b=new V(-Math.sin(dir)*Math.sin(angle),Math.cos(angle),Math.cos(dir)*Math.sin(angle));
        const u=(slot%3)/3,v=1-Math.floor(slot/3)/2;
        let l,r;
        for(let j=0;j<3;j++){
          const c=center.clone().addScaledVector(a,(j-1)*w*.5);
          c.y+=j===1?d*.136:0;
          const lo=c.clone().addScaledVector(b,-d*.45),hi=c.clone().addScaledVector(b,d*.55);
          if(j){
            const u0=u+.009+(j-1)*.1575,u1=u+.009+j*.1575;
            tri(leaves,leafUV,l,lo,r,u0,v-.49,u1,v-.49,u0,v-.01);
            tri(leaves,leafUV,lo,hi,r,u1,v-.49,u1,v-.01,u0,v-.01);
          }
          l=lo;r=hi;
        }
      }
      const foot=new V(0,0,0),lower=new V(lean*.17,.24,.021),fork=new V(lean*.54,.48,-.014);
      const top=new V(lean,.788,.039);
      branch(foot,lower,.062,.038,8);branch(lower,fork,.041,.029,7);branch(fork,top,.031,.012,6);
      for(let j=0;j<5;j++){
        const a=j*1.256+.29*rand(),spread=.104+.048*rand();
        const knot=new V(.06*Math.sin(a),.051+rand()*.025,.06*Math.cos(a));
        branch(new V(spread*Math.sin(a),-.007,spread*Math.cos(a)),knot,.011,.019);
        branch(knot,foot.clone().lerp(lower,.62+rand()*.26),.02,.017);
      }
      const count=pine?9:8;
      for(let j=0;j<count;j++){
        const dir=j*2.4+rand()*.63,progress=j/(count-1);
        const width=(pine?.38:.345)*(.77+rand()*.42)*(1-.67*progress**2);
        const start=j<2?lower.clone().lerp(fork,.52):fork.clone().lerp(top,progress*.93);
        const joint=new V(lean*.72+Math.cos(dir)*width*.56,.495+progress*.34+rand()*.07,Math.sin(dir)*width*.56);
        branch(start,joint,.022-.01*progress,.011);
        for(const side of [-1,1]){
          const az=dir+.47*side,m=width*(.92+rand()*.24);
          const tip=new V(lean+Math.cos(az)*m,joint.y+(pine?.037:.093)+rand()*.097,Math.sin(az)*m);
          branch(joint,tip,.012,.004,4);
          const size=(.38+rand()*.18)*(1-.19*progress),slot=slots[(j+(side>0?1:0))%4];
          const tilt=pine?1.01:.43;
          spray(tip,slot,az+.24,tilt+rand()*.45,size,size*(pine?.64:.91));
          spray(tip,slot,az+1.64,-.31-rand()*.69,size*.83,size*(pine?.56:.79));
          if(j%2===0)spray(tip,slot,az-.45,1.53,size*.89,size*.83);
          if(index===0&&j%3===0&&side===1){
            const end=tip.clone();end.y-=.26+rand()*.23;
            branch(tip,end,.005,.0015,3);
          }
        }
      }
      for(const [pos,uv,m] of [[branches,woodUV,wood()],[leaves,leafUV,lobes()]]){
        const geo=new T.BufferGeometry();
        geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
        geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
        const mesh=obj(geo,m,0,0,0,g);
        mesh.name=m.name;mesh.userData.foliage=true;
        mesh.receiveShadow=pos===branches;
      }
      return g;
    }
    function grove(){
      if(!library.leaf)return;
      const grove=group(0,0,0,fixed);
      grove.name="campus-woodland";
      const side=index===2?[1]:[-1,1];
      for(const d of side)for(let j=0;j<9;j++){
        const x=4.48*j-17.46+1.63*Math.sin(j),z=d*(13.86+Math.cos(j*4)*1.67);
        const h=(index===0?9.4:index===1?6.1:5.2)+1.72*Math.cos(x+d*3);
        const slot=index===3&&j%3!==0?3:0;
        const turn=d>0?Math.PI:0;
        frond(grove,slot,x,h*.5-.59,z,h*1.04,h,turn+Math.cos(j*7)*.42);
        frond(grove,slot,x+.7,h*.43-.59,z+.55,h*.8,h*.86,turn+1.23);
      }
    }
    const falloff=surface(96,96),grad=falloff.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,"#ffffff");grad.addColorStop(.56,"#ffffff96");grad.addColorStop(1,"#ffffff00");
    falloff.fillStyle=grad;falloff.fillRect(0,0,96,96);
    const contact=new T.MeshBasicMaterial({color:0x0a101b,map:texture(falloff,true),opacity:.52,transparent:true,depthWrite:false});
    function shade(x,y,z,w,d){
      const o=obj(quad,contact,x,y,z,fixed);
      o.scale.set(w,d,1);o.rotation.x=-Math.PI/2;o.castShadow=o.receiveShadow=false;
      o.name="contact-shadow";return o;
    }
    // Anodized steel and brushed brass hardware catch the actual sky probe.
    const brass=new T.MeshStandardMaterial({color:0xbd9257,metalness:.66,roughness:.34});
    const iron=new T.MeshStandardMaterial({color:0x354252,metalness:.56,roughness:.48});
    const led=k.mat(lighting.lamps>.4?0xffd792:0xd9e9e0,true);
    const amber=new T.MeshBasicMaterial({map:contact.map,color:0xffbf70,transparent:true,
      opacity:.36*lighting.lamps,blending:T.AdditiveBlending,depthWrite:false});
    function hardware(){
      if(lighting.lamps)for(const sign of [-1,1]){
        if(index===2&&sign<0)continue;
        for(let j=0;j<4;j++){
          const x=-9.18+5.58*j,z=sign*6.64;
          const pool=obj(quad,amber,x,-.061,z,fixed);
          pool.scale.set(4.12,2.35,1);pool.rotation.x=-Math.PI/2;pool.castShadow=false;
        }
      }
      for(const [a,b,c,d] of k.level.platforms){
        for(const z of [c+.26,d-.26]){
          box((a+b)/2,.014,z,b-a-.41,.008,.118,iron);
          const n=Math.floor((b-a-.52)/.128);
          for(let j=0;j<n;j++){
            const grate=box(a+.27+(j+.5)*.128,.021,z,.025,.008,.117,brass);
            grate.rotation.y=.14;
          }
        }
        for(const s of [-1,1]){
          const x=s<0?a+.189:b-.189;
          for(const z of [c+.718,d-.718]){
            box(x,.021,z,.216,.019,.61,iron);
            for(const sign of [-1,1])k.cyl(x,.039,z+sign*.233,.031,.033,.015,brass,6);
            for(const dz of [-.081,0,.081])box(x,.034,z+dz,.128,.018,.021,led);
          }
        }
      }
      for(const [a,b,c,d] of k.level.bridges){
        const inset=k.level.insetRails&&(index===1||a>0)?.78:.34;
        for(const edge of [c+.05,d-.05]){
          const span=b-a-2*inset;
          for(const x of [a+inset,b-inset]){
            box(x,.518,edge,.118,.049,.12,brass);
            for(const y of [.165,.39])box(x,y,edge,.103,.032,.103,brass);
            shade(x,.015,edge,.27,.27);
          }
          if(span>.3){
            beam(a+inset,.511,edge,b-inset,.511,edge,.045,brass,fixed,true);
            for(const y of [.17,.327])box((a+b)/2,y,edge,span,.016,.014,iron);
          }
        }
      }
      for(const {x,z} of Object.values(k.level.points))shade(x,.015,z,2.55,2.54);
    }
    return {stone,grove,frond,tree,hardware,shade,wind};
  }
  globalThis.EchoCampusDetail=library;
})();
