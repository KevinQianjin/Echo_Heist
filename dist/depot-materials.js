/* World-sized painted metal, anti-slip grating and worn dock concrete. */
(() => {
  "use strict";
  const T=THREE;
  const {seeded,surface,line}=DepotArt;
  function canvasMap(canvas,color=false){
    const t=new T.CanvasTexture(canvas);
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=8;t.userData.prefilter=true;
    return t;
  }
  function weathered(c,rand,metalness=.24){
    const {width:w,height:h}=c.canvas,paint=c.getImageData(0,0,w,h),p=paint.data;
    const rough=surface(w,h),map=rough.createImageData(w,h),r=map.data;
    // Interpolate a wetness field separately from fine grit, so only the wet islands shine.
    const size=34,nx=Math.ceil(w/size)+1,ny=Math.ceil(h/size)+1;
    const noise=Float32Array.from({length:nx*ny},rand);
    for(let y=0;y<h;y++){
      const row=Math.floor(y/size)*nx,fy=y/size%1;
      for(let x=0;x<w;x++){
        const k=4*(y*w+x),i=row+Math.floor(x/size),fx=x/size%1;
        const m=(noise[i]*(1-fx)+noise[i+1]*fx)*(1-fy)+(noise[i+nx]*(1-fx)+noise[i+nx+1]*fx)*fy;
        const wet=EchoSim.clamp((m-.49)*5.2,0,1);
        const grit=(rand()-.53)*18;
        const gain=1+(m-.5)*.21-wet*.085;
        p[k]=p[k]*gain+grit;p[k+1]=p[k+1]*gain+grit;p[k+2]=p[k+2]*gain+grit+wet*4;
        r[k]=r[k+1]=r[k+2]=162-wet*112+grit*1.3;r[k+3]=255;
      }
    }
    c.putImageData(paint,0,0);rough.putImageData(map,0,0);
    const wet=canvasMap(rough.canvas);
    return new T.MeshStandardMaterial({color:0xffffff,map:canvasMap(c.canvas,true),
      metalness,roughness:.92,roughnessMap:wet,bumpMap:wet,bumpScale:.013});
  }
  function stenciled(c,text,x,y,size,color="#c6d5cf"){
    c.font="bold "+size+"px Arial, sans-serif";
    c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;
    c.fillText(text,x,y);
  }
  // Work in metres. The same groove width and grain survive changes in slab
  // size. Height/roughness are half resolution, the printed face stays sharp.
  function deckSurface(rect,index,station){
    const [x0,x1,z0,z1]=rect,id=station?.id??7,serial=station?.serial??"TRANSFER";
    const x=x1-x0,z=z1-z0,scale=Math.min(172,2688/Math.max(x,z));
    const w=Math.ceil(x*scale),h=Math.ceil(z*scale),rand=seeded(id*1993+index*173);
    const c=surface(w,h),court=id===1&&!index,metal=id===6||id===7||id===1&&!court;
    const accent=station?.accent||"#ffb54f";
    c.fillStyle=["","#536572","#6d8c90","#775a69","#a2afb4","#5a667e","#646072","#526777"][id];
    c.fillRect(0,0,w,h);
    const wood=id===7,dx=[0,1.22,1.32,.95,.72,1.12,1.52,1.73][id];
    const cols=Math.max(1,Math.round(x/dx)),rows=Math.max(1,Math.round(z/(wood?.36:dx)));
    const sx=w/cols,sy=h/rows;
    if(court){
      c.save();c.scale(w/1320,h/744);
      HongKong.paving(c,1320,744);
      c.restore();
    }else{
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const a=i*sx,b=j*sy;
        c.fillStyle=rand()>.5?"#f4e3c412":"#04172f19";c.fillRect(a,b,sx,sy);
        c.strokeStyle=metal?"#172733":"#17232dbd";c.lineWidth=2.25;c.strokeRect(a,b,sx,sy);
        c.strokeStyle="#d7eaed88";c.lineWidth=1.1;c.strokeRect(a+2,b+2,sx-3,sy-3);
        if(!metal)continue;
        for(const u of [a+10,a+sx-10])for(const v of [b+9,b+sy-9]){
          c.fillStyle="#122736";c.fillRect(u-3,v-3,7,7);
          c.fillStyle="#92a6ad";c.fillRect(u-2,v-2,5,4);
          c.fillStyle="#30424c";c.fillRect(u-1,v-1,2,2);
        }
      }
      // Recessed steel drainage strips. Two longitudinal lanes at the MTR
      // have individual raised studs and an inset golden warning strip.
      for(const sign of [-1,1]){
        const edge=sign===1?h-1:0;
        const v=edge-sign*scale*.24;
        line(c,0,v,w,v,scale*.196,"#192a38");
        line(c,0,v+sign*scale*.089,w,v+sign*scale*.089,2,"#a3acac");
        for(let x=0;x<w;x+=scale*.056)line(c,x,v-scale*.067,x+5,v+scale*.067,3,"#718492");
        line(c,0,v-sign*scale*.17,w,v-sign*scale*.17,scale*.046,id===4?"#f7bb42":accent);
        if(id===4){
          const px=sign>0?w-scale*.42:scale*.42;
          line(c,px,0,px,h,scale*.31,"#eaae34");
          for(let yy=0;yy<h;yy+=scale*.063)for(let n=-2;n<=2;n++){
            const xx=px+scale*.058*n;
            c.fillStyle="#99682e";c.fillRect(xx-3,yy,6,6);
            c.fillStyle="#ffda68";c.fillRect(xx-3,yy-2,5,5);
          }
        }
      }
      for(const u of [scale*.05,w-scale*.05]){
        line(c,u,0,u,h,3,"#d6ebedac");
        if(metal)for(let k=31;k<h-36;k+=25)line(c,u-5,k,u+6,k-11,5,"#fcb849b9");
      }
      // Rotate the deck print towards the approach (+X).
      c.save();c.translate(w*.35,h*.78);c.rotate(Math.PI/2);
      stenciled(c,serial+"  /  0"+id,0,0,.175*scale,"#f8edcccd");
      c.restore();
      if(id===6||id===7){
        const number=id===6?"06":index===0?"07":index===1?"B":"OUT";
        c.save();c.translate(w*.31,h*.71);c.rotate(Math.PI/2);
        stenciled(c,number,0,0,.71*scale,"#edf0dfa8");c.restore();
        for(let k=0;k<3;k++){
          const ax=w*.65+k*scale*.22;
          for(const sign of [-1,1])line(c,ax,h*.5,ax-.12*scale,h*.5+sign*.16*scale,7,"#ffc86fdb");
        }
      }
    }
    // Light pools from the two sides of each street decay across the deck.
    for(const [u,v,color] of [[.19,.04,id===3?"#ff508e":accent],[.8,.97,id===5?"#6bafff":"#73eaff"]]){
      const xx=u*w,yy=v*h,pool=c.createRadialGradient(xx,yy,1,xx,yy,w*.56);
      pool.addColorStop(0,color+(id===4?"34":"85"));pool.addColorStop(.43,color+"25");pool.addColorStop(1,color+"00");
      c.fillStyle=pool;c.fillRect(0,0,w,h);
      if(id===3||id===5||id===7)for(let i=0;i<1000;i++){
        const f=rand(),xx0=xx+(rand()-.5)*(.04+f*.15)*w;
        c.globalAlpha=(1-f)*rand()*.24;c.fillStyle=color;
        c.fillRect(xx0,yy+(v>.5?-1:1)*f*h*.72,rand()*17+2,rand()*2.4);
      }
      c.globalAlpha=1;
    }
    const atlas=globalThis.EchoCampusDetail?.stone;
    if(atlas){
      c.save();c.globalCompositeOperation="overlay";c.globalAlpha=court?.34:.46;
      const tile=scale*2.32;
      for(let j=0;j<h/tile;j++)for(let i=0;i<w/tile;i++){
        c.save();c.translate((i+i%2)*tile,(j+j%2)*tile);c.scale(i%2?-1:1,j%2?-1:1);
        c.drawImage(atlas,1026,2,508,508,0,0,tile+.6,tile+.6);c.restore();
      }
      c.restore();
    }
    // Mottled paint, tyre scuffs and wear along joints.
    for(let j=0;j<w*h/440;j++){
      const u=rand()*w,v=rand()*h;
      line(c,u,v,u+rand()*10,v+rand()*4,rand()*2.1,rand()<.47?"#00081844":"#ffffff4e");
    }
    // Rain on Central's footbridge and reflections from the Mong Kok stalls.
    // Paint at deck coordinates, so the highlights do not swim with the view.
    if([3,5,7].includes(id)){
      c.save();
      for(let j=0;j<36;j++){
        const u=rand()*w,v=rand()*h,len=(.2+rand()*.55)*scale;
        const color=(id===3?["#ff406e","#ffb037","#24c7ed"]:["#55bddb","#819ecd","#ffae6a"])[j%3];
        c.globalAlpha=.17;
        c.save();c.translate(u,v);c.scale(1,2.9);
        const pool=c.createRadialGradient(0,0,0,0,0,len);
        pool.addColorStop(0,color);pool.addColorStop(1,color+"00");
        c.fillStyle=pool;c.fillRect(-len,-len,len*2,len*2);c.restore();
        for(let k=0;k<74;k++){
          const x=(rand()-.5)*len,d=(rand()-.5)*len*4;
          c.globalAlpha=rand()*.29;c.fillStyle=color;
          c.fillRect(u+x,v+d,rand()*len*.23,rand()*2.2);
        }
      }
      c.restore();
    }
    // Granular stone, brushed metal and patchy wear at several scales.
    const noise=surface(192,192),patch=noise.createImageData(192,192);
    for(let i=0;i<patch.data.length;i+=4){
      patch.data[i]=patch.data[i+1]=patch.data[i+2]=rand()*255;patch.data[i+3]=255;
    }
    noise.putImageData(patch,0,0);
    c.save();c.globalCompositeOperation="overlay";
    for(const [size,amount] of [[scale*1.3,.18],[scale*4,.102],[scale*18,.197]]){
      c.globalAlpha=amount;
      for(let u=0;u<w;u+=size)for(let v=0;v<h;v+=size)c.drawImage(noise.canvas,u,v,size+.5,size+.5);
    }
    c.restore();
    const shade=c.createLinearGradient(0,0,0,h);
    for(const [v,a] of [[0,.53],[.078,.08],[.38,0],[.88,.06],[1,.51]]){
      shade.addColorStop(v,"rgba(15,24,40,"+a+")");
    }
    c.fillStyle=shade;c.fillRect(0,0,w,h);
    const normal=surface(w>>1,h>>1);
    normal.drawImage(c.canvas,0,0,w>>1,h>>1);
    const grain=normal.getImageData(0,0,w>>1,h>>1),data=grain.data;
    for(let j=0;j<data.length;j+=4){
      const brightness=(data[j]+2*data[j+1]+data[j+2])*.25;
      data[j]=data[j+2]=brightness*.55+58;
      data[j+1]=id===5?67+brightness*.33:147+brightness*.37;data[j+3]=255;
    }
    normal.putImageData(grain,0,0);
    const relief=canvasMap(normal.canvas),map=canvasMap(c.canvas,true);
    const m=new T.MeshStandardMaterial({map,metalness:metal?.27:.08,roughness:.93,
      roughnessMap:relief,bumpMap:relief,bumpScale:court?.009:.024});
    m.name="district-paving";return m;
  }
  // Painted edge highlights, edge wear, and rough paint on untextured structural
  // solids. Share the detail texture without modifying animated indicator lights.
  function fittings(kit){
    const c=surface(384,384),rand=seeded(6201);
    c.fillStyle="#e9edf2";c.fillRect(0,0,384,384);
    for(let j=0;j<4300;j++){
      const x=rand()*384,y=rand()*384;
      c.fillStyle=j%2?"#40464930":"#ffffff80";
      c.fillRect(x,y,1+rand()*2,1+rand()*4);
    }
    for(let j=0;j<4;j++){
      const g=c.createLinearGradient(0,0,0,23);
      for(const [offset,col] of [[0,"#13202cb8"],[.09,"#4a515e8b"],[.15,"#ffffffce"],[.33,"#30465c24"],[1,"#122e4000"]])g.addColorStop(offset,col);
      c.fillStyle=g;c.fillRect(0,0,384,23);
      for(let i=0;i<123;i++){
        c.fillStyle=i%3?"#4345565c":"#ffebce9a";c.fillRect(rand()*384,rand()**2*17,1+rand()*4,1+rand()*2);
      }
      c.translate(384,0);c.rotate(Math.PI/2);
    }
    const map=canvasMap(c.canvas,true),clones=new Map();
    const feet=[],decks=[];
    kit.fixed.updateMatrixWorld(true);
    kit.fixed.traverse(o=>{
      if(!o.isMesh)return;
      if(o.material.name==="district-paving")decks.push(o);
      else if(!o.material.transparent&&o.castShadow){
        const b=new T.Box3().setFromObject(o);
        if(b.max.y-b.min.y>.092&&b.max.x-b.min.x<5.8&&b.max.z-b.min.z<5.8)feet.push(b);
      }
    });
    // Contact occlusion is baked once into the local slab, including the
    // feet of the gantry, relay cabinets and pressure tanks.
    const mask=surface(128,128),fade=mask.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,"#060f21c7");fade.addColorStop(.56,"#0f1b2a83");fade.addColorStop(1,"#0b172300");
    mask.fillStyle=fade;mask.fillRect(0,0,128,128);
    for(const o of decks){
      const b=new T.Box3().setFromObject(o),tex=o.material.map;
      const ctx=tex.image.getContext("2d"),fx=tex.image.width/(b.max.x-b.min.x),fz=tex.image.height/(b.max.z-b.min.z);
      for(const {min:a,max:d} of feet){
        if(a.y>b.max.y+.12||d.y<b.max.y+.025)continue;
        const r=Math.min(.44,.116+.19*(d.y-a.y));
        ctx.drawImage(mask.canvas,(a.x-b.min.x-r)*fx,(a.z-b.min.z-r)*fz,
          (d.x-a.x+2*r)*fx,(d.z-a.z+2*r)*fz);
      }
      tex.needsUpdate=true;
    }
    kit.fixed.traverse(o=>{
      if(!o.isMesh||!o.material.isMeshStandardMaterial||o.material.map||o.material.transparent)return;
      if(!["BoxGeometry","CylinderGeometry"].includes(o.geometry.type))return;
      if(!clones.has(o.material)){
        const m=o.material.clone();m.map=map;m.roughness=.68;
        m.bumpMap=map;m.bumpScale=.009;
        clones.set(o.material,m);
      }
      o.material=clones.get(o.material);
    });
  }

  function steel(color,seed,grate=false){
    const rand=seeded(seed),c=surface(384,384);c.scale(2,2);
    c.fillStyle=color;c.fillRect(0,0,192,192);
    for(let i=0;i<490;i++){
      const x=rand()*192,y=rand()*192;
      line(c,x,y,x+rand()*2,y+rand()*41,rand()*1.7,rand()<.7?"#0a1a253d":"#c4d5d528");
    }
    if(grate)for(let x=0;x<192;x+=9){
      line(c,x,0,x,192,4,"#0c1b26");
      for(let y=0;y<192;y+=21)line(c,x,y,x+9,y,2,"#819395");
    }
    for(let i=0;i<165;i++){
      const y=rand()*192,x=rand()*(i%2?191:10);
      const rust=rand()>.6;
      c.fillStyle=rust?"#a2553170":"#cdcbad6e";
      c.fillRect(x,y,rand()*5,rand()*2.2);
    }
    return weathered(c,rand,.48);
  }
  globalThis.DepotMaterials={steel,deckSurface,fittings};
})();
