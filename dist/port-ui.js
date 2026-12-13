(()=>{
  "use strict";
  const {clamp}=EchoSim;
  function open({shell,view,mixer,mouse,name,reduced,first,storage,exit}){
    const $=id=>document.getElementById("port"+(id?"-"+id:""));
    const panel=$(""),field=$("field"),touch=matchMedia("(pointer:coarse)").matches;
    const match=new EchoPort.Match(view.game.level,(event,pan)=>mixer.effect(event,pan),view.avatar);
    let moving=!reduced;
    try{const pref=storage?.getItem("echo-port-motion");if(pref)moving=pref==="on";}catch{}
    match.first=first;match.motion=moving?.65:0;
    const held=new Set(),bindings=[],pointers=new Map(),walk={x:0,y:0},look={x:0,y:0};
    let mouseFire=false,touchAim=false,stopped=false;
    let last=null,lastDraw=-Infinity,dirty=true,phase="",lastCount=30;
    function listen(node,type,fn){node.addEventListener(type,fn);bindings.push(()=>node.removeEventListener(type,fn));}
    function show(el,str){if(el.textContent!==str)el.textContent=str;}
    function clear(){
      held.clear();pointers.clear();mouseFire=touchAim=false;
      match.orbit=null;match.panX=match.panY=0;$("reticle").hidden=false;
      walk.x=walk.y=look.x=look.y=0;
      for(const key of ["walk","look"])$(key).firstElementChild.style.transform="";
      $("aim").setAttribute("aria-pressed","false");
    }
    const controls={
      node:field,
      clear,
      escape:pause,
      down(e){
        if(e.button===2)match.beginOrbit();
        else if(e.button===0&&!match.orbit){mouseFire=true;match.pulse();}
      },
      up(e){
        if(e.button===0)mouseFire=false;
        if(e.button===2)match.endOrbit();
      },
      move(dx,dy){match.look(dx*3.45/view.w,dy*2.08/view.h);}
    };
    function updateButtons(){
      show($("view"),match.first?"越肩視角":"第一人稱");
      $("motion").setAttribute("aria-pressed",String(moving));
      show($("motion"),moving?"晃動開":"晃動關");
      show($("sound"),mixer.muted?"聲音關":"聲音開");$("sound").disabled=!mixer.Context;
    }
    function updatePanel(){
      const m=match,s=m.status;
      if(s===phase)return;
      phase=s;panel.dataset.phase=s;
      const playing=s==="playing";
      mouse.use(playing&&!touch?controls:null);
      $("card").hidden=playing;$("pause").hidden=!playing;
      $("cheer").hidden=!m.nailong||s==="paused";
      show($("cheer"),touch?"賣萌":"賣萌 (C)");
      $("touch").hidden=!playing;
      if(!playing){
        clear();
        const won=m.playerScore>m.botScore;
        const result=m.playerScore===m.botScore?"平手！":won?"你贏了！":"奶龍氣球獲勝";
        show($("heading"),s==="paused"?"對戰暫停":s==="over"?result:"奶龍氣球賽 · 30 秒");
        show($("rule"),s==="over"?name+"  "+m.playerScore+"  ·  "+m.botScore+"  奶龍氣球。對戰獨立計分，解謎進度已保留。":
          "擊中奶龍氣球或攔截橙球得 1 分。被橙球碰到，對方得 1 分。");
        show($("instructions"),s==="over"?"":touch?"左搖桿移動，推到底奔跑。右側拖動轉向，點按發球。":
          "滑鼠轉向，左鍵發球，右鍵環顧，F 放大。WASD 移動，Shift 奔跑。按住 Alt 點選按鈕。");
        show($("start"),s==="paused"?"繼續對戰":s==="over"?"再來一局":"開始對戰");
      }
      updateButtons();mixer.follow(m);dirty=true;
    }
    function play(){
      clear();match.play();last=null;lastCount=Math.ceil(EchoPort.life-match.time);
      updatePanel();field.focus?.({preventScroll:true});
      match.aimAt(.5,.5);
    }
    function pause(){
      if(match.status!=="playing")return;
      match.pause();updatePanel();
    }
    function leave(){
      if(stopped)return;
      stopped=true;mouse.use(null);clear();
      for(const unbind of bindings)unbind();
      panel.hidden=true;shell.classList.remove("in-port");
      view.setMatch(null);
      if(window.location.search){
        const q=new URLSearchParams(window.location.search);
        if(q.has("arena")){
          q.delete("arena");
          try{history.replaceState(null,"",window.location.pathname+(q.size?"?"+q:"")+window.location.hash);}catch{}
        }
      }
      exit();
    }
    function switchView(){match.switchView();updateButtons();dirty=true;}
    function audio(){mixer.toggle();updateButtons();}
    function key(e,down){
      const k=e.code;
      if(k==="Tab"||k==="Enter"||(k==="Space"&&e.target?.closest?.("button")))return;
      if(!["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowLeft","ArrowDown","ArrowRight","ShiftLeft","ShiftRight","Space","KeyM","KeyV","Escape","KeyJ","KeyL","KeyK","KeyI","KeyP","KeyF","KeyC"].includes(k))return;
      e.preventDefault();
      if(!down){held.delete(k);return;}
      if(e.repeat)return;
      if(k==="Escape"||k==="KeyP"){
        if(match.status==="playing")pause();
        else if(k==="Escape")leave();else if(match.status==="paused")play();
        return;
      }
      if(k==="KeyV"){switchView();return;}
      if(k==="KeyC"){match.cheer();return;}
      if(k==="KeyM"){audio();return;}
      if(match.status==="playing"){
        held.add(k);if(k==="Space")match.pulse();
      }else if(k==="Space")play();
    }
    listen($("start"),"click",play);listen($("leave"),"click",leave);listen($("pause"),"click",pause);
    listen($("view"),"click",switchView);listen($("sound"),"click",audio);
    listen($("cheer"),"click",()=>match.cheer());
    listen($("motion"),"click",()=>{
      moving=!moving;match.motion=moving?.65:0;updateButtons();
      try{storage?.setItem("echo-port-motion",moving?"on":"off");}catch{}
    });
    listen($("aim"),"click",()=>{
      touchAim=!touchAim;$("aim").setAttribute("aria-pressed",String(touchAim));
    });
    listen(panel,"contextmenu",e=>e.preventDefault());
    function stick(node,e,v){
      const rect=node.getBoundingClientRect(),radius=Math.max(1,rect.width*.36);
      const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
      const length=Math.hypot(x,y),r=Math.max(radius,length);
      v.x=length<5?0:x/r;v.y=length<5?0:y/r;
      node.firstElementChild.style.transform="translate("+v.x*radius+"px,"+v.y*radius+"px)";
    }
    for(const id of ["field","walk","look","fire"]){
      const node=$(id),axis=id==="walk"?walk:id==="look"?look:null;
      listen(node,"pointerdown",e=>{
        if(match.status!=="playing"||id==="field"&&e.pointerType!=="touch"&&!touch)return;
        e.preventDefault();
        try{node.setPointerCapture?.(e.pointerId);}catch{}
        pointers.set(e.pointerId,{id,x:e.clientX,y:e.clientY,turn:e.pointerType==="touch"||e.button===2});
        if(axis){stick(node,e,axis);return;}
        if(e.pointerType==="touch")panel.classList.add("touch-port");
        if(id==="fire"||e.pointerType!=="touch"&&e.button===0){
          if(id==="field")mouseFire=true;match.pulse();
        }
        if(e.button===2)match.beginOrbit();
      });
      listen(node,"pointermove",e=>{
        const old=pointers.get(e.pointerId);
        if(match.status!=="playing")return;
        if(!old)return;
        if(axis){stick(node,e,axis);return;}
        if(!old.turn)return;
        match.look((e.clientX-old.x)*(match.orbit?6.8:3.12)/view.w,(e.clientY-old.y)*2.08/view.h);
        old.x=e.clientX;old.y=e.clientY;
      });
      for(const event of ["pointerup","pointercancel","lostpointercapture"])listen(node,event,e=>{
        if(!pointers.delete(e.pointerId))return;
        if(axis){axis.x=axis.y=0;node.firstElementChild.style.transform="";}
        if(id==="field"){mouseFire=false;match.endOrbit();}
      });
    }
    function hud(){
      const m=match,n=Math.ceil(EchoPort.life-m.time);
      show($("clock"),"00:"+String(n).padStart(2,"0"));$("clock").classList.toggle("urgent",n<=7);
      show($("mine"),String(m.playerScore));show($("theirs"),String(m.botScore));
      $("reticle").hidden=!touch&&!mouse.active;
      $("reticle").classList.toggle("locked",m.onTarget);
      $("reticle").classList.toggle("scored",m.hit>0);
      $("reticle").style.setProperty("--spread",(m.zoom?9:13)+m.kick*6+"px");
      $("shield").style.opacity=String(Math.min(1,m.shield*1.45));
      $("shield").style.setProperty("--edge",m.side<-.18?"0%":m.side>.18?"100%":"50%");
      const power=Math.round((1-m.heat)*100)+"%";
      show($("percent"),power);$("fill").style.width=power;
      show($("label"),m.recharge?"充能中":"光球能量");
      $("fill").classList.toggle("charging",!!m.recharge);
      const arrow=$("direction");arrow.hidden=true;
      let closest=Infinity;
      for(const b of m.bots){
        if(!b.active||b.tag)continue;
        const delta=b.p.clone().sub(m.eye),d=delta.length(),point=b.p.clone().project(m.camera);
        if(d>=closest)continue;
        if(point.z<1&&Math.abs(point.x)<.91&&Math.abs(point.y)<.87){
          if(b.charge){arrow.hidden=true;break;}
          continue;
        }
        closest=d;arrow.hidden=false;
        const x=delta.dot(m.right),y=delta.dot(m.forward);
        arrow.style.transform="rotate("+Math.atan2(x,y)+"rad)";
      }
    }
    function frame(now){
      const m=match;
      const dt=last===null?0:clamp((now-last)/1000,0,.28);last=now;
      if(m.status==="playing"){
        const down=(...keys)=>Number(keys.some(k=>held.has(k)));
        const x=down("KeyD","ArrowRight")-down("KeyA","ArrowLeft")+walk.x;
        const z=down("KeyW","ArrowUp")-down("KeyS","ArrowDown")-walk.y;
        const yaw=down("KeyL")-down("KeyJ")+look.x,tilt=down("KeyK")-down("KeyI")+look.y;
        if(yaw||tilt)m.look(yaw*2.09*dt,tilt*1.61*dt);
        const fire=mouseFire||down("Space")||[...pointers.values()].some(p=>p.id==="fire");
        m.advance(dt,{x,z,fire,run:down("ShiftLeft","ShiftRight")||Math.hypot(walk.x,walk.y)>.9,aim:touchAim||down("KeyF")});
        const seconds=Math.ceil(EchoPort.life-m.time);
        if(seconds!==lastCount){
          if(seconds<=5&&seconds>0)mixer.effect("tick");
          lastCount=seconds;
        }
        mixer.follow(m);updatePanel();
      }else if(m.trick&&m.status!=="paused"){
        m.advance(dt);
        if(!m.trick)dirty=true;
      }
      const active=m.status==="playing"||(m.trick>0&&m.status!=="paused");
      if(dirty||(active&&now-lastDraw>=(view.soft?1000/26:1000/65))){
        lastDraw=now;dirty=false;view.draw(m.time);hud();
      }else if(m.status==="ready"&&now-lastDraw>1000/24){
        lastDraw=now;view.weather.draw(view,now/1000);
      }
    }
    shell.classList.add("in-port");panel.hidden=false;panel.classList.toggle("touch-port",touch);
    show($("name"),name);view.setMatch(match);updatePanel();hud();
    $("start").focus?.({preventScroll:true});
    return {frame,pause,key,leave};
  }
  EchoPort.open=open;
})();
