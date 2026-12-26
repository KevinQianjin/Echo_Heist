/* Exterior architecture for the Hung Hom campus tour.
   All geometry is generated locally, in metres. No map service at play time. */
(()=>{
  "use strict";
  const T=THREE,{surface,line,seeded}=DepotArt,{sin,cos,PI,hypot}=Math;
  function material(color,map=null,glow=false){
    const opt={color,side:T.DoubleSide};
    if(map)opt.map=map;
    return glow?new T.MeshBasicMaterial(opt):new T.MeshStandardMaterial({...opt,roughness:.8});
  }
  function painted(c,glow=false){
    const map=new T.CanvasTexture(c.canvas);
    map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
    map.userData.prefilter=true;
    return material(0xffffff,map,glow);
  }
  // Batch by material within each building. Local bounds permit culling a wing
  // without throwing away its distant roof, or drawing thousands of window parts.
  function batch(parent,name){
    const bins=new Map();
    function polygon(m,v,uv,index){
      if(!bins.has(m))bins.set(m,{p:[],uv:[],idx:[]});
      const b=bins.get(m),n=b.p.length/3;
      for(const i of index)b.idx.push(n+i);
      b.p.push(...v);b.uv.push(...uv);
    }
    function quad(m,a,b,c,d,u=1,v=1,start=0){
      polygon(m,[...a,...b,...c,...d],[start,0,start,v,start+u,v,start+u,0],[0,1,2,0,2,3]);
    }
    function cap(m,p,y,tile=12){
      const v=[],uv=[],q=[];
      for(let j=0;j<p.length;j+=2){
        v.push(p[j],y,p[j+1]);uv.push(p[j]/tile,-p[j+1]/tile);q.push(new T.Vector2(p[j],p[j+1]));
      }
      polygon(m,v,uv,T.ShapeUtils.triangulateShape(q,[]).flat().reverse());
    }
    function lineWall(m,x,z,X,Z,y,h,u=1,v=1){
      quad(m,[x,y,z],[x,y+h,z],[X,y+h,Z],[X,y,Z],u,v);
    }
    function outline(m,p,y,h,uw=7,vh=4){
      edges(p,(x,z,X,Z,d)=>lineWall(m,x,z,X,Z,y,h,Math.max(1,Math.round(d/uw)),Math.max(1,Math.round(h/vh))));
    }
    function box(m,x,y,z,w,h,d,angle=0){
      const a=cos(angle)*w/2,b=sin(angle)*w/2,u=-sin(angle)*d/2,v=cos(angle)*d/2;
      const corners=[[x-a-u,z-b-v],[x+a-u,z+b-v],[x+a+u,z+b+v],[x-a+u,z-b+v]];
      for(let k=0;k<4;k++)lineWall(m,...corners[k],...corners[(k+1)%4],y,h);
      const p=corners.map(([x,z])=>[x,y+h,z]);
      quad(m,p[3],p[2],p[1],p[0]);
      const btm=corners.map(([x,z])=>[x,y,z]);
      quad(m,btm[0],btm[1],btm[2],btm[3]);
    }
    function span(m,x,z,X,Z,y,h,d){
      box(m,(x+X)/2,y,(z+Z)/2,hypot(X-x,Z-z)+.04,h,d,Math.atan2(Z-z,X-x));
    }
    function flush(shadows=true){
      for(const [m,b] of bins){
        const geo=new T.BufferGeometry();
        geo.setAttribute("position",new T.Float32BufferAttribute(b.p,3));
        geo.setAttribute("uv",new T.Float32BufferAttribute(b.uv,2));geo.setIndex(b.idx);
        geo.computeVertexNormals();geo.computeBoundingSphere();
        const mesh=new T.Mesh(geo,m);mesh.name=name;mesh.castShadow=shadows&&!m.isMeshBasicMaterial;
        mesh.receiveShadow=shadows;parent.add(mesh);
      }
      bins.clear();
    }
    return {cap,quad,box,span,outline,lineWall,flush};
  }
  function edges(p,cb){
    for(let i=0;i<p.length;i+=2){
      const j=(i+2)%p.length,x=p[i],z=p[i+1],u=p[j],v=p[j+1],d=hypot(u-x,v-z);
      if(d>.01)cb(x,z,u,v,d,i);
    }
  }
  function ccw(p){
    let a=0;edges(p,(x,z,X,Z)=>a+=x*Z-z*X);
    if(a>=0)return p;
    const rev=[];for(let i=p.length-2;i>=0;i-=2)rev.push(p[i],p[i+1]);return rev;
  }
  function palette(light){
    const night=light.time===21,rand=seeded(154),stone=EchoCampusDetail.stone;
    function tiles(w,h,base,rows,cols,mortar,brick=false){
      const c=surface(w,h),dx=w/cols,dy=h/rows;
      c.fillStyle=base;c.fillRect(0,0,w,h);
      if(stone){
        c.globalAlpha=brick?.54:.48;c.globalCompositeOperation=brick?"source-over":"soft-light";
        for(let x=0;x<w;x+=512)for(let y=0;y<h;y+=512)
          c.drawImage(stone,brick?3:4,brick?3:516,504,504,x,y,512,512);
        c.globalCompositeOperation="source-over";c.globalAlpha=1;
      }
      for(let j=0;j<rows;j++)for(let i=-1;i<cols;i++){
        const x=dx*(i+(brick&&j%2?.5:0)),y=j*dy;
        c.fillStyle=rand()<.5?"#360e05":"#ffe3a2";c.globalAlpha=rand()*(brick?.21:.11);
        c.fillRect(x,y,dx,dy);c.globalAlpha=1;
        c.lineWidth=mortar;c.strokeStyle=brick?"#3c1d16c7":"#39363182";c.strokeRect(x,y,dx,dy);
        line(c,x,y+mortar,x+dx,y+mortar,1.4,"#fff8d379");
      }
      return c;
    }
    const base=tiles(4096,2048,"#a84a32",42,32,3.8,true);
    const brick=painted(base);
    brick.name="PolyU fired brick";
    function windows(type){
      const glass=type==="curtain"||type==="ribbon",urban=type==="city";
      const w=urban?512:2048,h=urban?1024:1024;
      const c=surface(w,h),cols=urban?11:glass?10:4,rows=urban?22:2,dx=w/cols,dy=h/rows;
      c.fillStyle=glass||urban?"#334553":"#a34c33";c.fillRect(0,0,w,h);
      if(!glass&&!urban)c.drawImage(base.canvas,0,0,w,h);
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const x=i*dx,y=j*dy;
        const inset=(glass||urban)?.018:.071,left=x+dx*inset,top=y+dy*(glass?.01:urban?.074:.175);
        const a=dx*(1-2*inset),b=dy*(glass?.985:urban?.81:.585);
        const lamp=rand()<(night?.55:light.lamps*.39);
        const tone=lamp?["#fff0bb","#ce8862"]:night?["#3b5475","#112238"]:
          light.time===18?["#efb39a","#3f5676"]:["#9ccde3","#324b5b"];
        if(!glass&&!urban){
          c.fillStyle="#431e1b";c.fillRect(left-8,top-9,a+16,b+17);
          c.fillStyle="#2d3333";c.fillRect(left,top,a,b);
        }
        const g=c.createLinearGradient(0,top,0,top+b);
        g.addColorStop(0,tone[0]);g.addColorStop(1,tone[1]);c.fillStyle=g;c.fillRect(left,top,a,b);
        c.fillStyle=rand()>.5?"#16253448":"#ffffff15";c.fillRect(left,top,a,b);
        if(urban){
          c.fillStyle="#17223790";c.fillRect(x,y+dy*.65,dx,dy*.13);continue;
        }
        for(let k=0;k<12;k++){
          const t=b*(.14+.55*rand());c.fillStyle="#0b223532";
          c.fillRect(left+k*a/12,top+b-t,a/12+.3,t);
        }
        if(rand()>.74){
          c.fillStyle="#d7e4dd40";c.fillRect(left,top,a,b*.57);
          for(let k=0;k<13;k++)line(c,left,top+k*b*.043,left+a,top+k*b*.043,2,"#1c304164");
        }
        c.fillStyle="#ffffff26";c.fillRect(left,top,a,b*.05);
        for(let k=0;k<=(glass?1:3);k++){
          const xx=left+a*k/(glass?1:3);
          c.fillStyle="#1b2a37";c.fillRect(xx-5,top,10,b);
          c.fillStyle="#abc8d3";c.fillRect(xx,top,2.3,b);
        }
        c.fillStyle="#182838";c.fillRect(left,top+b*.29,a,8);
        const shade=c.createLinearGradient(0,top,0,top+b*.46);
        shade.addColorStop(0,"#132133b7");shade.addColorStop(1,"#10213000");
        c.fillStyle=shade;c.fillRect(left,top,a,b*.46);
        if(!glass){
          c.fillStyle="#e5dacc";c.fillRect(left-7,top+b+2,a+14,9);
          c.fillStyle="#392122a0";c.fillRect(left-7,top+b+11,a+14,13);
          c.fillStyle="#643629";c.fillRect(x,y,dx,6);
        }
      }
      if(glass){
        c.globalCompositeOperation="screen";c.globalAlpha=night?.08:.39;
        if(EchoVista.clouds?.width)c.drawImage(EchoVista.clouds,1850,650,1700,879,0,0,w,h);
        c.globalAlpha=1;c.globalCompositeOperation="source-over";
        for(let i=0;i<cols;i++){
          c.fillStyle=i%3===1?"#dff8ff16":"#05192d14";c.fillRect(i*dx,0,dx,h);
          c.fillStyle="#c4d6d9";c.fillRect(i*dx,0,3,h);
        }
      }
      const m=painted(c);m.roughness=glass?.17:.76;
      if(glass){m.metalness=.43;m.envMapIntensity=.86;m.name="Low-e glazing";}
      if(night){m.emissiveMap=m.map;m.emissive.setHex(0x888da1);m.emissiveIntensity=glass?.68:.38;}
      return m;
    }
    const paving=tiles(1536,1536,"#d0c2ae",14,14,2.3);
    for(let j=0;j<115000;j++){
      paving.fillStyle=j%2?"#462f2620":"#f0ebcf38";paving.fillRect(rand()*1536,rand()*1536,rand()*3,rand()*2);
    }
    for(let j=0;j<430;j++){
      const x=rand()*1536,y=rand()*1536;
      const g=paving.createRadialGradient(x,y,0,x,y,15+rand()*130);
      g.addColorStop(0,j%3?"#593b2c0b":"#fffff516");g.addColorStop(1,"#6f4d2e00");
      paving.fillStyle=g;paving.fillRect(x-150,y-150,300,300);
    }
    const floor=painted(paving),red=painted(tiles(512,512,"#ac6246",22,11,1.7,true));
    const turf=tiles(512,512,"#5f8148",1,1,.01);
    for(let j=0;j<17000;j++){const x=rand()*512,y=rand()*512;line(turf,x,y,x+rand()*3,y-3,1,"#cee48437");}
    const brickBump=surface(1024,512);brickBump.drawImage(base.canvas,0,0,1024,512);
    brick.bumpMap=painted(brickBump).map;brick.bumpScale=.015;
    floor.bumpMap=floor.map;floor.bumpScale=.018;floor.roughnessMap=floor.map;floor.roughness=.82;
    return {brick,wall:windows("red"),glass:windows("curtain"),city:windows("city"),floor,red,
      grass:painted(turf),stone:material(0xd4cec2),clay:material(0x964631),sand:material(0xc18a64),
      white:material(0xf4f4ee),gold:material(0xe4a45d),metal:material(0x6c8187),
      dark:material(0x243746),black:material(0x182331),road:material(0x465362),
      pale:material(0x9ca6a3),light:material(night?0xffcb78:0xfff4d2,null,true)};
  }

  // Horizontal sweep of the V podium and two sloping wings. Each storey
  // carries its own glazing, underside, projecting fascia and roof flashing.
  function innovation(parent,m){
    const b=batch(parent,"V · Jockey Club Innovation Tower");
    const {campus}=PolyUGeo;
    function wing(p,base,n,rise,lean){
      p=ccw(p);
      for(let step=0;step<2;step++){
        const q=[];
        edges(p,(x,z,u,v,d)=>{const f=Math.min(.21,1.32/d);
          q.push(x+(u-x)*f,z+(v-z)*f,u+(x-u)*f,v+(z-v)*f);});
        p=q;
      }
      const c=PolyUPlan.bounds(p);
      function at(j,i,r){
        const x=p[i],z=p[i+1],u=x-c.x,v=z-c.z,k=j/n;
        const scale=.93+.07*k+.018*sin(k*4)+r/Math.max(8,hypot(u,v));
        const wave=sin((x+.45*z)*.054+1.7*k);
        return [c.x+u*scale+k*lean,base+rise*j+(wave*2.1+u*.053)*k,c.z+v*scale-k*lean*.58+sin(k*PI)*1.6];
      }
      function course(m,j,r,k,s){
        let offset=0;
        for(let i=0;i<p.length;i+=2){
          const next=(i+2)%p.length,A=at(j,i,r),B=at(j,next,r),C=at(k,next,s),D=at(k,i,s);
          const len=hypot(A[0]-B[0],A[2]-B[2])/17;
          // Continuous mullion spacing even around the swept corners.
          b.quad(m,A,D,C,B,len,.5,offset);
          offset+=len;
        }
      }
      for(let j=0;j<n;j++){
        course(m.glass,j,0,j+1,0);
        course(m.metal,j+.63,0,j+.71,.99);
        course(m.white,j+.71,.99,j+.966,1.24);
        course(m.stone,j+.966,1.24,j+1,0);
      }
      const pts=[];
      for(let i=0;i<p.length;i+=2)pts.push(at(n,i,0));
      const top=new T.Vector3(...pts.flat().reduce((a,b,i)=>{a[i%3]+=b/pts.length;return a;},[0,0,0])).toArray();
      for(let j=0;j<pts.length;j++){
        const a=pts[j],c=pts[(j+1)%pts.length];
        b.quad(m.white,top,c,a,top);
      }
    }
    const base=ccw(campus.V[1]);
    b.outline(m.glass,base,-.3,9.4,17,4.5);b.cap(m.white,base,9.12);
    for(const y of [3.75,7.91])b.outline(m.white,base,y,1.06);
    const wing2=[-66.4,-51.7,-53,-73,-47,-77,3.4,-94.5,10,-92,-5,-75,-20.8,-48.7,-34,-56,-63,-41];
    wing(campus.V1[1],8.6,10,4.06,4.7);wing(wing2,8.7,15,4.12,2.86);
    b.span(m.white,-46,-18,-21,-4,4.58,1.08,8);
    b.span(m.metal,-46,-18,-21,-4,4.51,.1,7.96);
    for(let j=0;j<15;j++){
      const u=j/14;
      b.box(m.metal,-44+u*26,0,-15+u*15,.104,4.65,.13,.52);
    }
    for(const i of [0,1,2,3])b.box(m.metal,-45+i*7,0,-16+i*3.7,.24,4.6,.24);
    b.flush();
  }
  function build(k){
    const {fixed,lighting}=k, {campus,land,blocks,roads}=PolyUGeo;
    const {sites,decks,bridges,buildings,raised,cores,bounds,paths,free,inside}=PolyUPlan;
    const m=palette(lighting),rand=seeded(200311),detail=EchoCampusDetail.build(k,3);
    const props=[],zones=[],labels=new Map();
    lighting.tour=true;
    fixed.userData={lighting,districtScale:true,fogDensity:.00000178};
    function zone(x,z,d){
      const g=k.group();zones.push([g,x,z,d]);return g;
    }
    function obstacle(x,z,r){
      props.push([x,z,r]);
    }
    function clear(x,z,r=.44){
      if(!free(x,z,r))return false;
      for(const [u,v,t] of props)if((x-u)**2+(z-v)**2<(r+t)**2)return false;
      return true;
    }
    function plaque(b,name,en,x,z,y,w,ang=0,color="#902438"){
      const key=name+color;
      if(!labels.has(key)){
        const c=surface(768,212);
        c.fillStyle=color;c.fillRect(0,0,768,212);
        c.fillStyle="#f0c79b";c.fillRect(17,20,5,171);
        c.fillStyle="#fff5db";c.textBaseline="middle";c.textAlign="left";
        c.font="bold 82px 'Noto Sans CJK TC','PingFang HK',sans-serif";c.fillText(name,50,72,678);
        c.fillStyle="#fff";c.font="bold 39px Arial,sans-serif";c.fillText(en,53,157,679);
        labels.set(key,painted(c,true));
      }
      const u=cos(ang),v=sin(ang),h=w*.276;
      b.box(m.dark,x,y,z,w+.09,h+.068,.118,ang);
      // A sign faces the positive local Z axis.
      b.lineWall(labels.get(key),x-u*w/2-v*.07,z-v*w/2+u*.07,x+u*w/2-v*.07,z+v*w/2+u*.07,y,h);
    }
    function signpost(b,name,en,x,z,y,w,angle=0){
      for(const f of [-.38,.38])b.box(m.metal,x+cos(angle)*w*f,0,z+sin(angle)*w*f,.12,y+.02,.12);
      plaque(b,name,en,x,z,y,w,angle);
      obstacle(x,z,.24);
    }
    function backdrop(){
      const b=batch(fixed,"Hung Hom · streets");
      // Paint all road markings into one orthophoto. Joined strokes keep
      // slip roads and intersections continuous, even at high altitude.
      const size=matchMedia("(pointer:coarse)").matches?2048:4096;
      const plan=surface(size,size),extent=1560;
      plan.fillStyle="#67757a";plan.fillRect(0,0,size,size);
      plan.translate(size/2,size/2);plan.scale(size/extent,size/extent);
      plan.lineJoin=plan.lineCap="round";plan.beginPath();
      for(const path of roads){
        plan.moveTo(path[0],path[1]);
        for(let i=2;i<path.length;i+=2)plan.lineTo(path[i],path[i+1]);
      }
      for(const [w,color] of [[16,"#485d53"],[12.3,"#b1aea3"],[11.1,"#60646b"],[8.9,"#cfbfa0"],[8.35,"#404b56"],[.38,"#eae3d5"]]){
        plan.lineWidth=w;plan.strokeStyle=color;if(w<1)plan.setLineDash([3.6,4.4]);plan.stroke();
      }
      const streets=painted(plan),r=seeded(905),offset=extent/2;
      b.box(m.road,0,-8.3,0,5800,1.3,5800);
      b.quad(streets,[-offset,-6.6,offset],[-offset,-6.6,-offset],[offset,-6.6,-offset],[offset,-6.6,offset]);
      // Vegetation and low-poly vehicles sit outside the walkable area.
      const foliage=EchoCampusDetail.leaf;
      let verge;
      if(foliage){
        const c=surface(256,256);c.drawImage(foliage,2,0,616,621,0,0,256,256);
        verge=painted(c);verge.alphaTest=.39;verge.color.setHex(0x6e9767);
      }
      const traffic=[m.metal,m.white,m.dark,m.clay,m.white,m.gold];
      for(const path of roads){
        for(let i=2;i<path.length;i+=2){
          const x=path[i-2],z=path[i-1],dx=path[i]-x,dz=path[i+1]-z;
          const d=hypot(dx,dz),u=dx/d,v=dz/d,angle=Math.atan2(dz,dx);
          for(let t=6+r()*12;t<d-2;t+=17+r()*23){
            const X=x+u*t,Z=z+v*t;
            if(hypot(X,Z)>455||decks.some(q=>inside(X,Z,q)))continue;
            const side=r()>.5?1:-1,a=X+v*side*2.1,c=Z-u*side*2.1;
            const bus=r()<.064,w=bus?10:4.3,h=bus?2.9:.67;
            b.box(traffic[Math.floor(r()*traffic.length)],a,-6.48,c,w,.86,1.9,angle);
            b.box(m.black,a,-5.62,c,w-.7,h,1.76,angle);
            b.box(m.pale,a,-5.62+h,c,w-1.2,.1,1.7,angle);
            const j=X+v*side*6.75,k=Z-u*side*6.75;
            if(r()<.45){
              b.box(m.metal,j,-6.65,k,.18,8.45,.18);
              b.box(m.light,j-side*v*.91,1.76,k+side*u*.91,.35,.14,2.1,angle);
            }else if(verge){
              const size=3.3+r()*2.65;
              b.box(m.dark,j,-6.66,k,.28,3.01,.28);
              for(let n=0;n<3;n++){
                const l=angle+PI*n/3;
                b.lineWall(verge,j-cos(l)*size,k-sin(l)*size,j+cos(l)*size,k+sin(l)*size,-5.1,1.74*size);
              }
            }
          }
        }
      }
      // Continue beyond the surveyed streets into an atmospheric 3D skyline.
      const haze=material(lighting.haze);
      for(let j=0;j<124;j++){
        const angle=j*PI/62;
        for(let i=0;i<3;i++){
          const radius=504+i*92+r()*82;
          const x=radius*cos(angle),z=radius*sin(angle),h=18+r()*143,w=18+r()*45;
          b.box(i===2?haze:m.city,x,-7,z,w,h,43,angle);
        }
      }
      b.flush(false);
      const tile=new Map(),cityShades=[m.city,...[0xc5d8ec,0xd1bba8,0x9eacbe,0xfce0c9].map(shade=>{
        const finish=m.city.clone();finish.color.setHex(shade);return finish;
      })];
      for(const [height,raw] of blocks){
        const p=ccw(raw),{x,z}=bounds(p);
        if(decks.some(q=>inside(x,z,q))||p.length<6)continue;
        const key=(x/120|0)+"/"+(z/120|0);
        if(!tile.has(key))tile.set(key,batch(fixed,"Kowloon"));
        const group=tile.get(key),h=Math.max(8,Math.min(height||14+rand()*65,135));
        const facade=cityShades[Math.floor(r()*cityShades.length)];
        group.outline(facade,p,-6.6,h,26+r()*13,57+r()*17);
        group.cap(r()<.6?m.pale:m.metal,p,h-6.6);
        group.outline(m.stone,p,h-6.61,.84);
        if(h>49){
          const trim=p.map((u,i)=>u+(u-(i%2?z:x))*.009);
          for(let y=10;y<h-9;y+=23)group.outline(m.pale,trim,y,.65);
          group.box(m.dark,x+1,h-6.6,z,2.3,6.5,3);
          group.box(m.metal,x+1,h-.13,z,.17,8.2,.17);
        }
        group.box(m.metal,x,h-6.61,z,5+rand()*5,2+rand()*2,5);
      }
      for(const b of tile.values())b.flush(false);
      // Hung Hom station concourse, roof bays and ground-level approach.
      const station=batch(fixed,"Hung Hom · A1");
      station.box(m.dark,198,-6.6,155,68,11,112);
      for(let n=0;n<10;n++){
        station.box(m.metal,169+n*6.4,4.3,155,6,1.6,112);
        station.box(m.pale,169+n*6.4,5.91,155,3.4,.19,112);
      }
      station.box(m.white,161,3.9,148,17,.45,14);
      for(const z of [143,153])station.box(m.pale,157,-6,z,.55,10,.55);
      plaque(station,"紅磡站　A1","HUNG HOM STATION",159,148,2.06,6,PI/2);
      station.flush();
    }
    function ground(){
      const b=batch(fixed,"Campus podium");
      for(const q of decks){
        const p=ccw(q);
        b.cap(m.floor,p,0,10.8);b.outline(m.brick,p,-6.7,6.7);
        b.outline(m.stone,p,-.68,.62);
      }
      for(const p of paths){
        for(let i=2;i<p.length;i+=2){
          const x=p[i-2],z=p[i-1],X=p[i],Z=p[i+1],d=hypot(X-x,Z-z),u=(Z-z)/d,v=(x-X)/d;
          for(const s of [-1,1])b.span(m.clay,x+s*2.1*u,z+s*2.1*v,X+s*2.1*u,Z+s*2.1*v,.01,.01,.34);
        }
      }
      for(const p of [land.track,land.trackN])b.cap(m.red,p,.035,6);
      for(const [w,...path] of bridges){
        for(let j=2;j<path.length;j+=2){
          const x=path[j-2],z=path[j-1],X=path[j],Z=path[j+1],d=hypot(X-x,Z-z),u=(Z-z)/d,v=(x-X)/d;
          b.span(m.dark,x,z,X,Z,-1.16,1,w+.44);
          b.span(m.stone,x,z,X,Z,-.2,.256,w+.22);
          for(let t=0;t<d;t+=13)b.box(m.pale,x-v*t,-7,z+u*t,1.22,6.2,1.22);
          for(const s of [-1,1]){
            const a=s*u*w*.5,c=s*v*w*.5;
            for(let t=0;t<d;t+=1.85)b.box(m.metal,x+a-v*t,0,z+c+u*t,.095,1.23,.095);
            for(const y of [.24,.7,1.23])b.span(m.metal,x+a,z+c,X+a,Z+c,y,.085,.084);
            if(w>7){
              for(let t=0;t<d;t+=8)b.box(m.dark,x+a-v*t,0,z+c+u*t,.21,4.64,.21);
              b.span(m.pale,x,z,X,Z,4.6,.32,w+.79);
              b.span(m.light,x+a*.7,z+c*.7,X+a*.7,Z+c*.7,4.51,.08,.12);
            }
          }
        }
      }
      b.flush();
    }

    function building(code,levels,raw){
      const p=ccw(raw),{x,z,maxX,minX,maxZ,minZ}=bounds(p),radius=hypot(maxX-minX,maxZ-minZ)*.52;
      const base=k.group();base.name="PolyU · "+code;
      if(code==="V"){innovation(base,m);return;}
      if(code==="Pool"){
        const b=batch(base,code),water=surface(1024,1024);
        water.fillStyle="#228baf";water.fillRect(0,0,1024,1024);
        const r=seeded(916);
        for(let j=0;j<27000;j++){
          water.fillStyle=j%2?"#89ebf539":"#0154873e";
          water.fillRect(r()*1024,r()*1024,1+r()*12,1+r()*2);
        }
        b.cap(painted(water),p,.1,16);b.outline(m.white,p,0,.24);
        for(let i=0;i<=8;i++){
          const f=i/8;
          b.span(i===0||i===8?m.white:i%2?m.gold:m.dark,-104.5+f*18.1,-30.8+f*5.1,-118.05+f*18.22,17.1+f*5.1,.15,.11,.094);
        }
        for(let i=0;i<6;i++)b.box(i%2?m.stone:m.clay,-123.8-i*.65,.04,-7-i*.19,.68,.4+i*.4,46,.275);
        b.flush();return;
      }
      const main=batch(base,code),fine=batch(zone(x,z,78+radius),code+" · reveal");
      const core=cores.has(code),modern=["Z","X","Hotel","ICON","Hub","I","N","House"].includes(code);
      const hall=code==="L",podium=code==="M",isLifted=raised.has(code);
      const roof=podium?8:code==="VS"?15.6:code==="JC"?16:code==="ICON"?108:levels*3.72;
      const open=isLifted?4.55:0,skin=core?m.brick:modern||hall?m.glass:m.wall;
      const wall=modern||hall?m.white:m.clay;
      if(isLifted){
        main.cap(m.stone,p,open);
        main.outline(m.dark,p,open,.61);
      }else{
        main.outline(core?m.brick:m.glass,p,-.02,4.15,14,4);
        main.outline(wall,p,.03,.33);
      }
      main.outline(skin,p,isLifted?5:4.11,roof-(isLifted?5:4.11),modern||hall?16:core?5:14.4,core?3.4:7.36);
      main.cap(m.pale,p,roof);
      main.outline(wall,p,roof-.63,1.01);main.outline(m.stone,p,roof+.38,.16);
      if(podium){
        const round=ccw(campus.M2[1]);
        main.outline(m.wall,round,roof,67,13.1,7.4);
        main.cap(m.dark,round,75);
        edges(round,(a,b,c,d)=>{
          main.box(m.brick,a,roof,b,.97,68,.98);
          for(let i=0;i<18;i++)main.span(m.clay,a,b,c,d,8+i*3.72,.5,.51);
          main.span(m.stone,a,b,c,d,75,.37,.34);
        });
        main.box(m.brick,-4,75,84,13,4,13,.3);
        main.box(m.metal,-3,79,85,.16,11,.16);
      }
      if(!core&&!podium&&inside(x,z,p)){
        // Roof services: recessed condenser fans, service hatches and parapets.
        for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
          const X=x+i*5,Z=z+j*4;
          if((!i&&!j)||!inside(X-2,Z-1.7,p)||!inside(X+2,Z+1.7,p)||!inside(X-2,Z+1.7,p)||!inside(X+2,Z-1.7,p))continue;
          if((i+j)%3===0){
            main.box(m.metal,X,roof+.04,Z,3.45,1.26,2.44,.27);
            for(const side of [-1,1]){
              main.box(m.dark,X+side*.85,roof+1.32,Z+side*.23,1.33,.16,1.32,.27);
              main.box(m.pale,X+side*.85,roof+1.5,Z+side*.23,.84,.12,.84,.27);
            }
          }else if(j>0){
            main.box(m.metal,X,roof+.09,Z,4.87,.3,3.56);
            for(const side of [-1,1])main.box(m.dark,X+side*1.18,roof+.41,Z,2.22,.06,3.39);
          }else main.box(m.stone,X,roof+.06,Z,4.98,.18,.35);
        }
        main.box(modern?m.white:m.brick,x,roof,z,Math.min(10,radius*.57),2.3,Math.min(7,radius*.5),.27);
        main.box(m.stone,x,roof+2.29,z,Math.min(10,radius*.57)+.44,.25,Math.min(7,radius*.5)+.44,.27);
        for(let n=-1;n<=1;n++)if(inside(x+4*n,z+5,p)){
          main.box(m.metal,x+n*4,roof,z+5,2.86,1.14,2.8,.27);
          main.box(m.dark,x+n*4,roof+1.15,z+5,1.69,.15,1.7,.27);
        }
      }
      let longest=[];
      edges(p,(a,b,c,d,len)=>{
        if(len<1.3)return;
        const u=(c-a)/len,v=(d-b)/len,axis=Math.atan2(v,u);
        const bays=Math.max(1,Math.round(len/(modern?6.4:7.15))),dx=len/bays;
        if(!longest.length||len>longest[4])longest=[a,b,c,d,len,axis];
        for(let j=0;j<bays;j++){
          const px=a+u*dx*j,pz=b+v*dx*j;
          if(core)continue;
          if(isLifted&&len>4.8){
            const X=px+u*.62-v*.65,Z=pz+v*.62+u*.65;
            main.box(modern?m.stone:m.brick,X,0,Z,.86,5,.96,axis);
            main.box(m.dark,X,.05,Z,1.05,.21,1.12,axis);
            obstacle(X,Z,.6);
          }
          if(!isLifted||modern||hall)fine.box(wall,px,open,pz,.51,roof-open,.59,axis);
          if(modern||hall){
            for(let q=0;q<4;q++)fine.box(hall?m.stone:m.metal,px+u*q*dx/4,open,pz+v*q*dx/4,.107,roof-open,.39,axis);
          }else if(!isLifted){
            fine.box(m.brick,px,0,pz,.94,4.3,.95,axis);
          }
        }
        if(!core){
          if(!modern)main.span(m.clay,a,b,c,d,4.11,.76,1.07);
          for(let i=isLifted?2:1;i<=levels&&!podium;i++){
            const y=roof/levels*i-.2;
            if(hall||modern||i%3===0)main.span(wall,a,b,c,d,y,.46,hall?1.36:.67);
            else fine.span(m.sand,a,b,c,d,y,.17,.44);
            if(hall&&i>1)fine.span(m.metal,a+v*.7,b-u*.7,c+v*.7,d-u*.7,y+.24,.092,.22);
          }
        }else if(len>2){
          fine.box(m.dark,(a+c)/2,1.2,(b+d)/2,.81,roof-2,.06,axis);
          for(let i=1;i<levels;i++)fine.box(m.sand,(a+c)/2,i*3.72,(b+d)/2,.92,.48,.16,axis);
        }
      });
      if(!core){
        edges(p,(a,b,c,d,len)=>{
          if(len<4)return;
          main.span(m.stone,a,b,c,d,roof+.35,.21,.43);
          main.span(modern?m.white:m.clay,a,b,c,d,roof-.42,.78,.44);
          const u=(c-a)/len,v=(d-b)/len,ang=Math.atan2(v,u);
          if(!modern&&!hall&&len>=12){
            for(let i=2;i<len;i+=7.2){
              const X=a+i*u+.4*v,Z=b+i*v-.4*u;
              fine.box(m.metal,X,4.9,Z,.113,roof-4.9,.126,ang);
              for(let y=7;y<roof-2;y+=7.44){
                fine.box(m.pale,X+u*1.4,y,Z+v*1.4,1.21,.71,.56,ang);
                for(let n=0;n<4;n++)fine.box(m.dark,X+u*1.4+v*.29,y+.16*n+.1,Z+v*1.4-u*.29,.95,.04,.052,ang);
              }
            }
          }
        });
      }
      if(longest.length){
        const [a,b,c,d,len,axis]=longest,midX=(a+c)*.5,midZ=(b+d)*.5,u=sin(axis),v=-cos(axis);
        const w=Math.min(6,len*.86);
        if(!core&&len>6){
          if(!isLifted){
            fine.box(m.dark,midX+u*.12,.1,midZ+v*.12,w*.65,3.21,.21,axis);
            for(const side of [-1,1]){
              const x=midX+side*w*.15*cos(axis),z=midZ+side*w*.15*sin(axis);
              fine.box(m.glass,x+u*.23,.18,z+v*.23,w*.27,2.86,.09,axis);
              fine.box(m.light,x+u*.27,1.45,z+v*.27,w*.28,.086,.052,axis);
            }
          }
          fine.box(wall,midX+u*1.07,3.48,midZ+v*1.07,w+.98,.34,2.18,axis);
          fine.box(m.light,midX+u*1.61,3.438,midZ+v*1.61,w,.055,.14,axis);
        }
        const label=sites.find(t=>t.code===code);
        if(label&&len>7&&!core)plaque(fine,label.name,label.en,midX+u*.54,midZ+v*.54,5.04,w,axis+PI,"#263e4b");
        if(core)plaque(fine,code,"CORE",midX+u*.16,midZ+v*.16,3.42,Math.min(3.5,len),axis+PI);
      }
      main.flush();fine.flush();
    }
    function gardens(){
      const data=batch(fixed,"Gardens · terraces");
      const leafy=EchoCampusDetail.leaf,far=material(0x456936);
      if(leafy){
        const c=surface(256,256);
        c.drawImage(leafy,2,0,616,621,0,0,256,256);
        far.map=painted(c).map;far.alphaTest=.45;far.color.setHex(0x9dbb8e);
      }
      const treePositions=[];
      function tree(x,z,h=7){
        if(!free(x,z,1)||sites.some(s=>hypot(s.x-x,s.z-z)<2.7)||bridges.some(([, ...p])=>PolyUPlan.along(x,z,p,3.7)))return;
        if(treePositions.some(([a,b])=>hypot(x-a,z-b)<3.2))return;
        treePositions.push([x,z]);
        const g=zone(x,z,68),low=k.group();
        g.name="Campus tree";low.name="Distant foliage";g.userData.proxy=low;
        detail.tree(g,x,.05,z,h);
        for(let j=0;j<6;j++){
          const a=PI*j/3;
          detail.frond(g,1,x+1.15*cos(a),.54,z+1.15*sin(a),1.87,.98,j+.8);
        }
        const b=batch(low,"Canopy");
        b.box(m.dark,x,0,z,.27,h*.72,.26);
        for(let j=0;j<3;j++){
          const a=j*PI/3,u=cos(a)*h*.51,v=sin(a)*h*.51;
          b.lineWall(far,x-u,z-v,x+u,z+v,h*.24,h*.83);
        }
        b.flush(false);
        data.box(m.grass,x,.02,z,2.75,.15,2.75,.26);
        for(const s of [-1,1]){
          data.box(m.clay,x+s*1.4,.02,z,.19,.3,3);
          data.box(m.clay,x,.02,z+s*1.4,3,.3,.19);
        }
        obstacle(x,z,1.51);
      }
      for(const [x,z,a,w,d] of [[-37,145,.28,11,23],[-23,135,.28,9.5,22],[-45,211,.27,14,19],[20,86,.28,12,28],[-47,72,.28,8,29],[-62,1,.28,15,8],[69,-39,.27,12,14],[-108,195,.27,12,8]]){
        data.box(m.grass,x,0,z,w,.065,d,a);
        for(const s of [-1,1]){
          const v=s*w*.46;
          tree(x+v*cos(a),z+v*sin(a)-d*.37,6+rand()*4.8);
          tree(x+v*cos(a),z+v*sin(a)+d*.37,6+rand()*4.1);
        }
      }
      for(const [x,z,dX,dZ,n] of [[-184,212,8.9,3.43,12],[-120,245,10.1,1.7,10],[-58,177,2.45,-8.3,8],[-149,99,9.25,2.45,11],[-138,45,2.6,-8.4,10],[-22,61,8.3,2.3,9],[47,14,2.86,-9.2,9],[61,121,3,-8.5,8],[24,-105,9,-6.2,6],[-21,-114,-5,-10,15],[-69,-139,3,-10,12],[-87,-38,6,5,7],[-23,28,10,2.7,6]]){
        for(let j=0;j<n;j++)tree(x+j*dX,z+j*dZ,5.2+rand()*6.3);
      }
      // Bronze benches and promenade lighting at the scale of a pedestrian.
      for(const [x,z,a] of [[-39,160,.27],[-26,131,.27],[-41,127,.27],[-9,111,.27],[15,69,.27],[-64,46,.27],[-16,17,.27],[78,16,.27],[-127,29,1.84],[-128,174,.27]]){
        for(const f of [-1,1])data.box(m.dark,x+f*cos(a),0,z+f*sin(a),.12,.45,.69,a);
        for(const f of [-1,0,1])data.box(m.sand,x-f*.22*sin(a),.44,z+f*.22*cos(a),2.74,.093,.19,a);
        data.box(m.sand,x+.34*sin(a),.68,z-.34*cos(a),2.69,.24,.087,a);
        obstacle(x,z,.83);
      }
      for(const path of paths)for(let i=0;i<path.length;i+=2){
        const x=path[i]+3.3,z=path[i+1];
        if(!clear(x,z,1.1))continue;
        data.box(m.metal,x,0,z,.1,4.3,.1);data.box(m.dark,x,4.24,z,.87,.21,.43);
        data.box(m.light,x,4.16,z,.79,.091,.39);obstacle(x,z,.13);
      }
      data.flush();
      // Soft contact terms around facades, columns and the planted beds.
      const shade=surface(1536,2560);
      shade.translate(768,1040);shade.scale(3,3);
      function fill(p){
        shade.beginPath();
        for(let i=0;i<p.length;i+=2)shade.lineTo(p[i],p[i+1]);
        shade.closePath();shade.fill();
      }
      shade.shadowColor="#100e20cf";shade.fillStyle="#090d18bb";
      for(const [id,[,p]] of buildings)if(id!=="Pool"){
        shade.shadowBlur=raised.has(id)?28:16;
        shade.globalAlpha=raised.has(id)?.54:.86;fill(p);
        if(!raised.has(id)){shade.shadowBlur=5;fill(p);}
      }
      shade.globalAlpha=1;shade.shadowBlur=0;
      for(const [x,z,r] of props){
        const R=1.54+r*1.26,g=shade.createRadialGradient(x,z,0,x,z,R);
        g.addColorStop(0,"#191527bb");g.addColorStop(.36,"#1c202660");g.addColorStop(1,"#15202800");
        shade.fillStyle=g;shade.fillRect(x-R,z-R,2*R,2*R);
      }
      const contact=painted(shade,true);
      contact.transparent=true;contact.depthWrite=false;
      const shadow=batch(fixed,"Podium occlusion");
      shadow.quad(contact,[-256,.073,506.667],[-256,.073,-346.667],[256,.073,-346.667],[256,.073,506.667]);
      shadow.flush(false);
    }

    function plazas(){
      const b=batch(fixed,"Arrival · signs and canopies");
      // Differentiated gateways, wall lettering and a glazed library loggia.
      for(let j=0;j<5;j++){
        b.box(m.dark,-11+j*1.44,0,162-j*4.9,.48,5.55,.48,.28);
      }
      b.span(m.white,-12.8,164,-5.7,138,5.26,.52,6);
      plaque(b,"包玉剛圖書館","PAO YUE-KONG LIBRARY",-12,150,4.4,11.4,1.853,"#293946");
      b.span(m.stone,-47,111,-5,122,.03,.11,.32);
      signpost(b,"大學廣場","UNIVERSITY SQUARE",-31,166,.7,4.8,.28);
      signpost(b,"賽馬會創新樓","INNOVATION TOWER",-36,-13,.8,6.25,.14);
      signpost(b,"李嘉誠樓","LI KA SHING TOWER",-16,105,.8,5.22,.29);
      signpost(b,"香港理工大學","THE HONG KONG POLYTECHNIC UNIVERSITY",-155.59,213.54,1.16,10,-.65);
      signpost(b,"Z 座　↑","BLOCK Z    /    NORTH",10.6,-90,.87,3,-.36);
      signpost(b,"紅磡站　→","HUNG HOM STATION",78,146,.72,3.7,.31);
      signpost(b,"學生設施","STUDENT AMENITIES",1,11,.69,4.26,.23);
      // Twin capitals and clinker brick garden walls at the southern entrance.
      b.box(m.brick,-156,0,213,13,4,.92,-.65);
      b.box(m.stone,-156,4,213,13.4,.24,1.14,-.65);
      for(let k=0;k<5;k++){
        const x=-153+k*2.5,z=203-k*1.81;
        b.box(m.brick,x,0,z,.58,4.5,.62,-.63);
        b.box(m.stone,x,4.5,z,3.9,.22,8,-.63);
        obstacle(x,z,.4);
      }
      // Roof courts at the Shaw Sports Complex.
      for(let i=0;i<2;i++){
        const x=-117+i*5.1,z=69-i*17.5;
        b.box(m.grass,x,15.62,z,32,.067,15,.275);
        for(let j=-1;j<=1;j++){
          b.box(m.white,x+j*13.1,15.708,z+j*3.69,.111,.027,11.92,.275);
          if(j)b.box(m.white,x-j*1.58,15.71,z+j*5.62,27,.024,.1,.275);
        }
        b.box(m.dark,x,15.72,z,.04,.82,12,.275);
        b.box(m.white,x,16.54,z,.05,.052,12,.275);
      }
      b.flush();
    }
    backdrop();ground();
    for(const [code,[n,p]] of buildings)building(code,n,p);
    gardens();plazas();
    const player=EchoCast.make(k,0);
    function update(camera){
      const {x,y,z}=camera.position;
      for(const [g,X,Z,d] of zones){
        g.visible=(x-X)**2+(z-Z)**2+(y*.75)**2<d*d;
        if(g.userData.proxy)g.userData.proxy.visible=!g.visible;
      }
    }
    return {fixed,live:k.live,player,clear,props,update,lighting};
  }
  globalThis.PolyUWorld={build,innovation};
})();
