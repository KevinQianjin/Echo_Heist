/* Distant quays, weather and night lighting around the transfer depot. */
(() => {
  "use strict";
  const T=THREE;
  // A visual preference only. The simulation, tapes and proofs never read wall time.
  const periods={
    6:{sky:["#465799","#efa698","#ffebbd"],ridges:["#9b8396","#506478"],land:"#3d6062",
      sun:0xffce95,skyLight:0xffefef,rim:0xb2ceff,power:1.86,ambient:1.5,from:[19,12,-11],tint:[1.04,.92,.88],lamps:.46},
    12:{sky:["#195fa9","#6abce7","#e1f8ff"],ridges:["#74a7ba","#487e8c"],land:"#3c766b",
      sun:0xfff1d6,skyLight:0xe0f3ff,rim:0x88c9e8,power:2.2,ambient:1.65,from:[-9,25,11],tint:[1,1,1],lamps:0},
    18:{sky:["#313568","#d0667f","#ffcf83"],ridges:["#895777","#483e63"],land:"#473c50",
      sun:0xffaa66,skyLight:0xffe1ef,rim:0xa8a1ff,power:2.04,ambient:1.33,from:[-18,12,13],tint:[1.06,.82,.76],lamps:.86},
    21:{sky:["#050f2c","#172b60","#576aa7"],ridges:["#283965","#1c294c"],land:"#152440",
      sun:0x9bbdff,skyLight:0x9ebaff,rim:0x63afff,power:1.29,ambient:1.06,from:[-9,19,-15],tint:[.58,.72,.98],lamps:1}
  };
  function campusLighting(id,hour){
    if(id<8||id>12)return null;
    const time=[6,12,18,21].includes(hour)?hour:[18,6,12,18,21][id-8];
    const haze={6:0xc19f9b,12:0x9ac6d9,18:0xb27a80,21:0x38476e}[time];
    return {time,haze,...periods[time]};
  }
  function seeded(seed){
    return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  }
  function surface(w,h){
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    return canvas.getContext("2d");
  }
  function glow(c,x,y,r,color){
    const gradient=c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color+"d0");gradient.addColorStop(.12,color+"62");
    gradient.addColorStop(.45,color+"1f");gradient.addColorStop(1,color+"00");
    c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function line(c,x,y,xx,yy,size,color){
    c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.lineWidth=size;c.strokeStyle=color;c.stroke();
  }
  function gradient(c,top,bottom,values){
    const g=c.createLinearGradient(0,top,0,bottom);
    values.forEach(([position,color])=>g.addColorStop(position,color));
    c.fillStyle=g;c.fillRect(0,top,c.canvas.width,bottom-top);
  }
  // Cylindrical horizon. Layers are baked once and sampled at the current camera bearing.
  function skyline(){
    const w=5632,h=668,c=surface(w,h),rand=seeded(707);
    gradient(c,0,h,[[0,"#061626"],[.52,"#132f4a"],[.82,"#40617a"],[1,"#8198a1"]]);
    // Low rain clouds, using several octaves of filtered luminance noise.
    for(const size of [16,40,86,164]){
      const layer=surface(size*5,size/2),pixels=layer.createImageData(size*5,size/2);
      for(let i=0;i<pixels.data.length;i+=4){
        const value=rand()*200;
        pixels.data[i]=value*.68;pixels.data[i+1]=value*.87;pixels.data[i+2]=value;pixels.data[i+3]=255;
      }
      layer.putImageData(pixels,0,0);
      c.globalAlpha=.18;c.globalCompositeOperation="overlay";c.drawImage(layer.canvas,0,0,w,h);
    }
    c.globalAlpha=1;c.globalCompositeOperation="source-over";
    for(let x=0;x<w;x+=130+rand()*300)glow(c,x,h,180+rand()*290,rand()>.55?"#ffaf6d":"#87ceea");
    const lights=[];
    function lamp(x,y,r,color){
      glow(c,x,y,r,color);c.fillStyle="#fff1cf";c.fillRect(x-1,y-1,2,2);
      lights.push({x,y,color});
    }
    for(let i=0;i<3;i++){
      for(let x=-2;x<w;){
        const ww=9+rand()*45,hh=18+rand()*(3-i)*37;
        const yy=h-hh;
        c.fillStyle=["#466377","#385162","#233b4b"][i];c.fillRect(x,yy,ww,hh);
        if(rand()<.26)line(c,x+ww*.4,yy,x+ww*.4,yy-25-rand()*38,2,c.fillStyle);
        for(let y=yy+5;y<h-2;y+=7)for(let wx=x+4;wx<x+ww-4;wx+=6){
          if(rand()<.69)continue;
          c.fillStyle=rand()<.68?"#93b2ba":"#eacc97";c.globalAlpha=.18+rand()*.63;
          c.fillRect(wx,y,1+rand()*2,1.7);
        }
        c.globalAlpha=1;x+=ww+rand()*12;
      }
      if(i<2)gradient(c,h-159,h,[[0,"#58718200"],[1,"#71909c87"]]);
    }
    function crane(x,s,flip){
      c.save();c.translate(x,h);c.scale(s*flip,s);
      const steel="#162a3a",edge="#345060";
      for(const sign of [-1,1]){
        line(c,sign*55,0,sign*28,-139,10,steel);
        line(c,sign*30,-136,sign*15,-251,6,steel);
        line(c,sign*47,-21,-sign*26,-117,3,steel);
        line(c,sign*15,-250,sign*148,-150,2,steel);
        line(c,sign*15,-250,sign*81,-151,1,steel);
      }
      for(const y of [-152,-132]){
        line(c,-158,y,201,y,6,steel);line(c,-158,y-4,201,y-4,1,edge);
      }
      for(let i=-155;i<194;i+=15)line(c,i,-152,i+10,-132,3,steel);
      line(c,-14,-250,14,-250,7,steel);
      line(c,10,-250,196,-150,2,steel);
      for(const d of [0,16])line(c,104+d,-136,104+d,-57,1.7,steel);
      c.fillStyle=steel;c.fillRect(93,-60,38,6);c.fillRect(-112,-134,33,23);c.fillRect(85,-134,46,9);
      c.fillStyle="#d69d67";c.fillRect(-110,-131,27,4);
      c.restore();
      lamp(x-14*s*flip,h-252*s,15,"#ff604a");lamp(x+179*s*flip,h-144*s,9,"#ff794b");
      lamp(x-96*s*flip,h-129*s,25,"#ffc57c");
    }
    for(const [x,s,flip] of [[280,.95,1],[690,.59,-1],[1040,1.18,1],[1630,.69,1],[1950,.85,-1],[2700,.96,1],[3070,.78,1],[3930,1,-1],[4640,.77,-1],[5110,.56,1]])crane(x,s,flip);
    for(let x=0;x<w;x+=8+rand()*25){
      const y=h-8-rand()*18;
      if(rand()<.21)line(c,x,h,x,y-25,2,"#263945");
      lamp(x,y,5+rand()*16,rand()<.62?"#ffc372":"#bde6ff");
    }
    c.fillStyle="#142833";c.fillRect(0,h-6,w,6);
    return {pixels:c.getImageData(0,0,w,h).data,width:w,height:h,lights};
  }
  function sea(){
    const c=surface(1536,768),rand=seeded(303);
    gradient(c,0,768,[[0,"#335468"],[.22,"#163446"],[.65,"#0d2436"],[1,"#081b2a"]]);
    for(let i=0;i<33000;i++){
      const x=rand()*1536,y=rand()*768,depth=.24+y/400;
      c.fillStyle=rand()<.54?"#07121f5e":"#6298af26";
      c.fillRect(x,y,(2+rand()*28)*depth,depth*(.5+rand()));
    }
    return c.canvas;
  }
  let cached;
  class HarborWeather {
    constructor(backdrop,rain,id=7,lighting=campusLighting(id)){
      this.back=backdrop.getContext("2d");this.front=rain.getContext("2d");
      this.lighting=lighting;
      this.id=id;
      this.bakeSky();
      this.reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
      this.projected=new T.Vector3();
      const random=seeded(77);
      this.drops=Array.from({length:360},()=>[random(),random(),random()]);
    }
    bakeSky(){
      const {id,lighting}=this;
      this.hasRidges=id===6||!!globalThis.EchoHills?.ready;
      this.campusReady=!!globalThis.EchoHills?.hasCampus?.(id);
      const key=id+"/"+lighting?.time+"/"+this.hasRidges+"/"+this.campusReady;
      if(cached?.key!==key)cached={key,...(id===6?{panorama:skyline(),water:sea()}:EchoStations.horizon(id,lighting))};
      this.panorama=cached.panorama;this.water=cached.water;this.lastSky=null;
    }
    dispose(){
      if(!this.dome)return;
      this.dome.removeFromParent();
      this.dome.geometry.dispose();this.dome.material.map.dispose();this.dome.material.dispose();
      this.dome=null;
    }
    reflectionMap(){
      const {panorama,water}=this;
      // The visor, painted steel and puddles sample the same docks as the horizon.
      const w=1024,h=512,c=surface(w,h),img=c.createImageData(w,h);
      const unit=panorama.width/(2*Math.PI);
      for(let y=0;y<h/2;y++){
        const altitude=(.5-y/h)*Math.PI;
        const row=panorama.campus?Math.max(0,Math.floor(panorama.skyRows-1-altitude*unit)):
          Math.max(0,Math.floor(panorama.height-1-Math.tan(altitude)*unit));
        for(let x=0;x<w;x++){
          const col=Math.floor(((x/w+.75)%1)*panorama.width);
          const source=(row*panorama.width+col)*4,k=(y*w+x)*4;
          for(let channel=0;channel<3;channel++)img.data[k+channel]=panorama.pixels[source+channel];
          img.data[k+3]=255;
        }
      }
      c.putImageData(img,0,0);
      c.drawImage(water,0,h/2,w,h/2);
      const texture=new T.CanvasTexture(c.canvas);
      texture.colorSpace=T.SRGBColorSpace;texture.mapping=T.EquirectangularReflectionMapping;
      return texture;
    }
    resize(w,h,cpu=false){
      this.w=w;this.h=h;this.lastSky=null;
      for(const c of [this.back,this.front]){
        const scale=Math.min(devicePixelRatio||1,1.35,(cpu&&c===this.back?960:1800)/w);
        c.canvas.width=Math.round(w*scale);c.canvas.height=Math.round(h*scale);
        c.setTransform(scale,0,0,scale,0,0);
      }
    }
    horizon(view,time){
      if(!this.hasRidges&&globalThis.EchoHills?.ready||!this.campusReady&&globalThis.EchoHills?.hasCampus?.(this.id)){
        this.bakeSky();
        if(view.scene?.environment){
          view.scene.environment.dispose();
          view.scene.environment=this.reflectionMap();
        }
      }
      const {panorama,water}=this;
      const {camera}=view,{w,h}=this,c=this.back;
      if(this.dome)this.dome.visible=!!camera.isPerspectiveCamera;
      if(!camera.isPerspectiveCamera){
        if(this.lastSky==="plan")return;
        this.lastSky="plan";c.drawImage(water,0,0,w,h);
        const light=c.createLinearGradient(0,0,w,0);
        light.addColorStop(0,"#07111cef");light.addColorStop(.31,"#0b1b2780");light.addColorStop(1,"#0b1c2966");
        c.fillStyle=light;c.fillRect(0,0,w,h);return;
      }
      if(panorama.campus&&view.gpu?.capabilities.isWebGL2&&view.gpu.capabilities.maxTextureSize>=panorama.width){
        if(!this.dome){
          this.dome=EchoVista.dome(panorama);view.scene.add(this.dome);
        }
        this.dome.position.copy(camera.position);
        this.lastSky="dome";return;
      }
      const {yaw,centerX,centerY}=view.arena?{
        yaw:Math.atan2(-camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]),centerX:w/2,centerY:h/2
      }:view.follow,eye=camera.position;
      const pitch=Math.asin(camera.matrixWorld.elements[9]);
      const heading=panorama.campus?Math.atan2(-camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]):yaw;
      const key=[heading,pitch,panorama.campus?0:eye.y/15,camera.fov,centerX,centerY].map(x=>x.toFixed(4)).join("/");
      const fresh=key!==this.lastSky;
      const drift=this.reduced||this.id===4?0:Math.floor(time*12);
      if(!fresh&&drift===this.lastDrift)return;
      this.lastDrift=drift;this.lastSky=key;
      const f=camera.projectionMatrix.elements[5]*h/2;
      if(panorama.campus){
        if(fresh)EchoVista.project(this,heading,pitch,centerX,centerY,f);
        return;
      }
      const horizon=centerY-f*Math.tan(pitch)+f*eye.y/95;
      const unit=panorama.width/(Math.PI*2);
      // Sample the panorama in camera space. The two-dimensional horizon moves with the lens,
      // while the nearby racks and towers are true meshes with parallax.
      if(horizon>0){
        const scale=c.canvas.width/w,width=c.canvas.width,skyEnd=Math.ceil(horizon*scale),rows=Math.min(c.canvas.height,skyEnd);
        if(!this.skyPixels||this.skyPixels.width!==width||this.skyPixels.height<rows){
          this.skyPixels=c.createImageData(width,c.canvas.height);
        }
        if(fresh){
          // Reproject only when the camera changes. A packed copy costs one store per pixel.
          const colors=new Uint32Array(this.skyPixels.data.buffer);
          const source=new Uint32Array(panorama.pixels.buffer);
          for(let x=0;x<width;x++){
            const angle=Math.atan((x/scale-centerX)/f);
            const sx=Math.floor(((yaw+angle)*unit%panorama.width+panorama.width)%panorama.width);
            const step=unit*Math.cos(angle)/(f*scale);
            for(let y=0;y<rows;y++){
              const sy=Math.max(0,Math.floor(panorama.height-1-(skyEnd-1-y)*step));
              colors[y*width+x]=source[sy*panorama.width+sx];
            }
          }
        }
        c.putImageData(this.skyPixels,0,0,0,0,width,rows);
        if(this.id!==4){
          // The night light show and wind follow the bearing even while orbiting.
          const seconds=drift/12;
          c.save();c.globalCompositeOperation="lighter";
          for(let i=0;i<9;i++){
            const az=i*2*Math.PI/9-yaw,day=this.id<=2||this.lighting?.time===12;
            if(Math.cos(az)<.35)continue;
            const x=centerX+Math.tan(az)*f;
            if(this.id===5||this.id===7){
              const y=horizon-.19*f;
              const beam=c.createLinearGradient(0,y,0,y-f*.46);
              beam.addColorStop(0,i%2?"#44b6ff62":"#b46afa5e");beam.addColorStop(1,"#408dff00");
              c.fillStyle=beam;
              const end=x+f*.38*Math.sin(seconds*.43+i*4.2);
              c.beginPath();c.moveTo(x,y);c.lineTo(end-22,y-f*.46);c.lineTo(end+22,y-f*.46);c.fill();
            }
            const dx=centerX+Math.tan(az+.058*Math.sin(seconds*.13+i))*f;
            c.save();c.translate(dx,horizon-f*(.41+.12*Math.sin(i*37)));
            c.scale(1,.22);c.globalAlpha=day?.37:.11;
            glow(c,0,0,f*.52,day?"#fff8eb":"#839bd9");c.restore();
          }
          c.restore();
        }
      }
      const y0=Math.max(-h,horizon);
      if(y0<h)c.drawImage(water,0,y0,w,h-y0);
      if(this.id!==7&&this.id!==6&&this.id!==5)return;
      const rand=seeded(905);
      for(const lamp of panorama.lights){
        const da=lamp.x/unit-yaw;
        if(Math.cos(da)<=0)continue;
        const x=centerX+Math.tan(da)*f;
        if(x<0||x>w)continue;
        const fade=f*(.01+rand()*.15)*(1+.13*Math.sin(drift*.29+lamp.x));
        c.fillStyle=lamp.color;
        for(let j=0;j<18;j++){
          const t=rand(),y=horizon+fade*t;
          c.globalAlpha=(1-t)*.43;
          c.fillRect(x+(rand()-.66)*(4+30*t),y,rand()*14+2,.6+rand()*1.5);
        }
      }
      c.globalAlpha=1;
    }
    draw(view,time){
      this.horizon(view,time);
      const c=this.front,{w,h}=this,camera=view.camera;
      c.clearRect(0,0,w,h);
      c.globalCompositeOperation="lighter";
      for(const lamp of view.model.lamps){
        if((lamp.fixture&&!lamp.fixture.visible)||(lamp.owner&&!lamp.owner.visible)||(lamp.arena&&!view.arena))continue;
        if(!lamp.radius)continue;
        const p=this.projected.copy(lamp.position).project(camera);
        if(p.z>1||p.z< -1||Math.abs(p.x)>1.12||Math.abs(p.y)>1.12)continue;
        const s=camera.isPerspectiveCamera?h/(1+lamp.position.distanceTo(camera.position)):h/23;
        const radius=Math.min(h*.16,s*lamp.radius);
        glow(c,(p.x+1)*w/2,(1-p.y)*h/2,radius,lamp.color);
      }
      c.globalCompositeOperation="source-over";
      if(this.reduced)return;
      if(this.id!==7&&this.id!==5){EchoStations.particles(c,this.id,this.drops,w,h,time);return;}
      if(!view.arena&&view.game.status==="rewinding")time-=2*(.48-view.game.transition);
      const count=Math.min(this.drops.length,Math.round(w*h/(this.id===7?5500:1600)));
      for(let i=0;i<count;i++){
        const [a,b,z]=this.drops[i],t=time*(.73+z*.69);
        const x=((a-.09*t)%1+1)%1*w,y=(b+t)%1*(h+23)-20;
        const length=(4+z*12)*Math.min(1,h/490);
        line(c,x,y,x-length*.16,y+length,.47+z*.58,z>.7?"#b6e0fb50":"#9fcded2c");
      }
    }
  }
  globalThis.HarborWeather=HarborWeather;
  globalThis.DepotArt={seeded,surface,glow,line,gradient,campusLighting};
})();
