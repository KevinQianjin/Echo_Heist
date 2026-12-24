(() => {
  "use strict";
  const T=THREE;
  function batchStatic(root) {
    root.updateMatrixWorld(true);
    const bins=new Map(),zeroUV=new T.Vector2(),v=new T.Vector3(),normal=new T.Vector3(),nm=new T.Matrix3();
    root.traverse(node=>{
      if(!node.isMesh)return;
      const mat=node.material,id=mat.uuid;
      if(!bins.has(id))bins.set(id,{mat,pos:[],norm:[],uv:[],cast:node.castShadow});
      const bin=bins.get(id),geo=node.geometry,p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;
      const index=geo.index?.array,length=index?index.length:p.count;
      nm.getNormalMatrix(node.matrixWorld);
      for(let j=0;j<length;j++){
        const i=index?index[j]:j;
        v.fromBufferAttribute(p,i).applyMatrix4(node.matrixWorld);bin.pos.push(v.x,v.y,v.z);
        normal.fromBufferAttribute(n,i).applyNormalMatrix(nm);bin.norm.push(normal.x,normal.y,normal.z);
        if(uv)zeroUV.fromBufferAttribute(uv,i);else zeroUV.set(0,0);
        bin.uv.push(zeroUV.x,zeroUV.y);
      }
    });
    const out=new T.Group();
    for(const b of bins.values()){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(b.pos,3));g.setAttribute("normal",new T.Float32BufferAttribute(b.norm,3));g.setAttribute("uv",new T.Float32BufferAttribute(b.uv,2));
      const o=new T.Mesh(g,b.mat);o.castShadow=b.cast;o.receiveShadow=true;out.add(o);
    }
    return out;
  }
  function districtMeshes(root){
    const set=root.getObjectByName("district-set");
    if(set){
      const batch=batchStatic(set);
      for(const o of batch.children)o.receiveShadow=false;
      set.parent.add(batch);set.removeFromParent();
    }
  }
  class WarehouseView {
    static portrait(canvas,id){
      const {fixed,live}=buildWarehouse(null,id);
      const renderer=new SoftwareView(canvas,fixed,live);
      const margin=id==="mint"?1.21:1;
      const camera=new T.OrthographicCamera(-.74*margin,.74*margin,1.07*margin,-1.07*margin,.1,12);
      camera.position.set(0,1.28,5);camera.lookAt(0,.91,0);camera.updateMatrixWorld();
      renderer.resize(196,282);renderer.draw(camera);
    }
    constructor(game,mode="follow",avatar="courier",hour){
      this.game=game;this.stage=document.querySelector("#stage");this.canvas=document.querySelector("#world");
      this.guide=document.querySelector("#route-guide");this.guideCtx=this.guide.getContext("2d");
      this.you=document.querySelector("#you");this.clock=0;
      this.avatar=avatar;
      this.campusHour=hour;
      this.model=buildWarehouse(game.level,avatar,hour);this.scene=new T.Scene();
      this.follow=new FollowCamera();
      this.overview=new T.OrthographicCamera(-15,15,10,-10,.1,130);
      this.right=new T.Vector3();
      this.ray=new T.Raycaster();this.point=new T.Vector3();this.plane=new T.Plane(new T.Vector3(0,1,0),0);
      this.fixed=this.model.fixed;this.live=this.model.live;
      this.follow.setWalls(this.fixed,game.level.id);
      try {
        const opts={antialias:true,alpha:true,powerPreference:"high-performance",premultipliedAlpha:true};
        const gl=this.canvas.getContext("webgl2",opts)||this.canvas.getContext("webgl",opts);
        if(!gl)throw new Error("Software rendering required");
        const debug=gl.getExtension("WEBGL_debug_renderer_info");
        if(debug && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))throw new Error("CPU projection selected");
        this.gpu=new T.WebGLRenderer({canvas:this.canvas,context:gl,...opts});
        this.gpu.setClearColor(0x000000,0);this.gpu.outputColorSpace=T.SRGBColorSpace;
        this.gpu.shadowMap.enabled=true;this.gpu.shadowMap.type=T.PCFSoftShadowMap;
        this.gpu.shadowMap.autoUpdate=false;this.gpu.shadowMap.needsUpdate=true;
        districtMeshes(this.live);this.staticBatch=batchStatic(this.fixed);this.scene.add(this.staticBatch,this.live);
        this.daylight=new T.Group();this.scene.add(this.daylight);
        const sky=new T.HemisphereLight(0xe4f2ff,0x7b7b83,1.65);
        this.daylight.add(sky);
        const sun=new T.DirectionalLight(0xffebcd,2.14);sun.position.set(-11,22,14);sun.target.position.set(0,0,0);
        sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-16,right:16,top:14,bottom:-14,near:.5,far:60});
        sun.shadow.normalBias=.027;sun.shadow.bias=-.00022;this.daylight.add(sun,sun.target);
        const rim=new T.DirectionalLight(0x8bc8dd,1.36);rim.position.set(8,10,-11);this.daylight.add(rim);
        const warm=new T.PointLight(0xffb556,15,5.8,1.9);warm.position.set(7.3,5.2,-3.7);this.daylight.add(warm);
        this.lights={sun,sky,rim,warm};
        this.canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.useSoftware();this.resize();});
      } catch {this.useSoftware();}
      this.markerEls=Array.from(document.querySelectorAll("[data-place]"));
      this.setWeather();this.setCamera(mode);
      this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.stage);
    }
    setWeather(){
      this.zone=new T.Mesh(new T.RingGeometry(.943,1,52),new T.MeshBasicMaterial({
        color:0xffcd70,side:T.DoubleSide,transparent:true,opacity:.76,depthWrite:false
      }));
      this.zone.rotation.x=-Math.PI/2;this.zone.visible=false;this.live.add(this.zone);
      const harbor=document.querySelector("#harbor"),rain=document.querySelector("#rain");
      harbor.hidden=rain.hidden=false;
      if(this.daylight)this.daylight.visible=!this.game.level.car;
      const lighting=this.fixed.userData.lighting;
      if(this.lights){
        const {sun,sky,rim,warm}=this.lights;
        sun.position.fromArray(lighting?.from??[-11,22,14]);
        sun.color.setHex(lighting?.sun??0xffebcd);sun.intensity=lighting?.power??2.14;
        sky.color.setHex(lighting?.skyLight??0xe4f2ff);sky.intensity=lighting?.ambient??1.65;
        rim.color.setHex(lighting?.rim??0x8bc8dd);
        warm.intensity=lighting?lighting.lamps*23:15;
      }
      this.weather=new HarborWeather(harbor,rain,this.game.level.id,lighting);

      this.scene.environment?.dispose();
      this.scene.environment=this.gpu&&this.weather?this.weather.reflectionMap():null;
    }
    ventVisible(){
      return this.perspective?this.follow.ventVisible(this.game,this.ventUnlocked):
        !!this.ventUnlocked&&this.game.near()==="vent"&&this.game.ventTime<=0;
    }
    get perspective(){return this.mode==="follow"||this.mode==="first";}
    setMatch(match){
      if(match){
        this.savedLens={camera:this.camera,fog:this.scene.fog};
        this.camera=match.camera;this.scene.fog=new T.FogExp2(0x294563,.029);
      }else if(this.savedLens){
        this.camera=this.savedLens.camera;this.scene.fog=this.savedLens.fog;
        this.savedLens=null;
      }
      this.arena=match;
      this.lastShadow=0;this.weather.lastSky=null;
      this.resize();
    }
    setCamera(mode){
      if(mode===this.mode)return;
      this.guardBoxes=[];
      const yaw=this.perspective?this.follow.travelYaw:null;
      this.mode=mode;
      this.camera=this.perspective?this.follow.camera:this.overview;
      this.scene.fog=this.perspective?new T.FogExp2(0x284759,.016):null;
      this.stage.dataset.camera=this.mode;
      this.follow.reset(mode==="first",yaw);
      if(this.perspective){
        this.resize();return;
      }
      if(this.mode==="overhead"){
        this.camera.position.set(0,34.9,9.1);this.camera.lookAt(0,1.1,0);
      }else if(this.game.level.campus){
        // Look over the south arcade roof, leaving the B pad and bridge
        // approaches visible. Keep the original east/right movement basis.
        this.camera.position.set(10,30.5,24);this.camera.lookAt(0,1.35,0);
      }else{
        this.camera.position.set(16,20.9,28.2);this.camera.lookAt(0,1.95,0);
      }
      this.camera.updateMatrixWorld();
      this.right.setFromMatrixColumn(this.camera.matrixWorld,0).normalize();
      this.depthScale=this.camera.matrixWorld.elements[9];
      const north=Math.atan2(-this.right.z,this.right.x*this.depthScale);
      this.stage.style.setProperty("--north-angle",north+"rad");
      this.resize();
    }
    setMission(game,mode=this.mode){
      const geometries=new Set(),materials=new Set(),textures=new Set();
      for(const root of [this.fixed,this.live,this.staticBatch]){
        if(!root)continue;
        this.scene.remove(root);
        root.traverse(node=>{
          if(node.isLight)node.dispose?.();
          if(!node.isMesh)return;
          geometries.add(node.geometry);materials.add(node.material);
          for(const value of Object.values(node.material))if(value?.isTexture)textures.add(value);
        });
      }
      for(const item of [...geometries,...textures,...materials])item.dispose();
      this.game=game;this.model=buildWarehouse(game.level,this.avatar,this.campusHour);
      this.fixed=this.model.fixed;this.live=this.model.live;
      this.follow.setWalls(this.fixed,game.level.id);
      if(this.gpu){
        districtMeshes(this.live);this.staticBatch=batchStatic(this.fixed);this.scene.add(this.staticBatch,this.live);
        this.gpu.shadowMap.needsUpdate=true;
      }else this.soft=new SoftwareView(this.canvas,this.fixed,this.live);
      this.markerEls=Array.from(document.querySelectorAll("[data-place]"));
      this.lastShadow=0;this.clock=0;this.mode=null;this.setWeather();this.setCamera(mode);
    }
    useSoftware(){
      this.gpu=null;let newCanvas=document.createElement("canvas");
      newCanvas.id="world";newCanvas.setAttribute("aria-label",this.canvas.getAttribute("aria-label")||"3D 倉庫");
      this.canvas.replaceWith(newCanvas);this.canvas=newCanvas;
      this.soft=new SoftwareView(this.canvas,this.fixed,this.live);
    }
    resize(){
      const w=this.stage.clientWidth,h=this.stage.clientHeight;if(!w||!h)return;
      this.w=w;this.h=h;
      const mobile=w<=680 && window.innerHeight>=520,compact=window.innerHeight<=580&&!mobile;
      const overhead=this.mode==="overhead";
      const reserved=mobile?0:compact?Math.min(w*.24,170):Math.min(w*.214,285);
      const top=mobile?Math.min(151,h*(overhead?.45:.27)):5, bottom=mobile?48:12;
      const availableW=w-reserved- (mobile?4:14),availableH=h-top-bottom;
      const width=this.game.level.car?(overhead?29.5:32.5):overhead?23.7:(mobile?27.35:26.45);
      const height=this.game.level.car?(overhead?15.5:19):overhead?(mobile?14:16.6):this.game.level.campus?17.4:15.55;
      const unit=Math.max(5,Math.min(availableW/width,availableH/height));
      const cx=(mobile?w*.50:reserved+(w-reserved)*.485)-(this.game.level.car?(overhead?3:2.62)*unit:0);
      const cy=top+availableH*(mobile?.51:.505);
      if(this.arena){this.arena.w=w;this.arena.h=h;}
      else if(this.perspective)this.follow.resize(w,h,compact);
      else{
        this.camera.left=-cx/unit;this.camera.right=(w-cx)/unit;this.camera.top=cy/unit;this.camera.bottom=-(h-cy)/unit;
        this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
      }
      this.weather?.resize(w,h);
      if(this.gpu){this.gpu.setPixelRatio(Math.min(devicePixelRatio||1,1.65));this.gpu.setSize(w,h,false);}
      if(this.soft)this.soft.resize(w,h,!!this.arena||this.perspective);
      const ratio=Math.min(devicePixelRatio||1,1.65);
      this.guide.width=Math.round(w*ratio);this.guide.height=Math.round(h*ratio);
      this.guideCtx.setTransform(this.guide.width/w,0,0,this.guide.height/h,0,0);
      const ring=Math.max(18,Math.min(50,unit*1.18));
      this.you.style.width=ring+"px";this.you.style.height=(ring*this.depthScale)+"px";
      this.draw(this.arena?.time??this.clock);
    }
    // Keep the exact client coordinate. Zoom, a resized stage, or a different camera
    // can change the corresponding world point without another pointer event.
    pointerAt(clientX,clientY){
      const r=this.stage.getBoundingClientRect();
      if(!r.width||!r.height)return null;
      const u=(clientX-r.left)/r.width,v=(clientY-r.top)/r.height;
      return u<0||u>1||v<0||v>1?null:{x:2*u-1,y:1-2*v};
    }
    canSeeGuard(b){
      const g=this.game;
      if(!g.yard.running||!b?.hp||!g.yard.bots.includes(b))return false;
      if(g.yard.depot&&EchoYard.hidden(EchoYard.body(g.player),b))return false;
      const p=this.point.set(b.x,b.y,b.z).project(this.camera);
      return Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1;
    }
    guardShot(b,cursor){
      return {cursor,point:b,target:b,aligned:true,available:this.game.yard.allows(this.game,b),
        coords:[b.x,b.y,b.z].map(n=>Math.round(n*1000))};
    }
    assistTarget(){
      const g=this.game,y=g.yard;
      const last=g.shots.at(-1);
      const previous=last?.hit&&last.wave===y.wave?y.bots[last.foe]:null;
      // Button and F use the same selection. Pointer travel across the HUD
      // must never redirect an assisted shot. Respect shields and physical cover.
      const usable=b=>y.allows(g,b)&&this.canSeeGuard(b);
      if(usable(previous))return previous;
      const dist=b=>Math.hypot(b.x-g.player.x,b.z-g.player.z);
      return y.enemies.filter(usable).sort((a,b)=>dist(a)-dist(b))[0];
    }
    // A bar is also a target on map cameras. Lay it out once for both rendering
    // and hit testing, without covering a neighbouring robot's centre.
    layoutGuardBars(){
      const bars=this.guardBoxes=[],panels=this.fieldBounds?.()||[];
      const w=this.w<=740?66:84,h=this.w<=740?20:22;
      const positions=this.game.yard.enemies.filter(b=>this.canSeeGuard(b)).map(bot=>{
        const {x,y}=this.project(bot.x,bot.y,bot.z);
        const scale=this.game.level.campus?buildYard.lensScale(this.camera,bot):1;
        const head=this.project(bot.x,bot.y+scale*(bot.role===5?1.53:.84),bot.z).y;
        const gap=this.perspective?0:Math.max(18,(bot.role===5?1.2:.76)*this.w/(this.camera.right-this.camera.left));
        return {x,y,bot,top:Math.min(head,y-gap)-h/2-3};
      });
      for(const p of positions.sort((a,b)=>a.y-b.y)){
        const x=EchoSim.clamp(p.x,w/2+2,this.w-w/2-2);
        // Look both above and below a cluster. Never wrap back to an occupied
        // slot when the top of the scene is reserved for the clock or controls.
        const minY=h/2+4,maxY=this.h-minY;
        let y=EchoSim.clamp(p.top,minY,maxY);
        const blocked=cy=>bars.some(q=>Math.abs(q.x-x)<w+3&&Math.abs(q.y-cy)<h+2)||
          (!this.perspective||this.game.level.campus)&&positions.some(q=>Math.abs(q.x-x)<w/2+10&&Math.abs(q.y-cy)<h/2+13)||
          this.perspective&&this.game.level.campus&&Math.abs(x-this.w/2)<w/2+18&&Math.abs(cy-this.h/2)<h/2+18||
          panels.some(q=>x+w/2>q.left&&x-w/2<q.right&&cy+h/2>q.top&&cy-h/2<q.bottom);
        if(blocked(y)){
          for(let d=h+3;d<this.h;d+=h+3){
            if(y-d>=minY&&!blocked(y-d)){y-=d;break;}
            if(y+d<=maxY&&!blocked(y+d)){y+=d;break;}
          }
        }
        bars.push({bot:p.bot,x,y,w,h});
      }
      return bars;
    }
    mapTarget(cursor){
      const x=(1+cursor.x)*this.w/2,y=(1-cursor.y)*this.h/2;
      // Check the actual painted bars, including layout offsets on narrow screens.
      for(const box of this.guardBoxes||[]){
        if(Math.abs(box.x-x)<=box.w/2&&Math.abs(box.y-y)<=box.h/2&&this.canSeeGuard(box.bot))return box.bot;
      }
      const scale=this.w/(this.camera.right-this.camera.left);
      let best=null,score=Infinity;
      for(const b of this.game.yard.enemies){
        if(!this.canSeeGuard(b))continue;
        const p=this.project(b.x,b.y,b.z),d=Math.hypot(x-p.x,y-p.y);
        const radius=b.role===5?1.26:.77+[0,.29,.20,.13,.09,.07,.04,.015][Math.min(7,this.game.level.id)];
        if(d<score&&d<=Math.max(this.w<=680?19:15,scale*radius)){score=d;best=b;}
      }
      return best;
    }
    shotAt(cursor){
      const g=this.game,id=g.shotTarget;
      if(!cursor||!id)return null;
      const pointAt=z=>new T.Vector3(cursor.x,cursor.y,z).unproject(this.camera);
      const result=(point,aligned)=>({cursor,point,aligned,coords:[point.x,point.y,point.z].map(v=>Math.round(EchoSim.clamp(v,-100,100)*1000))});
      if(!this.perspective){
        const bot=this.mapTarget(cursor);
        if(bot)return this.guardShot(bot,cursor);
        return result(pointAt(this.point.set(5,3.2,0).project(this.camera).z),false);
      }
      let front=2,match=null;
      for(const b of g.yard.enemies){
        const depth=this.point.set(b.x,b.y,b.z).project(this.camera).z;
        if(depth< -1||depth>1||depth>=front)continue;
        const pt=pointAt(depth);
        if(g.level.campus){
          const radius=(b.role===5?1.24:.77)*buildYard.lensScale(this.camera,b);
          if(Math.hypot(pt.x-b.x,pt.y-b.y,pt.z-b.z)>radius+.015)continue;
        }
        // Send the selected centre so simulation rounding and overlapping guards cannot change the target.
        if(g.yard.pick(g,pt,[0,.29,.20,.13,.09,.07,.04,.015][Math.min(7,g.level.id)])===b){front=depth;match={...this.guardShot(b,cursor),point:pt};}
      }
      if(match)return match;
      const z=this.point.set(0,0,-10).applyMatrix4(this.camera.projectionMatrix).z;
      const point=pointAt(z),b=g.yard.pick(g,point);
      return b?{...this.guardShot(b,cursor),point}:result(point,false);
    }
    floorAt(clientX,clientY){
      const rect=this.stage.getBoundingClientRect();
      if(!rect.width||!rect.height)return null;
      this.ray.setFromCamera({x:(clientX-rect.left)/rect.width*2-1,y:1-(clientY-rect.top)/rect.height*2},this.camera);
      const g=this.game,ray=this.ray.ray,p=this.point;
      // At eye height, an uphill tap can hit a ramp even above the horizon.
      // Intersect the actual deck planes and keep the nearest walkable face.
      let best=null,nearest=Infinity;
      const test=(slope,offset)=>{
        this.plane.normal.set(-slope,1,0);this.plane.constant=-offset;
        if(ray.direction.dot(this.plane.normal)>=-1e-7||!ray.intersectPlane(this.plane,p))return;
        if(Math.abs(g.height(p.x,p.z)-p.y)>.0001||!g.routeValid(p.x,p.z,p.y))return;
        const d=ray.origin.distanceToSquared(p);
        if(d<nearest){nearest=d;best={x:p.x,z:p.z};}
      };
      test(0,0);
      if(g.level.id===1||g.level.car){test(0,g.liftY);test(0,g.level.upper??EchoSim.H);}
      if(g.bridgeOpen){
        const [start,end]=g.level.skybridge,slope=g.level.upper/(end-start);
        test(slope,-start*slope);
      }
      if(g.level.ramp){
        const [foot,run,rise]=g.level.ramp;
        test(rise/run,-foot*rise/run);test(0,rise);
      }
      return best;
    }
    keyboardVector(x,y){
      if(!x&&!y)return {x:0,z:0};
      // Pointer/keyboard turns may arrive between two rendered frames.
      if(this.perspective&&this.follow){
        const angle=this.follow.travelYaw,skew=Math.max(1,Math.hypot(x,y));
        return {x:(x*Math.cos(angle)-y*Math.sin(angle))/skew,z:(x*Math.sin(angle)+y*Math.cos(angle))/skew};
      }
      // Undo depth foreshortening before applying the requested stick speed.
      const depth=this.perspective?y:y/this.depthScale,gain=Math.min(1,Math.hypot(x,y))/Math.hypot(x,depth);
      return {x:(x*this.right.x-depth*this.right.z)*gain,z:(x*this.right.z+depth*this.right.x)*gain};
    }
    project(x,y,z){
      const p=this.point.set(x,y,z).project(this.camera);
      p.x=(p.x*.5+.5)*this.w;p.y=(.5-p.y*.5)*this.h;return p;
    }
    place(el,x,y,z){
      const p=this.project(x,y,z);el.style.left=p.x.toFixed(1)+"px";el.style.top=p.y.toFixed(1)+"px";
    }
    drawRoute(){
      const g=this.game,path=g.route?.path,ctx=this.guideCtx;
      this.guide.hidden=this.mode==="first"||g.status!=="playing"||!path?.length;
      if(this.guide.hidden)return;
      ctx.clearRect(0,0,this.w,this.h);ctx.beginPath();
      let p=this.project(g.player.x,g.player.y+.05,g.player.z);ctx.moveTo(p.x,p.y);
      for(const step of path){
        p=this.project(step.x,g.height(step.x,step.z)+.05,step.z);
        if(p.z< -1||p.z>1)break;
        ctx.lineTo(p.x,p.y);
      }
      ctx.lineJoin="round";ctx.lineCap="round";ctx.setLineDash([4,5]);
      ctx.lineWidth=3.8;ctx.strokeStyle="#122121";ctx.stroke();
      ctx.lineWidth=1.8;ctx.strokeStyle="#a4f8e7";ctx.stroke();
      ctx.setLineDash([]);if(p.z< -1||p.z>1)return;
      ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);
      ctx.lineWidth=3.8;ctx.strokeStyle="#122121";ctx.stroke();
      ctx.lineWidth=1.8;ctx.strokeStyle="#a4f8e7";ctx.stroke();
    }
    draw(clock){
      const g=this.game;
      if(!this.arena)this.clock=clock;
      if(this.arena){
        this.arena.placeCamera();this.arena.pick();
      }else if(this.perspective){
        this.follow.update(g,clock);
        this.right.setFromMatrixColumn(this.camera.matrixWorld,0).normalize();
        this.stage.style.setProperty("--north-angle",-this.follow.yaw+"rad");
      }
      const cursor=!this.arena&&!this.follow.orbit&&(this.centerAim||this.mouse&&this.pointerAt(this.mouse.x,this.mouse.y));
      const aim=cursor&&(this.shotAt(cursor)||{cursor});
      const lh=this.model.animate(g,clock,this.camera,this.arena?.first??(this.mode==="first"),this.arena,aim,this.follow.orbit);
      if(this.zone){
        const id=g.near()||g.nearbyStation(),q=g.level.points[id];
        this.zone.visible=!!q&&!this.arena&&g.status==="playing"&&!g.yard.running&&
          !["vent","car","lift","clear","shelter"].includes(id);
        if(this.zone.visible){
          this.zone.position.set(q.x,g.height(q.x,q.z)+.081,q.z);
          this.zone.scale.setScalar(g.radiusFor(id));
          this.zone.material.color.setHex(g.near()===id?0x59ffed:0xffc660);
          this.zone.material.opacity=.72+.16*Math.sin(clock*4);
        }
      }
      this.weather?.draw(this,clock);
      if(this.gpu){
        if(!this.lastShadow || Math.abs(clock-this.lastShadow)>(g.level.car ? .064 : .20)){this.gpu.shadowMap.needsUpdate=true;this.lastShadow=clock;}
        this.gpu.render(this.scene,this.camera);
      }
      else this.soft.draw(this.camera);
      if(this.arena)return;
      this.drawRoute();
      const panels=this.fieldBounds?.()||[];
      if(this.perspective){
        this.you.hidden=true;
        // B stays clickable to resume the escort, clear of the guards' faces.
        const occupied=g.level.car&&g.yard.running?g.yard.enemies.filter(b=>this.canSeeGuard(b)).map(b=>{
          const {x,y}=this.project(b.x,b.y,b.z);
          const r=Math.abs(y-this.project(b.x,b.y+(b.role===5?1.4:.79),b.z).y);
          return {left:x-r,right:x+r,top:y-r-21,bottom:y+r};
        }):[];
        this.follow.markers(g,this.markerEls,panels.concat(occupied),!!this.ventUnlocked,this.touchTargets);
        return;
      }
      const placed=[];
      for(const [i,e] of (this.markerEls||[]).entries()){
        const mark=(g.level||EchoCampaign.levels[0]).marks[i],id=mark.id;
        e.hidden=(g.level.campus&&!g.showMarker(id))
          || (id==="vent"&&!this.ventVisible())
          || (id==="lift"&&(g.status==="ready"||g.player.layer==="lift"))
          || (g.level.id===1&&id===g.player.use);
        if(e.hidden)continue;
        if(this.mode==="overhead"){
          const {x,z}=g.level.points[id];this.place(e,x,g.height(x,z),z);
        }else{
          const [x,y,z]=mark.at;this.place(e,x,y+(id==="lift"||mark.onLift?lh:0),z);
        }
        const x=parseFloat(e.style.left),head=this.mode==="overhead"?20:13;
        let y=parseFloat(e.style.top)-head;
        if(this.touchTargets){
          const label=FollowCamera.touchPoint(x,y-12,this.w,this.h,panels,placed);
          e.style.left=label.x.toFixed(1)+"px";e.style.top=label.y.toFixed(1)+"px";
          continue;
        }
        for(const box of panels){
          if(x<box.left-43||x>box.right+43||y<box.top-16||y>box.bottom+16)continue;
          const above=box.top-19,below=box.bottom+19;
          y=above>22&&(y-above<below-y||below>this.h-22)?above:below;
        }
        e.style.top=(y+head).toFixed(1)+"px";
      }
      const p=g.player;this.you.hidden=g.status==="won"||g.ventTime>0;
      if(!this.you.hidden)this.place(this.you,p.x,p.y+.05,p.z);
    }
  }
  globalThis.WarehouseView=WarehouseView;
})();
