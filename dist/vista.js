/* A single angular sky, skyline and lower hemisphere for Hong Kong streets and campuses.
   The same rays feed the background canvas and the material environment map. */
(()=>{
  "use strict";
  const {surface,gradient,seeded,glow}=DepotArt;
  const tau=2*Math.PI,W=6144,unit=W/tau,H=W/4,below=672,slab=384,ridge=336;
  const cityIds=[1,2,3,5,6,7];
  const loaded=img=>(img?.naturalWidth??img?.width)>0;
  function available(id){
    return id===4||(loaded(vista.clouds)&&loaded(id<8?vista.districts:vista.relief));
  }
  const vista={bake,project,dome,available,clouds:null,relief:null,districts:null};
  if(typeof Image!=="undefined"){
    for(const [key,path] of [["clouds","assets/clouds.webp"],["relief","assets/relief.webp"],["districts","assets/districts.webp"]]){
      const img=vista[key]=new Image();img.src=path;
    }
  }
  Object.defineProperty(vista,"ready",{get:()=>available(10)});

  function clouds(c,lighting,sun){
    const {time}=lighting,night=time===21;
    // Place the solar bearing of the environment capture at the game's key light.
    const shift=(sun-Math.round(W*.59)+W)%W;
    c.drawImage(vista.clouds,shift-W,0,W,H);c.drawImage(vista.clouds,shift,0,W,H);
    c.save();
    c.beginPath();c.rect(0,0,W,H);c.clip();
    if(time!==12){
      c.globalCompositeOperation="multiply";
      const [top,mid,rim]={
        6:["#495281","#e1a89b","#ffd292"],18:["#41326c","#d26987","#ffaf63"],21:["#10244c","#304777","#586593"]
      }[time];
      gradient(c,0,H,[[0,top],[.51,top],[.83,mid],[1,rim]]);
      c.globalCompositeOperation="screen";
      gradient(c,0,H,[[0,"#0000"],[.61,"#0000"],[.91,night?"#0d1d43":time===6?"#ff985379":"#ed531b89"],
        [1,night?"#352d58":time===6?"#ffe2ae":"#ff9f66"]]);
    }else{
      c.globalCompositeOperation="soft-light";
      gradient(c,0,H,[[0,"#1268b7"],[.74,"#348dda"],[1,"#75d4ff"]]);
      c.globalCompositeOperation="screen";
      gradient(c,0,H,[[0,"#0000"],[.85,"#0000"],[1,"#ace7f2bd"]]);
    }
    if(night){
      const rand=seeded(4428);
      for(let i=0;i<2300;i++){
        c.fillStyle=i%6?"#e0f6ff95":"#fff5cfd0";const r=.45+rand()*1.6;
        c.fillRect(rand()*W,rand()*(H-215),r,r);
      }
    }
    if(time!==12)for(let i=-1;i<=1;i++){
      const x=sun+i*W,y=H-(night?437:time===18?208:219);
      glow(c,x,y,night?182:542,night?"#749aff":"#ffb85a");
      glow(c,x,y,night?65:135,night?"#cedeec":"#ffedbc");
      c.fillStyle=night?"#f6fbff":"#fffce2";
      c.beginPath();c.arc(x,y,night?19:24,0,tau);c.fill();
    }
    c.restore();
  }

  // The upper 384 rows of each strip store relief lighting. The lower 192
  // rows hold half-resolution radial depth for atmospheric perspective.
  function mountains(c,id,time){
    const s=surface(W,slab*1.5);
    const row=id<8?cityIds.indexOf(id):id-8;
    s.drawImage(id<8?vista.districts:vista.relief,0,row*slab*1.5,W,slab*1.5,0,0,W,slab*1.5);
    const relief=s.getImageData(0,0,W,slab*1.5).data;
    const plate=c.getImageData(0,H-ridge,W,ridge),pixels=plate.data;
    const [shade,sunlight,mist]={
      6:[[33,58,78],[134,144,110],[255,209,181]],
      12:[[19,63,79],[114,154,85],[179,213,231]],
      18:[[43,42,76],[173,109,78],[244,152,125]],
      21:[[12,23,48],[36,65,89],[71,87,143]]
    }[time];
    // Lookup by luminance and optical distance, outside the per-frame path.
    const lut=new Uint8ClampedArray(256*256*3);
    for(let l=0;l<256;l++)for(let d=0;d<256;d++){
      const fog=Math.min(.95,.11+d/282);
      for(let k=0;k<3;k++){
        const tone=shade[k]+(sunlight[k]-shade[k])*Math.max(0,l-44)/190;
        lut[(d*256+l)*3+k]=tone+(mist[k]-tone)*fog;
      }
    }
    for(let y=0;y<ridge;y++)for(let x=0;x<W;x++){
      const i=(y*W+x)*4,l=relief[i];
      if(l<21)continue;
      const d=relief[((slab+(y>>1))*W+(x>>1))*4];
      const j=(Math.min(255,d+Math.max(0,y-ridge+55))*256+l)*3;
      const a=Math.min(1,(l-21)/16);
      for(let k=0;k<3;k++)pixels[i+k]+=(lut[j+k]-pixels[i+k])*a;
    }
    c.putImageData(plate,0,H-ridge);
  }

  // Districts visible above the 3D podiums. Clusters have a shared floor
  // height, changing curtain-wall spacing, shadow sides and setbacks.
  function skyline(c,id,lighting){
    const {time,lamps}=lighting,rand=seeded(9210+id);
    const palette={
      6:["#b79da1","#897f91","#6b7589","#454962","#f6c89c"],
      12:["#a3bfce","#789bad","#58829a","#305977","#f5edda"],
      18:["#bd8384","#90687b","#675778","#333656","#ffc786"],
      21:["#484c74","#333a63","#1e3257","#0d1b40","#adbbe1"]
    }[time];
    for(let layer=0;layer<2;layer++){
      const c2=surface(W,310);
      for(let x=0;x<W;){
        const angle=x/unit;
        const density=id===6?.37+.19*Math.cos(5*angle):id===1?.44+.16*Math.sin(4*angle):
          id<8?.89+.1*Math.cos(5*angle):id===11?.88+.12*Math.cos(6*angle):
          id===8?.55-.4*Math.sin(angle):
          id===12?.59+.26*Math.cos(angle*3):id===9?.28-.22*Math.sin(angle):.25-.48*Math.cos(angle);
        const count=3+Math.floor(rand()*6),size=(3+rand()*2.5)*(1+layer*.57);
        const wide=size*(3+rand()*2.8),baseSize=16+(74+rand()*116)*density;
        const gap=17+rand()*52;
        if(density<.13||rand()>density+.17){x+=gap;continue;}
        for(let j=0;j<count;j++){
          const width=Math.round(wide*(.76+rand()*.44));
          const height=Math.round(baseSize*(.62+rand()*.64));
          const y=310-height,side=Math.round(width*(.2+rand()*.32)),step=Math.floor(size);
          const color=palette[layer+Math.floor(rand()*2)];
          for(const X of [Math.round(x),Math.round(x)-W]){
            if(X+width<0)continue;
            c2.fillStyle=color;c2.fillRect(X,y,width,height);
            c2.fillStyle=palette[2+layer];c2.fillRect(X+width-side,y,side,height);
            c2.fillStyle=palette[1+layer];c2.fillRect(X+width*.23,y-step*1.4,width*.53,step*1.4);
            c2.fillStyle=palette[4];c2.fillRect(X,y,width-side,1);
            for(let k=y+3;k<310;k+=step){
              c2.fillStyle="#0b19384e";c2.fillRect(X,k,width,step*.46);
              if(lamps)for(let n=1;n<width-2;n+=step){
                if(rand()<lamps*.26){
                  c2.fillStyle=rand()<.67?"#ffdb9ead":"#b9eaff91";
                  c2.fillRect(X+n,k,step*.61,step*.42);
                }
              }
            }
            for(let n=2;n<width;n+=step*1.12){
              c2.fillStyle=n>width-side?"#14213a52":"#ffe6c12f";c2.fillRect(X+n,y,1.15,height);
            }
          }
          x+=width*(1+rand()*.27);
        }
        x+=gap;
      }
      c.globalAlpha=layer?.82:.58;c.drawImage(c2.canvas,0,H-310);c.globalAlpha=1;
    }
  }

  function lower(c,id,lighting,sun){
    const {time,land}=lighting;
    if(id<8){
      // An unlit building base behind the modelled streets. The only harbour
      // reflection in this chapter is on the world-space pier plane.
      c.save();c.beginPath();c.rect(0,H,W,below);c.clip();
      gradient(c,H,H+below,[[0,time===12?"#52687b":"#242c45"],[.2,"#152436"],[1,"#0b1928"]]);
      c.restore();
      const rand=seeded(480+id);
      for(let x=0;x<W;x+=12){
        const h=5+rand()*21;
        c.fillStyle=time===12?"#47667c":time===18?"#584f66":"#1a273d";
        c.fillRect(x,H-h,12,50+h);
        if(lighting.lamps&&rand()>.46){
          c.fillStyle=rand()>.5?"#ffc478":"#7fc2ef";c.fillRect(x+3,H-h+4,6,2);
        }
      }
      return;
    }
    if(id!==10){
      c.save();c.beginPath();c.rect(0,H,W,below);c.clip();
      gradient(c,H,H+below,[[0,lighting.ridges[1]],[.06,land],[1,"#13263a"]]);c.restore();
      const rand=seeded(558+id);
      // Overlapping wooded slopes bridge the backs of the 3D terraces and
      // the bases of the distant blocks, including across due north.
      for(let j=0;j<3;j++){
        c.fillStyle=j===0?lighting.ridges[1]:j===1?land:"#112736";
        for(let x=0;x<W;x+=2){
          const a=x/unit;
          const y=H-25+37*j+15*Math.sin(a*9+j)+11*Math.cos(a*21-j)-rand()*8;
          c.fillRect(x,y,2,90);
        }
      }
      return;
    }
    const [near,far,shine]={
      6:[[24,71,91],[144,166,175],[255,218,161]],
      12:[[9,89,112],[100,170,201],[242,254,255]],
      18:[[34,51,84],[168,115,132],[255,191,117]],
      21:[[9,28,51],[41,61,99],[152,184,239]]
    }[time];
    const rand=seeded(1007),sea=c.createImageData(W,below);
    const coast=c.getImageData(0,H-512,W,512).data;
    const waves=Float32Array.from({length:256*512},()=>rand()-.5);
    function ripple(x,y){
      const ix=x|0,iy=y|0,u=x-ix,v=y-iy,i=(iy&255)*512,j=((iy+1)&255)*512,a=ix&511,b=(ix+1)&511;
      return (waves[i+a]*(1-u)+waves[i+b]*u)*(1-v)+(waves[j+a]*(1-u)+waves[j+b]*u)*v;
    }
    // The horizon is shared with the sky. Increasing wavelength and shorter
    // reflections toward the eye mimic foreshortening on the water plane.
    const spec=Float32Array.from({length:W},(_,x)=>Math.pow(.5+.5*Math.cos((x-sun)/unit),62));
    for(let y=0;y<below;y++){
      const dist=78/(78+y),mirror=.46*dist,amp=Math.min(1,(y+2)/37);
      const yy=316*Math.log(1+y/113),f=2*512/W;
      for(let x=0;x<W;x++){
        const wave=ripple(x*f,yy)*.48+ripple(x*f*.5,yy*.7)*.74+ripple(x*512/W,yy*.13)*.39;
        const fade=Math.min(1,(below-y-1)/160);
        const intensity=(wave*42+(rand()-.5)*6)*amp*fade;
        const ry=Math.min(511,Math.floor(Math.abs(y*.91+wave*(6+y*.34))));
        const m=((511-ry)*W+x)*4,k=(y*W+x)*4;
        const light=amp*fade*(spec[x]*(.34+Math.max(0,wave+.13)*1.52)+Math.max(0,wave-.49)*2.3);
        for(let i=0;i<3;i++){
          const base=near[i]+(far[i]-near[i])*dist;
          sea.data[k+i]=base+(coast[m+i]-base)*mirror*fade+intensity*(time===21?.29:1)+light*shine[i];
        }
        sea.data[k+3]=255;
      }
    }
    c.putImageData(sea,0,H);
  }
  function bake(id,lighting){
    const c=surface(W,H+below);
    const sun=Math.round((Math.atan2(lighting.from[0],-lighting.from[2])+tau)*unit)%W;
    if(id===4){
      // Even when clipping through the outer platform, stay inside the station.
      gradient(c,0,H+below,[[0,"#101725"],[.55,"#203544"],[.66,"#385975"],[.74,"#142435"],[1,"#0d1524"]]);
    }else{
      if(available(id)){
        clouds(c,lighting,sun);
        mountains(c,id,lighting.time);
      }else{
        // Preserve the same spherical projection while local images decode.
        const [a,b,d]=lighting.sky;
        gradient(c,0,H,[[0,a],[.79,b],[1,d]]);
      }
      skyline(c,id,lighting);
      if(lighting.tour){
        // From high above the campus the terrain meets a long, hazy
        // horizon. The ground below is part of the model.
        const hex="#"+lighting.haze.toString(16).padStart(6,"0");
        c.save();c.beginPath();c.rect(0,H-190,W,190+below);c.clip();
        gradient(c,H-190,H+below,[[0,hex+"00"],[.20,hex],[1,hex]]);c.restore();
      }else lower(c,id,lighting,sun);
    }
    const low=surface(1024,512);
    low.drawImage(c.canvas,0,H,W,below,0,0,1024,512);
    return {panorama:{width:W,height:H+below,skyRows:H,
      pixels:c.getImageData(0,0,W,H+below).data,lights:[]},water:low.canvas};
  }

  // In WebGL, sample the same buffer directly on the GPU. The seam of
  // SphereGeometry is at north and longitude increases clockwise in game.
  // DataTexture row zero is the top of the sky (no unpack flip).
  function dome(panorama){
    const T=THREE,geo=new T.SphereGeometry(40,144,80,-Math.PI/2);
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,1-uv.getX(i),(1-uv.getY(i))*W*.5/panorama.height);
    }
    const bytes=new Uint8Array(panorama.pixels.buffer);
    const map=new T.DataTexture(bytes,W,panorama.height);
    map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
    map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
      map,side:T.BackSide,depthWrite:false,fog:false,toneMapped:false
    }));
    mesh.renderOrder=-1000;mesh.frustumCulled=false;
    mesh.name="hong-kong-sky";return mesh;
  }

  // Interpolate unit-sphere coordinates over small tiles. At a pole or the
  // longitude wrap the azimuth is unwrapped locally, never across the image.
  function project(weather,yaw,pitch,cx,cy,f){
    const {back:c,panorama}=weather,{width:w,height:h}=c.canvas;
    const scale=w/weather.w,focus=f*scale;
    cx*=scale;cy*=scale;
    let frame=weather.skyPixels;
    if(!frame||frame.width!==w||frame.height!==h)weather.skyPixels=frame=c.createImageData(w,h);
    const src=new Uint32Array(panorama.pixels.buffer),out=new Uint32Array(frame.data.buffer);
    const sn=Math.sin(pitch),cs=Math.cos(pitch),step=12,columns=Math.ceil(w/step);
    let top=new Float64Array(2*columns+2),bottom=new Float64Array(top.length);
    function row(target,y){
      const v=(cy-y-.5)/focus,z=cs+v*sn,up=v*cs-sn;
      for(let i=0;i<=columns;i++){
        const x=(i*step+.5-cx)/focus;
        target[i*2]=(yaw+Math.atan2(x,z))*unit+W;
        target[i*2+1]=H-unit*Math.atan2(up,Math.sqrt(x*x+z*z));
      }
    }
    const wrap=d=>d>W*.5?d-W:d< -W*.5?d+W:d;
    row(top,0);
    for(let y=0;y<h;y+=step){
      row(bottom,y+step);
      for(let j=0;j<columns;j++){
        const k=j*2,du=wrap(bottom[k]-top[k])/step,dv=(bottom[k+1]-top[k+1])/step;
        const du2=wrap(bottom[k+2]-top[k+2])/step,dv2=(bottom[k+3]-top[k+3])/step;
        const left=j*step,right=Math.min(w,left+step),rows=Math.min(h-y,step);
        for(let dy=0;dy<rows;dy++){
          let u=top[k]+dy*du,v=top[k+1]+dy*dv;
          const dx=wrap(top[k+2]+dy*du2-u)/step,sy=(top[k+3]+dy*dv2-v)/step;
          const base=(y+dy)*w;
          for(let x=left;x<right;x++,u+=dx,v+=sy){
            let ix=u>=W?u-W:u<0?u+W:u;
            if(ix>=W)ix-=W;
            out[base+x]=src[Math.min(H+below-1,Math.max(0,v|0))*W+(ix|0)];
          }
        }
      }
      const tmp=bottom;bottom=top;top=tmp;
    }
    c.putImageData(frame,0,0);
  }
  globalThis.EchoVista=vista;
})();
