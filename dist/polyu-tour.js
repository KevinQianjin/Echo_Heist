/* Self-contained campus field trip. This controller has no access to a
   mission clock, simulation, saved run, account or leaderboard. */
(()=>{
  "use strict";
  const T=THREE,P=PolyUPlan,{sin,cos,hypot,PI}=Math,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const find=code=>P.sites.find(s=>s.code===code)||P.sites[0];
  const aerial=()=>({x:-162,z:-169,y:100,yaw:Math.atan2(151,-200),pitch:-.358});
  const heights=[];
  function roof(p,h){heights.push({p:[...p,p[0],p[1]],...P.bounds(p),h});}
  for(const [code,[levels,p]] of P.buildings){
    roof(p,({M:81,V:78,ICON:111,Pool:1,VS:18,JC:19}[code]||levels*3.72+4));
  }
  for(const [h,p] of PolyUGeo.blocks){
    const {x,z}=P.bounds(p);
    if(p.length>=6&&!P.decks.some(q=>P.inside(x,z,q)))roof(p,Math.max(8,Math.min(h||79,135))+9);
  }
  roof([164,99,232,99,232,211,164,211],7);
  function flyHeight(x,z){
    let h=6;
    for(const b of heights)if(b.h>h&&x>b.minX-4&&x<b.maxX+4&&z>b.minZ-4&&z<b.maxZ+4&&
      (P.inside(x,z,b.p)||P.along(x,z,b.p,4)))h=b.h;
    return h+3;
  }
  function nearest(x,z){
    return P.sites.reduce((a,b)=>hypot(x-a.x,z-a.z)<hypot(x-b.x,z-b.z)?a:b);
  }
  // High quality WebGL2 pass. The sampling radius scales with linear eye
  // depth, so contact shading remains local from pavement to flight altitude.
  function finish(gpu,cam){
    const target=new T.WebGLRenderTarget(1,1,{
      depthTexture:new T.DepthTexture(1,1),samples:Math.min(4,gpu.capabilities.maxSamples),
      type:gpu.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType
    });
    const pass=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const material=new T.ShaderMaterial({
      uniforms:{sceneMap:{value:target.texture},depthMap:{value:target.depthTexture},
        px:{value:new T.Vector2()},clipRange:{value:new T.Vector2(cam.near,cam.far)}},
      depthTest:false,depthWrite:false,
      vertexShader:`varying vec2 coord;
        void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 coord;
        uniform sampler2D sceneMap,depthMap;
        uniform vec2 px,clipRange;
        float depthAt(vec2 p){
          float d=texture2D(depthMap,p).r;
          return clipRange.x*clipRange.y/(clipRange.y-d*(clipRange.y-clipRange.x));
        }
        void main(){
          vec4 base=texture2D(sceneMap,coord);
          float z=depthAt(coord);
          float radius=clamp(.72/(z*px.y),3.,26.);
          float occ=0.;
          vec3 glow=vec3(0.);
          vec2 v=vec2(.866,.5);
          for(int i=0;i<8;i++){
            vec2 delta=v*px*radius*(.2+.1*float(i));
            float a=z-depthAt(coord+delta);
            float b=z-depthAt(coord-delta);
            float edge=max(a,b);
            float paired=clamp((a+b-.024)*3.,0.,1.);
            occ+=paired*(1.-smoothstep(.45,1.95,edge));
            vec3 sampleColor=texture2D(sceneMap,coord+v*px*(1.+float(i)*1.9)).rgb;
            glow+=max(vec3(0.),sampleColor-.88);
            v=mat2(-.74,.673,-.673,-.74)*v;
          }
          vec3 rgb=base.rgb*(1.-.053*occ)+glow*.026;
          // A soft shoulder preserves the bright bands on the Innovation Tower.
          rgb=rgb*(vec3(1.08)+rgb*.14)/(vec3(1.)+rgb*.43);
          rgb*=1.-.18*dot(coord-.5,coord-.5);
          gl_FragColor=vec4(rgb,base.a);
          #include <colorspace_fragment>
        }`
    });
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);pass.add(quad);
    return {
      resize(w,h){target.setSize(w,h);material.uniforms.px.value.set(1/w,1/h);},
      draw(scene){
        gpu.setRenderTarget(target);gpu.render(scene,cam);gpu.setRenderTarget(null);gpu.render(pass,lens);
      },
      dispose(){target.dispose();quad.geometry.dispose();material.dispose();}
    };
  }
  function release(scene){
    const resources=new Set();
    scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.shadow)resources.add(o.shadow);
      if(o.material){
        resources.add(o.material);
        for(const t of Object.values(o.material))if(t?.isTexture)resources.add(t);
      }
    });
    for(const t of resources)t.dispose?.();
    scene.environment?.dispose();
  }
  function mapImage(){
    const c=DepotArt.surface(940,1610);
    c.scale(2,2);c.translate(257,309);
    function shape(p,fill,stroke,width){
      c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
      if(fill){c.closePath();c.fillStyle=fill;c.fill();}
      if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
    }
    for(const p of PolyUGeo.roads)shape(p,null,"#58788c47",3);
    for(const p of P.decks)shape(p,"#33556a","#8babb9",1.4);
    for(const [w,...p] of P.bridges)shape(p,null,"#b6d9dc",w);
    for(const p of P.paths)shape(p,null,"#87b7bc",1.8);
    for(const [id,[,p]] of P.buildings)
      shape(p,id==="Pool"?"#4de3fd":id==="V"?"#def4ff":"#cb8168","#422536",.8);
    return c.canvas;
  }
  function locator(c,map,p,small){
    const w=c.canvas.width,h=c.canvas.height,scale=small?1.65:w/470;
    c.save();c.clearRect(0,0,w,h);c.fillStyle="#071c2f";c.fillRect(0,0,w,h);
    c.translate(small?w/2:257*scale,small?h/2:309*scale);
    c.scale(scale,scale);if(small)c.translate(-p.x,-p.z);
    c.drawImage(map,-257,-309,470,805);
    c.translate(p.x,p.z);c.rotate(p.yaw);
    c.fillStyle="#6bfff04a";c.beginPath();c.moveTo(0,0);c.arc(0,0,46,-2.15,-.99);c.fill();
    c.beginPath();c.moveTo(0,-10);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath();
    c.fillStyle="#66fff4";c.strokeStyle="#072031";c.lineWidth=1.6;c.fill();c.stroke();c.restore();
  }
  function disposeView(v){
    if(!v)return;
    v.weather.dispose();release(v.scene);v.post?.dispose();
  }
  function open(ui,options){
    const {canvas,sky,mini,pad,notify}=ui;
    const ctrl=new AbortController();
    const on=(el,ev,fn,opt={})=>el.addEventListener(ev,fn,{...opt,signal:ctrl.signal});
    const camera=new T.PerspectiveCamera(60,1,.18,1750);
    const map=mapImage(),keys=new Set(),stick={x:0,y:0};
    const cue=(message)=>notify({message});
    let sceneView,gpu=null,viewpoint="fly",p=aerial(),code="V",hour=options.hour||18;
    let last=0,frame,dirty=true,still=0,ready=false,drag=null,thumb=null,grip=0;
    let token=0,elapsed=0,overview=null,moving=false,shutter=false,hideUI=false;
    const coarse=matchMedia("(pointer:coarse)").matches;
    const canGPU=()=>{
      // Check the renderer on a scratch canvas before claiming the 2D canvas.
      const probe=document.createElement("canvas"),gl=probe.getContext("webgl2");
      if(!gl)return false;
      const ext=gl.getExtension("WEBGL_debug_renderer_info");
      const real=!ext||!/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return real;
    };
    let useGPU=canGPU();
    function resize(refine=false){
      if(!sceneView)return;
      const {width:w,height:h}=canvas.getBoundingClientRect();
      if(!(w&&h))return;
      const v=sceneView;
      camera.aspect=w/h;
      camera.fov=(viewpoint==="fly"?57:66)+(camera.aspect<.85?10:0);
      camera.updateProjectionMatrix();
      if(gpu){
        const r=refine&&!coarse&&gpu.capabilities.maxTextureSize>=8192
          ?Math.min(3840/Math.max(w,h),Math.sqrt(8300000/(w*h)),gpu.capabilities.maxTextureSize/Math.max(w,h))
          :Math.min(devicePixelRatio||1,2,Math.sqrt((coarse?1980000:4150000)/(w*h)));
        const W=Math.round(w*r),H=Math.round(h*r);
        gpu.setSize(W,H,false);v.post?.resize(W,H);
      }else{
        const r=Math.min(1, (refine?1340:coarse?520:720)/Math.max(w,h));
        v.soft.resize(Math.round(w*r),Math.round(h*r));
      }
      v.weather.resize(w,h);dirty=true;
    }
    function construct(){
      const k=buildWarehouse({id:11,campus:true},options.avatar,hour,{s:options.outfit,create:k=>k});
      const model=PolyUWorld.build(k),scene=new T.Scene(),l=model.lighting;
      scene.add(model.fixed,model.live);
      const weather=new HarborWeather(sky,document.createElement("canvas"),11,l);
      const v={weather,model,scene,camera};
      if(useGPU&&!gpu){
        try{gpu=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});}
        catch{useGPU=false;}
      }
      if(gpu){
        gpu.setClearColor(0,0);gpu.outputColorSpace=T.SRGBColorSpace;
        const sun=new T.DirectionalLight(l.sun,l.power*1.29);
        sun.castShadow=true;sun.position.fromArray(l.from).setLength(790);
        const radius=340;
        Object.assign(sun.shadow.camera,{left:-radius,right:radius,bottom:-radius,top:radius,near:1,far:1630});
        sun.shadow.mapSize.setScalar(coarse?2048:Math.min(4096,gpu.capabilities.maxTextureSize));
        sun.shadow.normalBias=.13;sun.shadow.bias=-.00007;
        scene.fog=new T.FogExp2(l.haze,.00156);
        scene.add(sun,sun.target,new T.HemisphereLight(l.skyLight,0xbc9a82,l.ambient*1.04));
        if(l.lamps>.4){
          for(const [x,z] of [[-19,151],[-38,-11],[46,-35],[-171,219]]){
            const light=new T.PointLight(0xffb772,135*l.lamps,18,1.65);
            light.position.set(x,4,z);scene.add(light);
          }
        }
        scene.environment=weather.reflectionMap();
        gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFSoftShadowMap;
        gpu.shadowMap.autoUpdate=false;gpu.shadowMap.needsUpdate=true;
        v.gpu=gpu;
        if(!coarse&&gpu.capabilities.isWebGL2)v.post=finish(gpu,camera);
      }else v.soft=new SoftwareView(canvas,model.fixed,model.live);
      sceneView=v;ready=true;resize();still=0;
      notify({loading:false,error:false,hour});status();
    }
    function rebuild(){
      ready=false;const n=++token;notify({loading:true,hour});
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(n!==token||ctrl.signal.aborted)return;
        disposeView(sceneView);sceneView=null;
        try{construct();}catch(err){console.error(err);notify({loading:false,error:true});}
      }));
    }
    function status(){
      notify({mode:viewpoint,code,hour,hideUI});
    }
    function reset(){
      keys.clear();stick.x=stick.y=grip=0;thumb=drag=null;
      pad.style.transform="";
    }
    function jump(id,mode="look"){
      const s=find(id);code=s.code;
      p={...P.target(s),y:1.68};
      viewpoint=mode;reset();resize();dirty=true;status();
    }
    function mode(next){
      if(next==="fly"){
        if(viewpoint!=="fly"){
          const x=clamp(p.x+48,-269,230),z=p.z+61;
          p={x,z,y:Math.max(85,flyHeight(x,z)),yaw:Math.atan2(p.x-x,z-p.z),pitch:-.65};
        }else{p=aerial();code="V";}
      }else if(viewpoint==="fly"){
        jump(code,next);return;
      }else if(next==="look"){jump(code);return;}
      viewpoint=next;reset();resize();status();dirty=true;
    }
    function motion(dt){
      const fly=viewpoint==="fly",locked=viewpoint==="look";
      const down=(...names)=>names.some(n=>keys.has(n))?1:0;
      const f=down("KeyW","ArrowUp")-down("KeyS","ArrowDown")-stick.y;
      const s=down("KeyD","ArrowRight")-down("KeyA","ArrowLeft")+stick.x;
      const lift=down("KeyE","Space")-down("KeyQ","ControlLeft")+grip;
      let active=false;
      const yaw=(down("KeyL")-down("KeyJ"))*dt*1.5;
      const pitch=(down("KeyI")-down("KeyK"))*dt;
      if(yaw||pitch){
        p.yaw+=yaw;p.pitch=clamp(p.pitch+pitch,-1.54,1.44);active=true;
      }
      const d=hypot(s,f);
      if(locked&&d>.01){viewpoint="first";status();}
      if(d>.01||fly&&lift){
        const speed=(fly?50:6.7)*(down("ShiftLeft","ShiftRight")?2.15:1)*dt/Math.max(1,d);
        const dx=speed*(f*sin(p.yaw)+s*cos(p.yaw)),dz=speed*(-f*cos(p.yaw)+s*sin(p.yaw));
        if(fly){
          p.x=clamp(p.x+dx,-345,321);p.z=clamp(p.z+dz,-380,535);
          p.y=clamp(p.y+lift*dt*46,flyHeight(p.x,p.z),448);
        }else P.walk(p,dx,dz,sceneView.model.clear);
        const id=nearest(p.x,p.z).code;
        if(id!==code){code=id;status();}
        active=true;
      }
      p.walking=d>.01;p.forward=f;p.strafe=s;
      return active;
    }

    function pressPhoto(){
      if(!ready)return;
      shutter=true;dirty=true;
    }
    function save(){
      const output=document.createElement("canvas");
      output.width=canvas.width;output.height=canvas.height;
      const c=output.getContext("2d");
      for(const layer of [sky,canvas])c.drawImage(layer,0,0,output.width,output.height);
      output.toBlob(blob=>{
        if(!blob)return cue("相片儲存失敗");
        const a=document.createElement("a");a.download="PolyU-"+code+"-"+hour+"h.png";
        a.href=URL.createObjectURL(blob);a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),32000);cue("已匯出無介面相片");
      });
    }
    function tick(now){
      if(ctrl.signal.aborted)return;
      frame=requestAnimationFrame(tick);
      if(!ready)return;
      const dt=Math.min(.14,(now-last)/1000);last=now;
      const active=motion(dt),v=sceneView;
      const walk=viewpoint==="third";
      elapsed+=dt;
      if(!active&&!dirty&&!walk&&!moving)return;
      if(gpu&&shutter&&!coarse)resize(true);
      if(!gpu){
        if(active||drag||thumb){
          if(!moving)resize(false);
          moving=true;still=0;
        }else if(moving&&(still+=dt)>.23||shutter){
          moving=false;resize(true);
        }
      }
      const pitch=clamp(p.pitch,-1.54,1.44);
      camera.rotation.set(walk?pitch-.19:pitch,-p.yaw,0,"YXZ");
      camera.position.set(p.x,p.y,p.z);
      if(walk){
        // Bring the follow camera forward before its boom crosses any closed exterior.
        const back=Math.min(4.5,4.5*cos(pitch));
        let radius=0;
        for(let r=.18;r<back;r+=.18){
          if(!v.model.clear(p.x-r*sin(p.yaw),p.z+r*cos(p.yaw),.16))break;
          radius=r;
        }
        camera.position.set(p.x-radius*sin(p.yaw),Math.max(.65,1.7+radius*(.19-Math.tan(pitch))),p.z+radius*cos(p.yaw));
        v.model.player.pose({...p,y:0},elapsed,PI-p.yaw,false,null);
        v.model.player.root.visible=radius>.91;
      }else v.model.player.root.visible=false;
      camera.updateMatrixWorld(true);
      v.model.update(camera);v.weather.horizon(v);
      if(gpu){
        if(walk&&p.walking&&now-(v.lastShadow||0)>170){gpu.shadowMap.needsUpdate=true;v.lastShadow=now;}
        if(v.post)v.post.draw(v.scene);else gpu.render(v.scene,camera);
      }else v.soft.draw(camera);
      locator(mini.getContext("2d"),map,p,true);
      if(overview)locator(overview.getContext("2d"),map,p,false);
      if(shutter){
        shutter=false;save();
        if(gpu&&!coarse){resize();return;}
      }
      if(dirty&&!active&&!gpu&&!moving&&canvas.width<Math.min(1280,canvas.clientWidth-4)){
        moving=true;still=0;
      }
      dirty=false;
    }
    on(window,"blur",reset);
    on(window,"resize",()=>resize());
    on(canvas,"pointerdown",e=>{
      if(drag||e.button!==0&&e.button!==2)return;
      canvas.focus({preventScroll:true});
      canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    });
    on(canvas,"pointermove",e=>{
      if(e.pointerId!==drag?.id)return;
      p.yaw+=(e.clientX-drag.x)*.005;
      p.pitch=clamp(p.pitch-(e.clientY-drag.y)*.004,-1.54,1.44);
      drag.x=e.clientX;drag.y=e.clientY;dirty=true;
    });
    on(canvas,"lostpointercapture",()=>{drag=null;});
    on(canvas,"contextmenu",e=>e.preventDefault());
    on(canvas,"wheel",e=>{
      e.preventDefault();
      if(viewpoint==="fly")p.y=clamp(p.y+e.deltaY*.075,flyHeight(p.x,p.z),448);
      else {camera.fov=clamp(camera.fov+e.deltaY*.042,30,93);camera.updateProjectionMatrix();}
      dirty=true;
    },{passive:false});
    const joystick=pad.parentElement;
    function steer(e){
      const r=joystick.getBoundingClientRect();
      if(e.pointerId!==thumb)return;
      const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
      const length=Math.max(r.width*.32,hypot(x,y));
      stick.x=x/length;stick.y=y/length;
      pad.style.transform="translate("+stick.x*29+"px,"+stick.y*29+"px)";
    }
    on(joystick,"pointerdown",e=>{joystick.setPointerCapture(e.pointerId);thumb=e.pointerId;steer(e);});
    on(joystick,"pointermove",steer);
    on(joystick,"lostpointercapture",()=>{stick.x=stick.y=0;thumb=null;pad.style.transform="";});
    function fullView(){hideUI=!hideUI;status();}
    on(window,"keydown",e=>{
      if(e.metaKey||e.altKey||e.ctrlKey)return;
      if(e.code==="Escape"){
        e.preventDefault();
        if(hideUI)fullView();else if(overview)ui.closeMap();else options.close();
        return;
      }
      if(overview){
        if(e.code==="KeyM"&&!e.repeat)ui.closeMap();
        return;
      }
      if(e.target.closest?.("input,textarea"))return;
      if(e.target.closest?.("button,[role=radio]")&&["Space","Enter","ArrowLeft","ArrowRight"].includes(e.code))return;
      if(!e.repeat){
        if(e.code==="KeyV")mode(viewpoint==="first"?"third":"first");
        if(e.code==="KeyF")mode("fly");
        if(e.code==="KeyP")pressPhoto();
        if(e.code==="KeyH")fullView();
        if(e.code==="KeyM"){reset();ui.showMap();}
      }
      if(/^Arrow|^Space/.test(e.code))e.preventDefault();
      keys.add(e.code);
    },{capture:true});
    on(window,"keyup",e=>keys.delete(e.code));
    on(canvas,"webglcontextlost",()=>{ready=false;notify({loading:false,error:true});});
    rebuild();frame=requestAnimationFrame(tick);
    return {
      jump,mode,fullView,pressPhoto,
      overview(c){overview=c;reset();if(c)locator(c.getContext("2d"),map,p,false);},
      lift(dir){grip=dir;},
      time(h){if([6,12,18,21].includes(h)&&h!==hour){hour=h;reset();rebuild();}},
      stop(){
        ctrl.abort();cancelAnimationFrame(frame);disposeView(sceneView);
        gpu?.dispose();gpu?.forceContextLoss();sceneView=null;gpu=null;
      }
    };
  }
  globalThis.PolyUTour={open,flyHeight,nearest,aerial};
})();
