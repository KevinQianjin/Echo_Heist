/* Sky projection, weather and local lighting across the Hong Kong missions. */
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
  // The city story has a fixed time for each district. Give the shaded
  // side of the player enough fill light to keep controls legible at night.
  function cityLighting(id){
    const time=[0,12,18,21,12,21,18,21][id];
    if(!time)return null;
    const base=periods[time],night=time===21;
    return {...base,time,district:id,lamps:id===4?1:base.lamps,
      from:id===4?[-4,27,7]:id===6?[9,17,13]:base.from,
      tint:night?[.84,.91,1]:time===18?[1,.91,.87]:[1,1,1],
      haze:[0,0xb1cddd,0xc4968a,0x523854,0x486780,0x314369,0x866887,0x24375d][id],
      ambient:night?1.68:base.ambient,power:night?1.7:base.power};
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
  let cached;
  class HarborWeather {
    constructor(backdrop,rain,id=7,lighting=campusLighting(id)||cityLighting(id)){
      this.back=backdrop.getContext("2d");this.front=rain.getContext("2d");
      this.lighting=lighting||cityLighting(id);
      this.id=id;
      this.bakeSky();
      this.reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
      this.projected=new T.Vector3();
      const random=seeded(77);
      this.drops=Array.from({length:360},()=>[random(),random(),random()]);
    }
    bakeSky(){
      const {id,lighting}=this;
      this.loaded=EchoVista.available(id);
      const key=id+"/"+lighting.time+"/"+this.loaded+(lighting.tour?"/walk":"");
      if(cached?.key!==key)cached={key,...EchoVista.bake(id,lighting)};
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
        const row=Math.max(0,Math.floor(panorama.skyRows-1-altitude*unit));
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
    horizon(view){
      if(!this.loaded&&EchoVista.available(this.id)){
        this.dispose();this.bakeSky();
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
      if(view.gpu?.capabilities.isWebGL2&&view.gpu.capabilities.maxTextureSize>=panorama.width){
        if(!this.dome){
          this.dome=EchoVista.dome(panorama);view.scene.add(this.dome);
        }
        this.dome.position.copy(camera.position);
        this.lastSky="dome";return;
      }
      // Use the actual projection including the off-centre follow camera.
      // No screen-space water, time offsets or height-dependent stretching.
      const matrix=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;
      const heading=Math.atan2(-matrix[8],matrix[10]),pitch=Math.asin(matrix[9]);
      const centerX=(1-p[8])*w/2,centerY=(1+p[9])*h/2,f=p[5]*h/2;
      const key=[heading,pitch,centerX,centerY,f].map(x=>x.toFixed(5)).join("/");
      if(key===this.lastSky)return;
      this.lastSky=key;
      EchoVista.project(this,heading,pitch,centerX,centerY,f);
    }
    draw(view,time){
      this.horizon(view);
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
  globalThis.DepotArt={seeded,surface,glow,line,gradient,campusLighting,cityLighting};
})();
