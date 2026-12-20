/* Standalone training UI. The ordinary game stays at the map while this is open. */
(()=>{
  "use strict";
  const A=EchoAcademy,motion=EchoMotion.camera;
  function instructor(mixer){
    let version=0,source;
    function stop(){version++;if(source){source.stop();source.disconnect();source=null;}}
    async function speak(key){
      stop();
      if(!mixer.context||mixer.muted||mixer.hidden)return;
      const token=version;
      try{
        const buffer=await mixer.buffer(A.paths[key]||A.fieldPaths[key]);
        if(token!==version||mixer.muted||mixer.hidden)return;
        source=mixer.context.createBufferSource();source.buffer=buffer;
        source.connect(mixer.effectBus);source.start();
      }catch{/* The matching caption is displayed even without audio. */}
    }
    return {speak,stop};
  }
  function open({mouse,mixer,avatar,book,software,lesson,exit,nextName}){
    const $=k=>document.getElementById("ac-"+k),root=document.getElementById("academy");
    const touch=matchMedia("(pointer:coarse)").matches,reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
    const keys=new Set(),voice=instructor(mixer),field=$("field"),pad=$("pad");
    const audioGame={level:{id:EchoAudio.academyTrack},round:1,status:"playing",time:0};
    let screen,s,raf,align={},paused=false,done=false,exited=false,rightLook=false,caption="",capEnd=0,awardEnd=0;
    let last,prevDraw=-1,pointer=null,stick=null,jx=0,jz=0,touchOrbit=false,priorButtons="";
    const handlers=new AbortController();
    const bind=(target,evt,fn)=>target.addEventListener(evt,fn,{signal:handlers.signal});
    const show=(key,value)=>{const node=$(key);if(node.textContent!==value)node.textContent=value;};
    motion.onLost=text=>{
      pause();show("tracking",text);
    };
    const controls={
      node:field,
      clear(){rightLook=false;},
      move(dx,dy){turn(dx,dy);},
      down(e){
        if(e.button===2)rightLook=true;
        if(e.button===0)act(s.lesson?"fire":"skip");
      },
      up(e){if(e.button===2)rightLook=false;},
      escape(){pause();}
    };
    function turn(dx,dy){
      if(!s||paused||done)return;
      const gain=align.on&&s.enemy?.55:s.enemy?.68:1;
      s.look(dx*4.6/screen.w*gain,dy*1.35/screen.h*gain,rightLook||touchOrbit);
    }
    function reset(){
      keys.clear();jx=jz=0;pointer=stick=null;rightLook=touchOrbit=false;
      $("stick").firstElementChild.style.transform="";
    }
    function release(){
      mouse.use(null);mouse.hold(false);reset();voice.stop();
      audioGame.status="paused";mixer.follow(audioGame);
    }
    function dispose(next){
      if(exited)return;
      exited=true;cancelAnimationFrame(raf);handlers.abort();release();screen?.dispose();
      field.replaceChildren();root.hidden=true;book.write("academy/seen",true);
      if(!next)motion.stop();
      exit(next);
    }
    function pause(){
      if(!s||paused||done)return;
      show("tracking","");motion.suspend(true);
      paused=true;release();$("menu").hidden=false;$("resume").focus();
    }
    function resume(){
      if(!paused)return;
      motion.suspend(false);$("menu").hidden=true;paused=false;last=performance.now();audioGame.status="playing";
      mixer.unlock();mixer.follow(audioGame);field.focus();
      if(!touch&&!motion.active)mouse.use(controls);
    }
    function finish(){
      show("subtitle","");
      done=true;release();motion.suspend(true);
      $("finish").hidden=false;show("next-name",nextName);
      show("result",s.short?"練習完成":"新晉特工");
      const list=$("results");list.replaceChildren();
      for(const [k,title] of A.awards){
        const row=document.createElement("span"),earned=book.read("academy/"+k);
        row.textContent=(earned?"✓  ":"○  ")+title;row.dataset.earned=String(!!earned);list.append(row);
      }
      $("feedback").textContent=s.short?"回到原來的一輪，已錄好的分身會保留。":"奶龍　"+A.captions.done;
      $("next").focus();mixer.effect("win");
      if(!s.short)voice.speak("done");
    }
    function event(kind,name){
      if(kind==="voice"){
        caption=A.captions[name];capEnd=performance.now()+Math.max(2300,caption.length*215);
        voice.speak(name);
      }else if(kind==="effect")mixer.effect(name);
      else if(kind==="award"){
        show("unlock","★  "+name+"　已獲得");awardEnd=performance.now()+2400;
      }else if(kind==="stage"){
        // The first stage event fires inside Training's constructor.
        const single=lesson>0;
        show("title",single&&name===6?"練習完成":A.titles[name]);
        show("count",single?"單項練習 · "+(lesson===3?"反彈":A.titles[lesson]):"00　/　特工學院　 "+Math.min(6,name+1)+" / 6");
        $("progress").hidden=single;
        $("progress").style.setProperty("--n",Math.min(6,name+1));
        $("intro-skip").hidden=!!name;root.dataset.lesson=String(name);
        rightLook=touchOrbit=false;align={};priorButtons="";
        if(name>0&&name<6)mixer.effect("switch");
      }
    }
    function start(){
      if(s)return;
      book.write("academy/seen",true);
      $("invite").hidden=true;$("stage").hidden=false;
      const canvas=document.createElement("canvas");field.replaceChildren(canvas);
      screen=new EchoRooftop.Renderer(canvas,$("sky"),avatar,software);
      field.focus();mixer.unlock();mixer.follow(audioGame);
      s=new A.Training(book,event,lesson||0);
      if(!touch&&!motion.active)mouse.use(controls);
      last=performance.now();raf=requestAnimationFrame(frame);
    }
    function act(action){
      if(!s||done||paused)return;
      if(action==="view"){s.first=!s.first;s.align=null;}
      else if(action==="centre"){
        if(s.target)s.align={...s.target,y:s.target.y||1,until:s.t+.65};
      }else if(action==="orbit"){
        touchOrbit=!touchOrbit;if(touchOrbit)s.look(.55,0,true);
      }else if(action==="fire"&&s.lesson===3)return;
      else s.action(action,align);
    }
    const mapping={KeyQ:"orbit",KeyV:"view",KeyC:"centre",KeyF:"fire",Space:"jump",KeyX:"block",KeyZ:"roll",KeyR:"rewind"};
    function key(e,down){
      if(motion.configuring)return;
      if(e.code==="Escape"&&down&&!e.repeat){
        e.preventDefault();
        if(!s||done)dispose(false);else if(paused)resume();else pause();
        return;
      }
      if(paused||!s||done)return;
      if(e.code==="AltLeft"||e.code==="AltRight"){e.preventDefault();mouse.hold(down);return;}
      if(e.ctrlKey||e.metaKey||e.altKey&&down)return;
      if(!down){keys.delete(e.code);return;}
      if(e.code==="KeyM"&&!e.repeat){mixer.toggle();return;}
      if(e.code==="Space"||e.code.startsWith("Arrow"))e.preventDefault();
      keys.add(e.code);
      if(!s.lesson&&(e.code==="Space"||e.code==="Enter"))act("skip");
      else if(mapping[e.code]&&!e.repeat&&!mouse.retry)act(mapping[e.code]);
    }
    function buttons(list){
      const fingerprint=JSON.stringify(list);
      if(priorButtons===fingerprint)return;
      priorButtons=fingerprint;pad.replaceChildren();
      for(const [action,label] of list){
        const button=document.createElement("button");button.textContent=label;
        button.onpointerdown=e=>{e.preventDefault();act(action);};
        button.onclick=e=>{if(!e.detail)act(action);};
        pad.append(button);
      }
    }
    function hud(now){
      const l=s.lesson,aim=s.enemy&&!s.orbit;
      let hint=s.hint,guide="";
      if(l===1){
        if(touch){
          if(s.reached&&s.turned&&!s.sprinted)hint="把左邊搖桿推到底，試試奔跑";
          if(s.reached&&s.turned&&s.sprinted&&!s.looked)hint="點「環顧」看向旁邊，再點一次回位";
        }
        guide=touch?"左側搖桿移動　右側滑動轉身":"WASD 移動　Shift 奔跑　滑鼠轉向　右鍵或 Q 環顧";
      }
      if(l===2){
        if(align.on&&aim&&s.t>=s.readyAt)hint="已瞄準！"+(touch?"輕點發球":"按左鍵或 F 發球");
        guide="氣球 "+s.hits+" / 3　"+(s.t<s.readyAt?"冷卻中":touch?"滑動轉向　輕點發球":"滑鼠轉向　C 對準目標　左鍵 / F 發球");
      }
      if(l===3){
        const close=s.incoming?.progress>.66;
        if(close)hint=s.dodged?(touch?"現在反彈！":"現在按 X 反彈！"):(touch?"現在跳躍或翻滾！":"現在按空白鍵或 Z！");
        guide=touch?"留意來球，沒有生命值懲罰":"空白鍵 跳躍　Z 翻滾　X 反彈";
      }
      if(l===4||l===5){
        if(aim&&align.on)hint=touch?"已瞄準！輕點發球":"已瞄準！左鍵或 F 發球";
        if(touch)hint=hint.replace("按 R","按倒帶");
        guide=touch?"左側移動　右側轉身":s.enemy?"中央準星變紅時按左鍵或 F":"WASD 移動　R 倒帶　C 看向目標";
      }
      if(!l)guide=touch?"輕點略過開場":"空白鍵略過開場";
      if(s.orbit)hint=touchOrbit?touch?"再點一下環顧回位":"再按 Q 回到身後":touch?"再點一下環顧回位":"放開右鍵回到身後";
      if(motion.active){
        const forward=motion.full?"原地輕踏前進":"輕抬左手前進";
        if(l===1){
          hint=!s.reached?forward+"，走到光圈":!s.turned?"轉動肩膀，面向奶龍":
            !s.sprinted?(motion.full?"加快原地踏步奔跑":"左手抬到肩高奔跑"):
            s.orbit?"放低左手回位":"向左平伸左手，試試環顧";
          guide=forward+"　左右傾身側移　轉身改變方向";
        }else if(l===3){
          const move=s.dodged?"雙臂在胸前交叉反彈":motion.full?"屈膝翻滾或輕跳":"左手向左平伸翻滾";
          hint=(s.incoming?.progress>(s.dodged?.72:.83)?"現在！":"泡泡靠近時，")+move;
          guide="放下雙手再做下一個動作";
        }else if(s.enemy){
          hint=align.on?"已瞄準！抬左手發球":"轉身對準目標，右手在胸前微調準星";
          guide=(l===2?"氣球 "+s.hits+" / 3　":"")+(s.t<s.readyAt?"冷卻中":"左手抬到胸口發球，放低再抬");
        }else if(l>=4){
          hint=hint.replace("按 R","雙手舉高一秒");
          guide=forward+"　轉身改變方向　雙手舉高一秒倒帶";
        }else guide="放鬆雙手，準備開始";
      }
      show("hint",hint);show("keys",guide);
      show("subtitle",now<capEnd?"奶龍　"+caption:"");
      const audio=$("audio"),enabled=String(!mixer.muted);
      if(audio.getAttribute("aria-pressed")!==enabled){
        audio.setAttribute("aria-pressed",enabled);
        show("audio-state",mixer.muted?"聲音關":"聲音開");
      }
      show("lock",motion.active?(motion.full?"全身體感":"上半身體感")+" · 轉身 "+motion.turnLabel:touch?"":mouse.alt?"放開 Alt 返回訓練":mouse.retry?"點一下場景重新鎖定滑鼠":
        mouse.fallback?"視窗內轉向　J / L 左右　I / K 高低　C 對準":"Esc 暫停　Alt 選單");
      $("unlock").hidden=now>awardEnd;
      const cursor=$("sight");cursor.hidden=!l||!!s.orbit;
      cursor.dataset.state=s.flash?"hit":align.on&&aim?"red":aim?"free":"dot";
      const m=$("marker");m.hidden=!s.target||!!s.orbit||s.rewindTime>0||l===3;
      if(!m.hidden){
        const behind=Math.abs(align.yaw)>1.49,side=behind||Math.abs(align.px)>.9;
        const x=behind?Math.sign(align.yaw):align.px;
        const y=behind?0:align.py;
        m.style.left=Math.min(91,Math.max(9,50+50*x))+"%";
        m.style.top=Math.min(73,Math.max(21,50-50*y-(side?0:12)))+"%";
        const name=s.enemy?l===2?"氣球 "+(s.hits+1):"守衛":l===1?s.reached?"奶龍":"集合":s.opened?"時間核心":s.target===A.pads[0]?"A":"B";
        show("marker",side?(align.yaw>0?"向右轉":"向左轉"):name);
      }
      root.classList.toggle("ac-rewind",s.rewindTime>0);
      root.classList.toggle("ac-slow",s.incoming?.progress>.63);
      if(touch||mouse.fallback){
        const list=[];
        if(l===1)list.push(["orbit",touchOrbit?"回位":"環顧"]);
        if(l===3)list.push(...(s.dodged?[["block","反彈"]]:[["jump","跳躍"],["roll","翻滾"]]));
        else if(s.enemy)list.push(["fire","發球"]);
        if(l>=4&&!s.echo&&!s.enemy)list.push(["rewind","倒帶"]);
        if(l&&l!==3)list.push(["centre","對準"]);
        buttons(list);
      }else buttons([]);
    }
    function frame(now){
      if(exited||done)return;
      raf=requestAnimationFrame(frame);
      if(paused||document.hidden)return;
      const dt=(now-last)/1000;last=now;
      const held=(...codes)=>+codes.some(code=>keys.has(code));
      const phase=!s.lesson||s.rewindTime||s.beat?"idle":s.lesson===3?"defence":
        s.enemy?"fight":s.lesson===1?"training":"walk";
      const pose=motion.read(phase);
      if(paused)return;
      if(pose.event)act(pose.event==="reflect"?"block":pose.event);
      const input={
        forward:pose.forward+held("KeyW","ArrowUp")-held("KeyS","ArrowDown")+jz,
        right:pose.right+held("KeyD","ArrowRight")-held("KeyA","ArrowLeft")+jx,
        run:pose.run||held("ShiftLeft","ShiftRight")||Math.hypot(jx,jz)>.84,
        yawStep:pose.yawStep,pitchStep:pose.pitchStep,
        orbit:pose.orbit||rightLook||touchOrbit,turn:pose.turn+held("KeyL")-held("KeyJ"),tilt:pose.tilt+held("KeyK")-held("KeyI")
      };
      s.update(dt,input);audioGame.time=s.t;
      if(s.lesson===6){finish();return;}
      if(now-prevDraw<(software?32:13))return;
      prevDraw=now;align=screen.place(s,reduced);screen.draw(s);hud(now);
    }
    function joy(e){
      const box=$("stick").getBoundingClientRect(),radius=box.width*.39;
      const dx=e.clientX-box.left-box.width/2,dy=e.clientY-box.top-box.height/2;
      const scale=Math.max(radius,Math.hypot(dx,dy));jx=dx/scale;jz=-dy/scale;
      $("stick").firstElementChild.style.transform="translate("+jx*radius+"px,"+(-jz*radius)+"px)";
    }
    bind($("stick"),"pointerdown",e=>{stick=e.pointerId;$("stick").setPointerCapture(stick);joy(e);});
    bind($("stick"),"pointermove",e=>{if(e.pointerId===stick)joy(e);});
    bind($("stick"),"lostpointercapture",()=>{stick=null;jx=jz=0;$("stick").firstElementChild.style.transform="";});
    bind(field,"pointerdown",e=>{
      if(e.pointerType!=="touch")return;
      field.setPointerCapture(e.pointerId);pointer={id:e.pointerId,x:e.clientX,y:e.clientY,total:0};
    });
    bind(field,"pointermove",e=>{
      if(pointer?.id!==e.pointerId)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
      pointer.total+=Math.hypot(dx,dy);pointer.x=e.clientX;pointer.y=e.clientY;turn(dx,dy);
    });
    bind(field,"pointerup",e=>{if(pointer?.id===e.pointerId&&pointer.total<9)act(s.lesson?"fire":"skip");pointer=null;});
    bind(field,"pointercancel",()=>{pointer=null;});
    bind(field,"contextmenu",e=>e.preventDefault());
    bind(window,"resize",()=>screen?.resize());bind(window,"blur",pause);
    bind(document,"visibilitychange",()=>{if(document.hidden)pause();});
    bind(document,"keydown",e=>key(e,true));bind(document,"keyup",e=>key(e,false));
    for(const [id,fn] of Object.entries({start,skip:()=>dispose(false),home:()=>dispose(false),
      map:()=>dispose(false),leave:()=>dispose(false),next:()=>dispose(true),resume,pause,
      audio:()=>mixer.toggle(),"intro-skip":()=>act("skip")}))bind($(id),"click",fn);
    const adjust=()=>motion.open(0,()=>{if(s)resume();else start();});
    bind($("motion"),"click",adjust);
    bind($("adjust"),"click",adjust);
    bind($("controls"),"click",()=>{pause();adjust();});
    root.hidden=false;root.classList.toggle("ac-mobile",touch);$("menu").hidden=$("finish").hidden=true;
    $("stage").hidden=true;$("invite").hidden=false;
    if(lesson!=null)start();else $("start").focus({preventScroll:true});
    return {leave:()=>dispose(false)};
  }
  Object.assign(A,{open,instructor});
})();
