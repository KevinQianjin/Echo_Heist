/* MediaPipe Tasks Vision 0.10.32 and Pose Landmarker Lite v1.
   Fetch only after opt-in. The offline exporter embeds the same four files.
   Frames are transferred only to the local dedicated worker. */
(()=>{
  "use strict";
  const files=[
    ["vision_bundle.cjs","43c65a77825c5d5af7456d4781a64cd15cb3e53f479ff1f923c12b5adecf2b44"],
    ["wasm/vision_wasm_internal.js","6f6b86509cf9e163ea1cfec7edc8cf53732699c04781e4c21c557c1ba402310e"],
    ["wasm/vision_wasm_internal.wasm","cb3ec20026a9aecc2a81a93c25630ceb5389297ddb7a5f0bd61dd09cde606b9b"],
    ["pose_landmarker_lite.task","59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a"]
  ];
  const cdn="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/";
  const model="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/";
  async function asset([path,digest],index,signal){
    const embedded=document.getElementById("motion-file-"+index);
    let data;
    if(embedded)data=Uint8Array.from(atob(embedded.textContent),c=>c.charCodeAt(0)).buffer;
    else{
      const response=await fetch((index===3?model:cdn)+path,{signal,credentials:"omit",referrerPolicy:"no-referrer"});
      if(!response.ok)throw Error("download");
      data=await response.arrayBuffer();
    }
    const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",data));
    if(Array.from(hash,n=>n.toString(16).padStart(2,"0")).join("")!==digest)throw Error("asset");
    return data;
  }
  // Classic worker so the task's WebAssembly bootstrap can use importScripts.
  function poseWorker(){
    let detector;
    self.onmessage=async({data})=>{
      try{
        if(data.model){
          self.exports={};
          importScripts(data.library);
          const {PoseLandmarker}=self.exports;
          delete self.exports;
          detector=await PoseLandmarker.createFromOptions({
            wasmLoaderPath:data.loader,wasmBinaryPath:data.wasm
          },{baseOptions:{modelAssetBuffer:new Uint8Array(data.model),delegate:"CPU"},
            canvas:new OffscreenCanvas(1,1),runningMode:"VIDEO",numPoses:1,
            minPoseDetectionConfidence:.55,minTrackingConfidence:.55,outputSegmentationMasks:false});
          postMessage({ready:true});
          return;
        }
        const {image,t,epoch}=data;
        try{
          const result=detector.detectForVideo(image,t);
          postMessage({points:result.landmarks[0]||[],world:result.worldLandmarks?.[0],
            aspect:image.width/image.height,t,epoch});
        }finally{image.close();}
      }catch{postMessage({error:true});}
    };
  }
  const bones=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],
    [23,25],[25,27],[24,26],[26,28]];
  function skeleton(canvas,landmarks,full){
    const {width:w,height:h}=canvas,c=canvas.getContext("2d");
    c.clearRect(0,0,w,h);
    const ok=i=>landmarks[i]&&(landmarks[i].visibility??1)>.35;
    const x=i=>(1-landmarks[i].x)*w,y=i=>landmarks[i].y*h;
    c.lineWidth=w/125;c.lineCap="round";c.strokeStyle="#71ffee";
    c.shadowBlur=w/85;c.shadowColor="#001d32";
    const nodes=new Set();
    for(const [a,b] of bones){
      if(!full&&b>=25||!ok(a)||!ok(b))continue;
      c.beginPath();c.moveTo(x(a),y(a));c.lineTo(x(b),y(b));c.stroke();
      nodes.add(a);nodes.add(b);
    }
    for(const i of nodes){
      c.beginPath();c.arc(x(i),y(i),w/93,0,Math.PI*2);
      c.fillStyle=i===15||i===16?"#ffcb60":"#f1fffc";c.fill();
    }
  }
  const $=id=>document.getElementById("mc-"+id),dialog=document.getElementById("motion-setup");
  const live=document.getElementById("motion-live"),video=$("video");
  const message=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  const errors={
    NotAllowedError:"未獲攝像頭權限。請在瀏覽器的網站設定允許使用攝像頭，或改用鍵鼠。",
    NotFoundError:"找不到攝像頭。請連接裝置再試。",
    NotReadableError:"無法讀取攝像頭。請關閉其他使用攝像頭的程式再試。"
  };
  const turns=["immersive","direct"],speeds=["steady","light","very"];
  const speedLabels={steady:"穩定",light:"靈敏",very:"極靈敏"};
  const prefKey="echo-heist-motion-controls-v2";
  class Camera {
    constructor(){
      this.epoch=0;this.version=0;this.urls=[];this.mode="upper";this.active=false;
      this.controls=EchoMotion.idle();
      this.turnMode="immersive";this.sensitivity="light";
      try{
        const prefs=JSON.parse(localStorage.getItem(prefKey)||"{}");
        if(turns.includes(prefs.turn))this.turnMode=prefs.turn;
        if(speeds.includes(prefs.speed))this.sensitivity=prefs.speed;
      }catch{}
      for(const id of turns)$(id).onclick=()=>this.configure(id,this.sensitivity);
      for(const id of speeds)$(id).onclick=()=>this.configure(this.turnMode,id);
      $("tune").onclick=()=>{
        this.configure(this.turnMode,speeds[(speeds.indexOf(this.sensitivity)+1)%speeds.length]);
        this.tracker?.setSensitivity(this.sensitivity);
        $("tune").blur();
      };
      $("upper").onclick=()=>this.select("upper");
      $("full").onclick=()=>this.select("full");
      $("first").onclick=()=>this.target(1);
      $("training").onclick=()=>this.target(0);
      $("enable").onclick=()=>this.enable();
      $("manual").onclick=()=>this.finish(false);
      $("close").onclick=()=>this.stop();
      dialog.addEventListener("cancel",e=>{e.preventDefault();this.stop();});
      $("collapse").onclick=()=>{const b=$("collapse");b.setAttribute("aria-expanded",String(b.getAttribute("aria-expanded")!=="true"));b.blur();};
      addEventListener("pagehide",()=>this.stop());
      document.addEventListener("visibilitychange",()=>{
        if(document.hidden&&dialog.open)this.stop();
      });
    }
    get configuring(){return dialog.open;}
    get full(){return this.mode==="full";}
    get turnLabel(){return this.turnMode==="direct"?"同步 1×":"沉浸 2×";}
    configure(turn,speed){
      this.turnMode=turn;this.sensitivity=speed;
      for(const id of turns)$(id).setAttribute("aria-pressed",String(id===turn));
      for(const id of speeds)$(id).setAttribute("aria-pressed",String(id===speed));
      message("turn-tip",turn==="direct"?"身體轉多少，角色就轉多少。回正時角色也會轉回。":
        "身體轉 30°，角色約轉 60°。回正時保留新方向，可再次轉身。");
      message("tune","前進 · "+speedLabels[speed]);
      $("tune").setAttribute("aria-label","前進靈敏度為"+speedLabels[speed]+"，點按切換");
      message("sensitivity",speed==="steady"?"適合容易誤走的情況。":speed==="light"?
        "輕抬左手或小步踏動即可起步。":"細小動作即可起步。若容易誤走，請改用靈敏或穩定。");
      try{localStorage.setItem(prefKey,JSON.stringify({turn,speed}));}catch{}
    }
    select(mode){
      this.mode=mode;
      $("upper").setAttribute("aria-pressed",String(!this.full));
      $("full").setAttribute("aria-pressed",String(this.full));
      message("tip",this.full?"請先清空身邊空間，確保雙腳入鏡。可以小幅屈膝代替跳躍。":
        "鏡頭放在螢幕中央，正面有光。坐穩，肩膀、手腕和腰部都要入鏡。");
      message("walk",this.full?"交替輕抬膝蓋或腳跟前進，左右傾身側移。學院內加快踏步即可奔跑。":
        "左手輕抬前進，放回原位停止。左右傾身側移。學院內左手抬至肩高即可奔跑。");
    }
    target(id){
      this.level=id;
      $("first").setAttribute("aria-pressed",String(id===1));
      $("training").setAttribute("aria-pressed",String(!id));
    }
    open(level,begin,choose=false,cancel=null){
      if(dialog.open)return;
      $("download").hidden=!!document.getElementById("motion-file-0");
      this.begin=begin;this.cancel=cancel;this.target(level);this.select(this.mode);
      this.configure(this.turnMode,this.sensitivity);
      $("target").hidden=!choose;
      this.screen(false);
      dialog.showModal();$("enable").focus({preventScroll:true});
    }
    screen(calibrating,error=""){
      $("select").hidden=calibrating;$("enable").hidden=calibrating;
      $("calibrate").hidden=!calibrating;
      $("info").dataset.error=String(!!error);
      message("info",error);message("title",calibrating?"動作校準":"體感控制");
      $("progress").value=0;message("badge",(this.full?"全身":"上半身")+" · "+this.turnLabel);
      dialog.scrollTop=0;
    }
    release(){
      this.version++;this.epoch++;this.active=false;this.paused=false;
      this.abort?.abort();this.abort=null;
      cancelAnimationFrame(this.raf);clearTimeout(this.timeout);
      this.worker?.terminate();this.worker=null;
      this.stream?.getTracks().forEach(track=>track.stop());this.stream=null;
      video.pause();video.srcObject=null;
      for(const u of this.urls)URL.revokeObjectURL(u);
      this.urls.length=0;this.tracker=null;this.busy=false;
      this.controls=EchoMotion.idle();this.visible=false;live.hidden=true;
      skeleton($("overlay"),[],false);skeleton($("skeleton"),[],false);
      document.documentElement.classList.remove("motion-playing");
    }
    stop(){
      const cancel=this.cancel;this.cancel=null;
      this.release();this.begin=null;
      if(dialog.open){dialog.close();cancel?.();}
    }
    finish(enabled){
      const launch=this.begin,level=this.level;
      this.begin=null;this.cancel=null;
      if(!enabled)this.release();
      else{
        this.active=true;this.visible=true;this.paused=false;this.phase="idle";
        this.seen=performance.now();this.noteUntil=0;
        document.documentElement.classList.add("motion-playing");
      }
      dialog.close();launch?.(enabled,level);
    }
    fail(text){
      const inGame=this.active;
      this.release();
      if(inGame){this.onLost?.(text);return;}
      if(dialog.open)this.screen(false,text);
    }
    async enable(){
      this.release();this.screen(true);
      const id=this.version,valid=()=>id===this.version;
      const setupError="無法啟動姿態模型。請使用最新版 Chrome 或 Edge，並確認支援 WebGL 2。";
      if(!isSecureContext||!navigator.mediaDevices?.getUserMedia||!globalThis.Worker||
        !globalThis.OffscreenCanvas||!globalThis.createImageBitmap||!crypto.subtle){
        this.fail("請用最新版 Chrome 或 Edge 直接開啟 HTTPS 正式網站或離線檔案，再啟用攝像頭。");return;
      }
      message("info","等待攝像頭權限…");
      this.abort=new AbortController();
      try{
        const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{
          facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}});
        if(!valid()){stream.getTracks().forEach(t=>t.stop());return;}
        this.stream=stream;
        stream.getVideoTracks()[0].onended=()=>{if(valid())this.fail("攝像頭已中斷。請重新連接並校準。");};
        this.timeout=setTimeout(()=>{if(valid())this.fail("啟動逾時。請檢查網絡、攝像頭或使用完整離線版。");},55000);
        video.muted=true;video.srcObject=stream;await video.play();
        if(!valid())return;
        const ratio=video.videoWidth/video.videoHeight;
        video.parentElement.style.aspectRatio=String(ratio||4/3);
        message("info","準備本機姿態模型…");
        let count=0;
        const assets=await Promise.all(files.map(async(f,i)=>{
          const data=await asset(f,i,this.abort.signal);
          if(valid())message("info","載入姿態模型　"+(++count)+" / 4");
          return data;
        }));
        if(!valid())return;
        const blob=(part,type="text/javascript")=>{
          const url=URL.createObjectURL(new Blob([part],{type}));this.urls.push(url);return url;
        };
        this.tracker=new EchoMotion.Tracker(this.mode,this.turnMode,this.sensitivity);
        const worker=this.worker=new Worker(blob("("+poseWorker.toString()+")()"));
        // Keep the CommonJS bundle's private names out of the WASM loader's global scope.
        const library=blob(new Blob(["(function(exports){\n",assets[0],"\n})(self.exports);"]));
        worker.onerror=()=>{if(valid())this.fail(setupError);};
        worker.onmessage=({data})=>{
          if(!valid())return;
          if(data.error){this.fail(setupError);return;}
          if(data.ready){
            clearTimeout(this.timeout);this.lastFrame=-Infinity;this.videoTime=-1;
            message("info","請移到畫面中央");
            this.timeout=setTimeout(()=>{if(valid())this.fail("未能讀取畫面。請關閉其他攝像頭程式再試。");},12000);
            this.capture(id);return;
          }
          clearTimeout(this.timeout);this.busy=false;
          if(!this.paused&&data.epoch===this.epoch)this.accept(data);
        };
        worker.postMessage({library,loader:blob(assets[1]),
          wasm:blob(assets[2],"application/wasm"),model:assets[3]},[assets[3]]);
      }catch(e){
        if(valid())this.fail(errors[e.name]||"未能載入模型。請檢查網絡與攝像頭，或使用完整離線版。");
      }
    }
    capture(id){
      if(id!==this.version)return;
      this.raf=requestAnimationFrame(()=>this.capture(id));
      const t=performance.now();
      if(this.busy||this.paused||document.hidden||video.readyState<2||
        t-this.lastFrame<39||video.currentTime===this.videoTime)return;
      this.busy=true;this.lastFrame=t;this.videoTime=video.currentTime;
      const epoch=this.epoch;
      createImageBitmap(video).then(image=>{
        if(this.version!==id){image.close();return;}
        if(this.paused||epoch!==this.epoch){image.close();this.busy=false;return;}
        this.worker.postMessage({image,t,epoch},[image]);
      }).catch(()=>{if(this.version===id)this.fail("攝像頭畫面無法讀取。請重新校準。");});
    }
    accept({points,world,aspect,t}){
      const now=performance.now();
      if(now-t>320)points=[];
      const result=this.tracker.sample(points,aspect,t,this.phase,world);
      if(!this.active){
        skeleton($("overlay"),points,this.full);
        $("progress").value=result.progress;message("info",result.text);
        if(this.tracker.ready)this.finish(true);
        return;
      }
      if($("collapse").getAttribute("aria-expanded")==="true")skeleton($("skeleton"),points,this.full);
      if(result.seen)this.seen=t;
      this.visible=result.seen;
      const c=result.controls;
      if(c.event){this.note=EchoMotion.actions[c.event];this.noteUntil=now+420;}
      else if((c.yawStep||c.pitchStep)&&now>=this.noteUntil){
        this.note=this.phase==="fight"?"瞄準":"轉身";this.noteUntil=now+240;
      }
      // A render can fall between two samples. Consume each action once.
      if(result.seen){
        c.event||=this.controls.event;
        c.yawStep+=this.controls.yawStep;c.pitchStep+=this.controls.pitchStep;
      }
      this.controls=c;
    }
    suspend(paused){
      if(!this.active||this.paused===paused)return;
      this.paused=paused;this.epoch++;this.controls=EchoMotion.idle();
      this.tracker.reset();this.phase="idle";this.visible=false;this.seen=performance.now();
      live.hidden=true;
      for(const track of this.stream.getVideoTracks())track.enabled=!paused;
    }
    get stale(){return this.active&&performance.now()-this.seen>270;}
    get lost(){return !this.visible||this.stale;}
    read(phase){
      if(!this.active||this.paused||dialog.open)return EchoMotion.idle();
      if(phase!==this.phase){
        this.epoch++;this.phase=phase;this.controls=EchoMotion.idle();
      }
      const now=performance.now(),lost=this.lost;
      live.hidden=false;live.dataset.lost=String(lost);
      const input=lost?EchoMotion.idle():{...this.controls};
      this.controls.event="";this.controls.yawStep=this.controls.pitchStep=0;
      const degrees=Math.round(input.bodyAngle*180/Math.PI);
      message("bearing",this.turnLabel+"　"+(degrees<0?"左 ":degrees>0?"右 ":"")+Math.abs(degrees)+"°");
      $("pace").value=input.forward;
      const state=input.note||(this.noteUntil>now?this.note:input.run?"奔跑":input.forward?"前進":
        input.right?"側移":this.full?"全身":"上半身");
      message("state",lost?"請回到畫面":state);
      if(lost&&now-this.seen>1400&&phase!=="idle"){
        this.suspend(true);this.onLost?.("未能看清身體，已暫停。請回到鏡頭中央再繼續。");
      }
      return input;
    }
  }
  EchoMotion.camera=new Camera();
})();
