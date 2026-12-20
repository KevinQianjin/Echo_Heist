(() => {
  "use strict";
  const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
  const fieldBounds=EchoDispatch.mountField($("#field-ui"));
  const icons=Object.fromEntries($$("#fh-glyphs [data-symbol]").map(node=>[node.dataset.symbol,node.firstElementChild]));
  function setIcon(el,name){
    if(!el||!icons[name])return;
    el.classList.add("ico");el.setAttribute("aria-hidden","true");
    el.replaceChildren(icons[name].cloneNode(true));
  }
  $$("[data-icon]").forEach(e=>setIcon(e,e.dataset.icon));
  const {levels,createMission,pulse}=EchoCampaign;
  const progressKey="echo-heist-campaign-v1";
  const validId=EchoRecords.validLevel;
  function readProgress(){
    try{
      const saved=JSON.parse(localStorage.getItem(progressKey)||"{}");
      const ids=arr=>Array.isArray(arr)?arr.filter(validId):[];
      return {current:validId(saved.current)?saved.current:1,completed:ids(saved.completed),polyuCompleted:ids(saved.polyuCompleted)};
    }catch{return {current:1,completed:[],polyuCompleted:[]};}
  }
  function linkedLevel(){
    const match=/^#op-(\d+)(-polyu)?$/.exec(window.location?.hash||"");
    if(!match||!validId(Number(match[1])))return null;
    return {id:Number(match[1]),quiz:!!match[2]};
  }
  let storage;try{storage=window.localStorage;}catch{}
  let avatar="courier";
  try{
    const saved=storage?.getItem("echo-heist-avatar-v1");
    if(Object.hasOwn(EchoCast.names,saved))avatar=saved;
  }catch{}
  const cameraKey="echo-heist-view-v2";
  function savedCamera(){
    if(sim.level.car)return "follow";
    try{
      const saved=storage?.getItem(cameraKey)??storage?.getItem("echo-heist-camera-v1");
      if(["overhead","isometric","follow","first"].includes(saved))return saved;
    }catch{}
    return "follow";
  }
  const library=new EchoQuiz.Library(storage),book=new EchoRecords.Book(storage);
  function enableLinkedQuiz(){
    if(!library.configure({...library.settings,enabled:true}))library.configure({enabled:true,subject:"mixed",source:"practice",excluded:[]});
  }
  const query=window.location?.search?new URLSearchParams(window.location.search):null;
  const watchLink=query?.get("watch")==="bot";
  const firstLink=query?.get("camera")==="first";
  const linkedAvatar=query?.get("avatar");
  const linkedCamera=["first","follow","overhead","isometric"].includes(query?.get("camera"))?query.get("camera"):null;
  if(!watchLink&&Object.hasOwn(EchoCast.names,linkedAvatar))avatar=linkedAvatar;
  const link=watchLink?null:linkedLevel()||(query?.get("arena")==="7"?{id:7,quiz:library.settings.enabled}:null),saved=readProgress(),completed=new Set(saved.completed),polyuCompleted=new Set(saved.polyuCompleted);
  function syncClears(){
    const latest=readProgress();
    for(const id of latest.completed)completed.add(id);
    for(const id of latest.polyuCompleted){polyuCompleted.add(id);completed.add(id);}
    for(const level of levels){
      if(book.medal(level.id,"polyu"))polyuCompleted.add(level.id);
      if(polyuCompleted.has(level.id)||book.medal(level.id,"classic"))completed.add(level.id);
    }
  }
  syncClears();
  function applyRouteMode(route){
    if(route?.quiz||(route==null&&library.settings.enabled&&!library.pool().length))enableLinkedQuiz();
    else if(route&&!route.quiz&&library.settings.enabled)library.configure({...library.settings,enabled:false});
  }
  if(!watchLink)applyRouteMode(link);
  const opening=link?.id||saved.current;
  let sim=createMission(opening),receipt=null,view;
  sim.quizEnabled=library.settings.enabled;
  let attempt=new EchoRecords.Attempt(sim);
  const replayHistory=new EchoReplay.History();let stopReplay=null,duel=null,port=null;
  let watch=null,parked=null,cardRevision=-1,controlState="",demoRequest=null;
  const pausingPanels=new Set(["guide","pause","confirmRetry","levels","intro","settings","awards","ranks","demo","replay","cast","duel"]);
  let boardLevel=opening,boardMode=sim.quizEnabled?"polyu":"classic";
  function writeHash(id=sim.level.id){
    try{window.history.replaceState(null,"","#op-"+String(id).padStart(2,"0")+(sim.quizEnabled?"-polyu":""));}catch{}
  }
  function saveProgress(current){
    try{
      syncClears();
      localStorage.setItem(progressKey,JSON.stringify({current,completed:[...completed].sort(),polyuCompleted:[...polyuCompleted].sort()}));
    }catch{}
  }
  const shell=$("#game-shell"),panel=$("#panel"),keys=new Set(),stick={x:0,y:0};
  const modal=EchoDispatch.mountPanel($("#field-modals"),panel,()=>{
    if(panelMode==="review"&&!sim.review.timeout){closePanel(false);attempt.act("cancel");hud(true);}
    else if(panelMode==="replay")dialog(sim.status==="caught"?"caught":"pause");
    else if(pausingPanels.has(panelMode))closePanel();
  });
  const resultGuard=new EchoInput.ResultGuard();
  const guardedPanels=new Set(["caught","review","won","confirmRetry"]);
  const resultOpen=()=>modal.open&&guardedPanels.has(panelMode);
  for(const event of ["keydown","keyup"])document.addEventListener(event,e=>{
    if(resultGuard.key(e.code,event==="keydown",e.repeat,resultOpen(),performance.now())){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  panel.addEventListener("pointerdown",e=>{resultGuard.press=e.target;},true);
  panel.addEventListener("click",e=>{
    if(resultOpen()&&e.detail>0&&resultGuard.press!==e.target){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  const pad=$("#touch-move"),cameraButtons=$$("[data-camera-mode]");let pid=null;
  let last=performance.now(),accumulator=0,fxTime=0,lastDraw=-1,lastHUD="",lastSerial=0,msgUntil=0,panelMode="",resumeStatus="ready";
  const mixer=new EchoAudio.Mixer(storage,updateSound),cues=new EchoAudio.Cues(mixer);
  const coach=EchoAcademy.instructor(mixer);
  let fieldVoice=book.read("field-voice")!==false,captionUntil=0;
  function coachLine(name,modal=false){
    if(!fieldVoice||!name||watch||offered.has(name))return;
    offered.add(name);
    const caption="奶龍　"+EchoAcademy.fieldCaptions[name];
    if(modal)$("#panel-body").append(element("div","field-quote",caption));
    else{
      const node=$("#fh-caption");node.textContent=caption;node.hidden=false;
      captionUntil=performance.now()+Math.max(2600,caption.length*210);
    }
    coach.speak(name);
  }
  function stopCoach(){
    coach.stop();captionUntil=0;$("#fh-caption").hidden=true;
  }
  let academy=null,lastFailure=null;
  const motion=EchoMotion.camera;
  let pose=EchoMotion.idle();
  function motionInterrupted(reason){
    pose=EchoMotion.idle();
    if(sim.status==="countdown"){goHome();return;}
    if(!modal.open&&sim.status==="playing")dialog("pause");
    if(panelMode==="pause")$("#panel-body").prepend(element("p","record-note",reason));
  }
  function adjustMotion(){
    closePanel(false);mouse.use(null);resetInput();pose=EchoMotion.idle();
    motion.open(1,enabled=>{
      if(enabled){
        attempt.motion=true;
        if(!view.perspective)chooseCamera("follow");
      }
      last=performance.now();accumulator=0;hud(true);
      $("#stage").focus({preventScroll:true});
    },false,()=>dialog("pause"));
  }
  const failures=new Map(),offered=new Set();
  const movementKeys=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","ShiftLeft","ShiftRight"]);
  function startAcademy(lesson=null,returnId=1){
    if(academy||watch||port)return;
    stopCoach();
    if(modal.open)closePanel(false);
    const retry=lesson>0&&sim.status==="caught";
    if(!retry&&sim.status!=="ready")goHome();
    motion.suspend(false);
    mouse.use(null);mouse.hold(false);resetInput();shell.inert=true;
    academy=EchoAcademy.open({mouse,mixer,book,avatar,lesson,software:!!view.soft,
      nextName:(retry?"重試本輪 · ":"前往 ")+String(returnId).padStart(2,"0")+" "+levels[returnId-1].title,
      exit(next){
        academy=null;motion.onLost=motionInterrupted;shell.inert=false;last=performance.now();accumulator=0;
        if(retry&&next){
          if(motion.active&&sim.level.id!==1)motion.stop();
          if(motion.active){
            attempt.motion=true;
            if(!view.perspective)chooseCamera("follow");
          }
          attempt.act("retry");hud(true);$("#stage").focus({preventScroll:true});
        }else if(next)changeLevel(returnId);
        else{goHome();dispatch();hud(true);$("#dispatch-academy").focus({preventScroll:true});}
      }});
  }
  mixer.avatar=avatar;
  const coarse=matchMedia("(pointer:coarse)"),reduced=matchMedia("(prefers-reduced-motion:reduce)");
  const narrowScreen=matchMedia("(max-width:870px)"),stickOption=$("#fh-stick");
  const anyTouch=matchMedia("(any-pointer:coarse)");
  let touchMode=coarse.matches,usedTouch=false;
  function updateMarkerSize(){
    // Separate finger-sized targets from the optional virtual movement stick.
    view.touchTargets=!watch&&sim.status==="playing"&&
      (touchMode||anyTouch.matches||usedTouch||navigator.maxTouchPoints>0||narrowScreen.matches);
    shell.classList.toggle("touch-targets",view.touchTargets);
  }
  function refreshInputMode(){
    const enabled=coarse.matches||(narrowScreen.matches&&stickOption.getAttribute("aria-pressed")==="true");
    if(enabled===touchMode){updateMarkerSize();return;}
    touchMode=enabled;resetInput();
    $("#launch-mouse").classList.toggle("is-touch",touchMode);
    $("#fh-message").hidden=true;
    $$("#objectives li").forEach((el,i)=>{
      const text=sim.level.tasks[i][2];
      el.lastElementChild.textContent=touchMode?EchoLoopUI.touchMessage(text):text;
    });
    hud(true);
  }
  stickOption.onclick=()=>{
    const on=stickOption.getAttribute("aria-pressed")!=="true";
    stickOption.setAttribute("aria-pressed",String(on));
    stickOption.querySelector("span").textContent=on?"關閉搖桿":"開啟搖桿";
    refreshInputMode();
  };
  function element(tag,className,text){
    const e=document.createElement(tag);if(className)e.className=className;
    if(text!==undefined)e.textContent=text;return e;
  }
  function symbol(el,value){if(icons[value])setIcon(el,value);else el.textContent=value;}
  function modeBadge(){
    const active=!!sim.quizEnabled;
    $("#polyu").setAttribute("aria-pressed",String(active));
    $("#polyu").title=active?"PolyU 模式已啟用 · "+EchoQuiz.subjects[library.settings.subject]:"PolyU 模式與題庫";
  }
  function expand(button,opened){
    button.setAttribute("aria-expanded",String(opened));
    document.getElementById(button.getAttribute("aria-controls")).hidden=!opened;
  }
  const options=$("#fh-more"),details=$("#fh-details"),menu=$("#fh-options"),dismiss=$("#fh-dismiss");
  const fieldInputs=$$("#scene,#markers,#touch-move,.fh-mission,#fh-explore,#yard-hud,#bot-controls");
  let menuSince=null;
  function trackStatus(){
    const state=menu.hidden?sim.status:"paused";
    const label=$("#track-state");
    label.textContent=({ready:"待命",countdown:"準備中",playing:"錄製中",paused:"暫停",rewinding:"倒帶中",question:"答題中",review:"確認中",won:"完成",caught:"中斷"})[state];
    label.style.color=state==="playing"?"var(--amber)":"";
  }
  // Suspend the fixed-step clock without altering the mission or a demo's own pause state.
  function showOptions(open){
    if(open===(menuSince!==null))return;
    expand(options,open);dismiss.hidden=!open;motion.suspend(open);
    trackStatus();
    for(const node of fieldInputs)node.inert=open;
    resetInput();
    if(open){
      menuSince=performance.now();
      mouse.use(null);
      menu.querySelector(".fh-menu-scroll").scrollTop=0;
      mixer.setHidden(true);
    }else{
      last=performance.now();lastDraw=-1;
      msgUntil+=last-menuSince;captionUntil+=last-menuSince;menuSince=null;
      mixer.setHidden(document.hidden||!!watch?.paused);
    }
  }
  function fold(){showOptions(false);expand(details,false);}
  for(const toggle of [options,details]){
    toggle.onclick=()=>{
      const next=toggle.getAttribute("aria-expanded")==="false";
      if(toggle===options){expand(details,false);showOptions(next);}
      else{showOptions(false);expand(details,next);}
    };
  }
  // Close before a command opens a modal, enters practice or requests pointer lock.
  menu.addEventListener("click",e=>{if(e.target.closest("button"))showOptions(false);},true);
  dismiss.onclick=()=>{fold();$("#stage").focus({preventScroll:true});};
  document.addEventListener("pointerdown",e=>{
    if(e.target.closest("#fh-more,#fh-options,#fh-dismiss,.fh-brief"))return;
    if(!menu.hidden||!$("#fh-route").hidden)fold();
  },true);
  function loadBrief(){
    fold();
    modeBadge();
    const l=sim.level;shell.dataset.level=String(l.id);
    $("#duel").hidden=!!watch||l.id<5;
    $("#duel").title=l.id===7?"30 秒奶龍氣球練習":"光球對戰";
    $("#duel span").textContent=l.id===7?"光球練習":"光球對戰";
    $("#duel").setAttribute("aria-label",$("#duel").title);
    $(".mission-kicker span").textContent=watch?"示範":"行動";
    $("#you span").textContent=watch?"機器人":"你";
    $("#stage").setAttribute("aria-label",l.title+"立體遊戲場景");
    $("#world").setAttribute("aria-label",l.title+(watch?"。正在觀看機器人闖關。":"。可以使用方向鍵移動，或點選地圖標記。"));
    $(".mission-kicker strong").textContent=String(l.id).padStart(2,"0");
    $("#fh-location").textContent=String(l.id).padStart(2,"0")+"　"+l.title;
    $("#level-name").textContent=l.title;$(".premise").textContent=l.brief;
    $("#loop-steps").hidden=true;
    $("#objectives").hidden=false;
    const objectives=$("#objectives");objectives.replaceChildren();
    for(const [id,icon,text] of l.tasks){
      const li=element("li"),badge=element("span","step-icon");li.dataset.task=id;symbol(badge,icon);
      li.append(badge,element("span",null,touchMode?EchoLoopUI.touchMessage(text):text));objectives.append(li);
    }
    const map=$("#markers"),you=$("#you");map.replaceChildren();
    for(const mark of l.marks){
      const button=element("button","marker is-"+mark.id),badge=element("b");button.type="button";
      button.dataset.place=mark.id;button.disabled=!!watch;
      button.setAttribute("aria-label",mark.label||((mark.symbol==="A"||mark.symbol==="B")?mark.symbol+" ":"")+mark.name);
      symbol(badge,mark.symbol);button.append(badge,element("span",null,mark.name));map.append(button);
    }
    map.append(you);$("#machines").hidden=l.id===1;$("#pulses").hidden=l.id!==3;
    $("#pressure span").textContent=l.id===2?"雙閘壓力":"踏板同步";
    $("#pressure").classList.remove("target-band");
    $("#expert-state").hidden=!l.expert;const contacts=$("#contacts");contacts.replaceChildren();
    if(l.expert)for(const id of l.pads){
      const badge=element("b",null,id==="goal"?"E":id.toUpperCase());badge.dataset.pad=id;badge.title=l.controls[id];contacts.append(badge);
    }
  }
  function presentMission(clock=0,mode=view.mode){
    resetInput();lastHUD="";lastSerial=0;fxTime=clock;
    $("#fh-message").hidden=true;loadBrief();if(view){view.setMission(sim,mode);cameraButtonsState();}
    last=performance.now();accumulator=0;lastDraw=-1;
  }
  let previewId=opening;
  const countdown=$("#launch-countdown"),seconds=$("#launch-seconds");
  function paintCountdown(){
    const value=String(Math.ceil(sim.countdownMs/1000));
    for(const k of $$("#launch-mouse kbd"))k.classList.toggle("held",keys.has(k.dataset.move));
    $("#launch-lock").textContent=motion.active?(motion.full?"原地輕踏前進":"輕抬左手前進")+"　轉身 "+motion.turnLabel:
      !view.perspective?"點選場景標記前往機關":touchMode?"左手移動　右手滑動轉向":mouse.locked?"滑鼠已鎖定　Alt 點選　Esc 暫停":
      mouse.fallback?"視窗內轉向　J / L 左右　I / K 高低":"滑鼠轉向　Alt 點選　Esc 暫停";
    $("#fh-count-progress").value=sim.countdownMs/EchoSim.COUNTDOWN_MS;
    if(seconds.textContent!==value){
      seconds.textContent=value;
      mixer.effect("tick");
    }
  }
  function dispatch(){
    const home=sim.status==="ready"&&!watch,counting=sim.status==="countdown";
    $("#home").hidden=home;
    $("#dispatch").hidden=!home;
    shell.classList.toggle("selecting",home);
    shell.classList.toggle("counting",counting);
    countdown.hidden=!counting;
    $("#stage").inert=home;
    options.disabled=counting;
    if(home||counting)fold();
    for(const el of $$("#duel,#levels,#cast,#polyu,#help"))el.disabled=counting;
    if(home)syncClears();
    paintDispatch(home);
  }
  function modeClears(){
    return sim.quizEnabled?polyuCompleted:new Set(levels.filter(l=>book.medal(l.id,"classic")).map(l=>l.id));
  }
  function modeMedal(id){
    return sim.quizEnabled?book.medal(id,"polyu")||(polyuCompleted.has(id)?"bronze":null):book.medal(id,"classic");
  }
  function paintDispatch(home=shell.classList.contains("selecting")){
    if(!home){renderDispatch(null);return;}
    const mode=sim.quizEnabled?"polyu":"classic";
    renderDispatch({
      selected:previewId,completed:modeClears().size,
      polyu:sim.quizEnabled,subject:EchoQuiz.subjects[library.settings.subject],
      avatar,character:EchoCast.names[avatar],audio:!!mixer.Context,sound:!mixer.muted&&mixer.awake,
      fullscreen:!!document.fullscreenElement,standalone:document.documentElement.hasAttribute("data-standalone"),
      practice:!watchLink&&query?.get("arena")==="7"&&opening===7,
      missions:levels.map(l=>{
        const medal=modeMedal(l.id);
        const best=book.best(l.id,mode);
        return {id:l.id,title:l.title,district:l.district,english:l.english,short:l.short,
          difficulty:[1,2,3,3,4,5,5,4,4,4,5,5][l.id-1],position:EchoCityMap.positions[l.id],
          medal:medal?EchoRecords.medals[medal].name:null,best:best?EchoRecords.duration(best.ticks):null};
      })
    });
  }
  let modeNote;
  function switchDispatchMode(polyu){
    if(sim.status!=="ready"||sim.quizEnabled===polyu)return;
    if(polyu&&!book.read("polyIntro")){dialog("intro");return;}
    if(!library.configure({...library.settings,enabled:polyu})){dialog("settings");return;}
    attempt.act("mode",polyu);
    modeBadge();writeHash(previewId);dispatch();
    const tip=$("#dispatch-note");clearTimeout(modeNote);
    tip.textContent=polyu?"PolyU · "+EchoQuiz.subjects[library.settings.subject]+" · 倒帶、通關各一題":"已切換至普通模式";
    tip.hidden=false;modeNote=setTimeout(()=>{tip.hidden=true;},2600);
  }
  function returnToMap(id){
    motion.stop();pose=EchoMotion.idle();closePanel(false);
    // Reuse the current scene when leaving it. Rebuilding a hidden 3D level slows down Home.
    if(id===sim.level.id){resetInput();sim.reset();fxTime=0;}
    else{
      sim=createMission(id);sim.quizEnabled=library.settings.enabled;
      presentMission(0,savedCamera());
    }
    attempt=new EchoRecords.Attempt(sim);receipt=null;previewId=id;
    writeHash();dispatch();hud(true);
    $("#missions [aria-current=true]")?.focus?.({preventScroll:true});
  }
  function goHome(){
    fold();
    stopCoach();
    port?.leave();
    if(watch)stopWatch();
    if(sim.status!=="ready")returnToMap(sim.level.id);
  }
  $("#fh-return").onclick=$("#home").onclick=$("#port-home").onclick=goHome;
  function changeLevel(id){
    if(watch||!EchoRecords.canPlay(id))return;
    if(id!==1&&motion.active)motion.stop();
    motion.onLost=motionInterrupted;motion.suspend(false);pose=EchoMotion.idle();
    const lens=motion.active?(view.mode==="first"?"first":"follow"):sim.status==="ready"&&id===opening&&linkedCamera;
    closePanel(false);stopCoach();offered.clear();
    previewId=id;sim=createMission(id);sim.quizEnabled=library.settings.enabled;
    sim.beginCountdown();attempt=new EchoRecords.Attempt(sim);attempt.motion=motion.active;receipt=null;dispatch();
    presentMission(0,lens||(sim.level.car||view.game.level.car?savedCamera():view.mode));
    writeHash();saveProgress(id);hud(true);
    $("#stage").focus?.({preventScroll:true});
    $("#launch-mouse").hidden=false;
    $("#launch-mouse").classList.toggle("is-touch",touchMode);
    if(!touchMode&&!view.perspective)$("#launch-lock").textContent="點選場景標記前往機關";
    seconds.textContent="";paintCountdown();
    last=performance.now();
  }
  function watchMission(){
    sim=watch.game;attempt=watch.attempt;receipt=null;
    cardRevision=-1;presentMission(0,parked.demoMode);
    if(view)hud(true);
  }
  function startWatch(quiz,model,level){
    if(watch||modal.open)return;
    parked={sim,attempt,receipt,fxTime,serial:lastSerial,message:$("#fh-message").hidden?"":$("#fh-message").textContent,remaining:msgUntil-performance.now(),
      mode:view.mode,yaw:view.follow.yaw,tilt:view.follow.tilt,manualRoute:view.follow.manualRoute,
      demoMode:firstLink&&watchLink&&window.location.search?"first":view.mode};
    watch=new EchoBotShow.BotShow({model,quiz,level,subject:library.settings.subject});
    dispatch();shell.classList.add("watching");$("#bot-controls").hidden=false;watchMission();
    $("#bot-pause").focus?.({preventScroll:true});
  }
  function clearWatchLink(){
    if(!watchLink||new URLSearchParams(window.location.search).get("watch")!=="bot")return;
    applyRouteMode(null);
    const params=new URLSearchParams(window.location.search);params.delete("watch");params.delete("mode");params.delete("level");
    if(firstLink)params.delete("camera");
    try{window.history.replaceState(null,"",window.location.pathname+(params.size?"?"+params:"")+(window.location.hash||""));}catch{}
  }
  function stopWatch(){
    if(!watch)return;
    const original=parked;watch=null;parked=null;
    sim=original.sim;attempt=original.attempt;receipt=original.receipt;
    dispatch();shell.classList.remove("watching");$("#bot-controls").hidden=true;$("#bot-card").hidden=true;$("#bot-caption").hidden=true;
    $("#bot-card").replaceChildren();
    clearWatchLink();
    mixer.setHidden(!!document.hidden);presentMission(original.fxTime,original.mode);lastSerial=original.serial;
    if(view.perspective){
      view.follow.yaw=original.yaw;view.follow.tilt=original.tilt;
      view.follow.clock=original.fxTime;view.follow.manualRoute=original.manualRoute;
      view.draw(original.fxTime);
    }
    if(original.message&&original.remaining>0){showMsg(original.message);msgUntil=performance.now()+original.remaining;}
    hud(true);$(sim.status==="ready"?"#dispatch-demo":"#watch-bot").focus?.({preventScroll:true});
  }
  function pauseWatch(paused){
    if(!watch||watch.finished)return;
    watch.paused=paused;last=performance.now();accumulator=0;
    mixer.setHidden(!!document.hidden||paused);paintWatch();
  }
  function paintWatch(){
    const controls=[watch.paused,watch.finished,watch.speed].join("|");
    if(controlState!==controls){
      controlState=controls;
      const pause=$("#bot-pause"),speed=$("#bot-speed");
      pause.disabled=speed.disabled=watch.finished;
      $("#fh-bot-state").textContent=watch.paused?"繼續":"暫停";pause.setAttribute("aria-pressed",String(watch.paused));
      $("#fh-bot-rate").textContent=watch.speed+"×";speed.setAttribute("aria-label","播放速度 "+watch.speed+" 倍，點選切換");
    }
    const caption=$("#bot-caption");
    let note=watch.pilot.note;
    if(watch.phase==="between")note="取得"+EchoRecords.medals[watch.results.at(-1).medal].name+"，準備進入下一關";
    if(watch.paused)note="示範已暫停";
    const text=(watch.singleLevel?"第 "+sim.level.id+" 關示範":"第 "+sim.level.id+" / "+watch.levelCount+" 關")+"　"+note;
    caption.hidden=watch.phase==="question"||watch.finished;
    if(caption.textContent!==text)caption.textContent=text;
    if(cardRevision!==watch.revision){
      cardRevision=watch.revision;
      EchoBotShow.paintCard($("#bot-card"),watch,level=>{
        const {model,quiz,library:bank}=watch;
        watch=new EchoBotShow.BotShow({model,quiz,level,subject:bank.settings.subject});watchMission();
        $("#bot-pause").focus?.({preventScroll:true});
      });
    }
  }
  function machineHUD(){
    if(sim.level.id===1)return;
    if(sim.level.expert){
      const r=sim.readout(),pressure=$("#pressure");
      $("#pressure span").textContent=r.label;$("#pressure strong").textContent=r.value;
      $("#pressure i b").style.width=(r.fill*100).toFixed(1)+"%";
      pressure.classList.toggle("target-band",!!r.band);
      $("#expert-cue").textContent=r.detail;
      for(const badge of $("#contacts").children)badge.classList.toggle("on",sim.active(badge.dataset.pad));
      return;
    }
    const r=EchoLoopUI.pressure(sim);
    $("#pressure span").textContent=r.label;
    $("#pressure strong").textContent=r.value;
    $("#pressure i b").style.width=Math.round(r.fill*100)+"%";
    if(sim.level.id!==3)return;
    $$("#pulses .pulse").forEach((row,i)=>{
      const p=pulse(sim.time,sim.level.beams[i].offset);
      row.dataset.signal=p.live?"live":p.warning?"soon":"safe";
      row.lastElementChild.textContent=(p.live?"封鎖 ":p.warning?"即將啟動 ":"通行 ")+p.remaining.toFixed(1)+"s";
    });
  }
  function updateSound(){
    const b=$("#sound"),on=!mixer.muted&&mixer.awake;
    const label=!mixer.Context?"此瀏覽器未支援遊戲音訊":on?"全部靜音":"開啟音樂與音效";
    setIcon($("#fh-speaker"),on?"sound":"muted");b.disabled=!mixer.Context;
    b.setAttribute("aria-pressed",String(on));b.setAttribute("aria-label",label);
    $("#fh-audio").setAttribute("aria-pressed",String(on));
    $("#fh-audio").disabled=!mixer.Context;
    setIcon($("#fh-menu-speaker"),on?"sound":"muted");
    $("#fh-audio-label").textContent=on?"全部靜音":"開啟聲音";
    const status=$("#volume-status");
    if(status){
      const button=status.querySelector("button");
      status.querySelector("strong").textContent=!mixer.Context?"瀏覽器不支援音訊":mixer.muted?"已全部靜音":on?"聲音已開啟":"聲音尚未開啟";
      button.textContent=mixer.muted?"解除靜音":on?"全部靜音":"開啟聲音";
      button.disabled=!mixer.Context;button.setAttribute("aria-pressed",String(on));
    }
    b.title=label+"（M）。可在暫停選單分別調整音量。";
    if(view&&sim.status==="ready"&&!watch)paintDispatch();
  }
  function volumeControls(body){
    const group=element("fieldset","volume-mix");group.append(element("legend",null,"音量"));
    const status=element("div","volume-status"),state=element("strong");
    status.id="volume-status";state.setAttribute("role","status");
    status.append(state,btn("全部靜音",()=>mixer.toggle()));group.append(status);
    for(const [key,title] of [["music","背景音樂"],["effects","遊戲音效"]]){
      const row=element("label","volume-row"),range=element("input"),out=element("output");
      range.type="range";range.name=key+"-volume";range.min="0";range.max="100";range.step="1";
      range.value=String(mixer.mix[key]);out.textContent=range.value+"%";
      range.oninput=()=>{const value=Number(range.value);mixer.setVolume(key,value);out.textContent=value+"%";};
      range.onchange=()=>{if(key==="effects")mixer.effect("switch");};
      row.append(element("span",null,title),range,out);group.append(row);
    }
    const label=element("label","field-switch"),box=element("input");
    box.type="checkbox";box.checked=fieldVoice;
    box.onchange=()=>{fieldVoice=box.checked;book.write("field-voice",fieldVoice);if(!fieldVoice)stopCoach();};
    label.append(box,element("span",null,"奶龍闖關提示及配音"));group.append(label);body.append(group);updateSound();
  }
  function primary(){
    if(watch||modal.open||sim.status!=="playing")return;
    if(sim.yard.running){dialog("confirmRetry");return;}
    attempt.act("rewind");hud(true);
  }
  $("#yard-retry").onclick=primary;
  function engage(){
    if(watch||modal.open||!sim.canEngage)return;
    attempt.act("engage");hud(true);
    $("#stage").focus({preventScroll:true});
  }
  $("#early-fight").onclick=engage;
  function restart(){changeLevel(sim.level.id);}
  function action(){
    if(watch||sim.status!=="playing"||modal.open)return;
    if(sim.near()==="vent"&&!view.ventVisible()){
      showMsg("留在貨櫃上，抵達三樓後再離開。");return;
    }
    attempt.act("use");
    hud(true);
  }
  $("#station-return").onclick=action;
  const scene=$("#scene"),reticle=$("#aim-cursor"),centre=Object.freeze({x:0,y:0});
  const feedback=$("#shot-feedback"),lockRing=$("#guard-lock"),shotLogs=new WeakMap();
  let pressedGuard=null;
  function shotLog(){
    if(!shotLogs.has(sim.yard))shotLogs.set(sim.yard,new EchoInput.Shots());
    return shotLogs.get(sim.yard);
  }
  const mouse=new EchoMouse(document,()=>{
    const hint=$("#fh-mouse");
    hint.hidden=!mouse.owner||!mouse.retry&&!mouse.alt&&!mouse.fallback;
    hint.dataset.passive=String(mouse.fallback&&!mouse.alt&&!mouse.retry);
    if(!hint.hidden)hint.textContent=mouse.alt?"放開 Alt 返回遊戲":mouse.retry?"點一下場景，重新鎖定滑鼠":"視窗轉向 · J / L 左右　I / K 高低　Alt 點標記";
    if(view)paintCursor();
  });
  const controls={
    node:scene,
    move(dx,dy){
      if(sim.status==="playing"){
        const slow=[0,.6,.68,.76,.8,.85,.94,.98][Math.min(7,sim.level.id)];
        view.follow.relative(dx,dy,sim.shotTarget?.68*(reticle.dataset.aim==="hit"?slow:1):1);
      }
    },
    down(e){
      if(sim.status!=="playing")return;
      if(e.button===2){view.follow.begin(e,true);paintCursor();return;}
      if(e.button!==0||view.follow.orbit)return;
      if(sim.shotTarget){fireRelay(centre);return;}
      const r=view.stage.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      const marker=view.markerEls.find(el=>{
        if(el.hidden)return false;
        const a=el.getBoundingClientRect();
        return x>=a.left-6&&x<=a.right+6&&y>=a.top-6&&y<=a.bottom+12;
      });
      if(marker)selectMarker(marker);
      else{
        const p=view.floorAt(x,y);
        if(p)attempt.act("point",p.x,p.z);
        else showMsg("按住 Alt 可點選機關或選單。");
      }
      hud(true);
    },
    up(e){if(e.button===2)view.follow.end(e);},
    clear(){view.follow.cancelLook();forgetAim();},
    escape(){if(sim.status==="countdown")goHome();else if(!modal.open)togglePause();}
  };
  function syncMouse(){
    if(port)return;
    view.follow.centered=!watch&&(!touchMode||motion.active)&&view.perspective;
    const play=view.follow.centered&&menu.hidden&&!modal.open&&!document.hidden&&
      ["playing","countdown","rewinding"].includes(sim.status);
    mouse.use(play&&!motion.active&&!motion.configuring?controls:null);
  }
  function forgetAim(){
    pressedGuard=null;lockRing.hidden=true;
    if(view)view.mouse=view.centerAim=null;
    reticle.hidden=true;shell.classList.remove("free-aim");
  }
  function cursorAt(){
    if(motion.active&&view.perspective)return centre;
    if(mouse.owner===controls)return mouse.active?centre:null;
    return view.mouse&&view.pointerAt(view.mouse.x,view.mouse.y);
  }
  function paintCursor(){
    lockRing.hidden=true;
    if(watch||port||modal.open||sim.status!=="playing"){forgetAim();return;}
    const cursor=cursorAt(),centered=cursor===centre;
    view.centerAim=centered?centre:null;
    const recent=sim.yard.damage.findLast(hit=>hit.direct),flash=recent&&sim.time-recent.at<.19;
    const fight=!view.follow.orbit&&(!!sim.shotTarget||flash);
    reticle.hidden=!cursor||!centered&&!fight;
    shell.classList.toggle("free-aim",!reticle.hidden);
    const aim=fight&&cursor&&view.shotAt(cursor);
    if(sim.shotTarget){
      const held=pressedGuard?.bot;
      const target=held&&view.canSeeGuard(held)?held:aim?.target||(!view.perspective&&view.assistTarget());
      if(target){
        const point=view.project(target.x,target.y,target.z);
        const size=view.perspective?58:Math.max(38,(target.role===5?2.4:1.52)*view.w/(view.camera.right-view.camera.left));
        lockRing.hidden=false;
        lockRing.style.cssText="left:"+point.x+"px;top:"+point.y+"px;width:"+size+"px;height:"+size+"px";
        lockRing.dataset.aim=target.guard>0?"wait":target===held||target===aim?.target?"hit":"assist";
      }
    }
    if(reticle.hidden){reticle.dataset.aim="free";return;}
    reticle.style.left=(1+cursor.x)*50+"%";reticle.style.top=(1-cursor.y)*50+"%";
    reticle.dataset.aim=!fight?"dot":flash?"flash":!aim?.aligned?"free":aim.available===false?"wait":"hit";
  }
  function trackAim(e){
    if(motion.active||mouse.owner===controls||view.follow.orbit?.held)return;
    if(e.pointerType==="touch"){view.mouse=null;reticle.hidden=true;shell.classList.remove("free-aim");return;}
    view.mouse={x:e.clientX,y:e.clientY};
    paintCursor();
  }
  function fireRelay(cursor,heldTarget=null){
    if(watch||port||modal.open||sim.status!=="playing")return;
    shotLog().fire(attempt,view,cursor,heldTarget);
    hud(true);
  }
  function cheer(){
    if(avatar!=="nailong"||watch||port||modal.open||sim.status!=="playing"||
       sim.cargo==="carried"||sim.cheerUntil>sim.time)return;
    sim.cheerUntil=sim.time+EchoPort.danceDuration;mixer.effect("nailong");
  }
  $("#relay-fire").onclick=()=>fireRelay(null);
  $("#fh-cheer").onclick=$("#relay-cheer").onclick=cheer;
  function showMsg(s){
    const e=$("#fh-message");
    if(!s){e.hidden=true;return;}
    e.textContent=touchMode?EchoLoopUI.touchMessage(s):s;e.hidden=false;msgUntil=performance.now()+4400;
  }
  function resetStick(){
    const id=pid;pid=null;stick.x=stick.y=0;pad.lastElementChild.style.transform="";
    if(id!==null&&pad.hasPointerCapture?.(id))pad.releasePointerCapture(id);
  }
  let holdingWait=false;
  function resetInput(){pose=EchoMotion.idle();holdingWait=false;forgetAim();keys.clear();resetStick();if(view)view.follow.cancelLook();}
  const speedButton=$("#fast-wait");
  speedButton.onpointerdown=e=>{
    if(!sim.waitSteps||e.button!==0)return;
    speedButton.setPointerCapture(e.pointerId);holdingWait=true;
  };
  speedButton.onpointerup=speedButton.onpointercancel=speedButton.onlostpointercapture=()=>{holdingWait=false;};
  function cameraButtonsState(){
    const depot=!!sim.level.car;
    $("#recenter").hidden=!depot;
    $("#relay-cheer kbd").textContent=depot?"T":"C";
    for(const button of cameraButtons){
      button.hidden=false;
      const mode=button.dataset.cameraMode;
      if(mode==="follow")button.textContent="背後";
      button.title=button.textContent+(depot?
        (["first","follow"].includes(mode)?" · 按住右鍵環顧，V 切換":""):
        (["first","follow"].includes(mode)?" · 滑鼠轉身，右鍵環顧，V 切換":" · V 切換"));
      button.setAttribute("aria-pressed",String(button.dataset.cameraMode===view.mode));
    }
    $(".click-hint").textContent=view.perspective?"滑鼠轉向 · 右鍵環顧":"點選地面移動";
    $("#fh-view").textContent=$("[data-camera-mode][aria-pressed=true]").textContent;
  }
  function chooseCamera(mode){
    if(motion.active&&!["follow","first"].includes(mode)){showMsg("體感支援背後與第一人稱。可在暫停選單改用鍵鼠。");return;}
    forgetAim();view.setCamera(mode);cameraButtonsState();syncMouse();paintCursor();
    if(watch){parked.demoMode=view.mode;return;}
    if(!sim.level.car)try{storage?.setItem(cameraKey,view.mode);}catch{}
  }
  function centerCamera(){
    if(!sim.level.car||port||modal.open)return;
    if(!view.perspective)chooseCamera("follow");
    forgetAim();view.follow.recenter(sim);
  }
  function closePanel(refresh=true,enteringWatch=false){
    if(!modal.open)return;
    const old=panelMode;panelMode="";modal.hide();resetInput();last=performance.now();accumulator=0;
    if(old==="replay"){stopReplay?.();stopReplay=null;}
    if(old==="duel"){duel?.stop();duel=null;}
    if(old==="demo"){
      demoRequest.abort();demoRequest=null;
      if(!enteringWatch){clearWatchLink();$("#watch-bot").focus?.({preventScroll:true});}
    }
    if(pausingPanels.has(old)&&sim.status==="paused")sim.status=resumeStatus;
    if(refresh&&sim.status==="ready")dispatch();
    if(refresh && old!=="won"&&old!=="caught")hud(true);
  }
  function btn(text,fn){const e=document.createElement("button");e.type="button";e.textContent=text;e.onclick=fn;return e;}
  function castMenu(b,a){
    b.append(element("p","crew-note","三位角色的速度、生命與發球威力相同。"));
    const traits={courier:"經典戰術裝備",nailong:"粵語提示及賣萌動作",mint:"半透明薄荷雙翼"};
    const list=element("div","cast-list");
    for(const [id,name] of Object.entries(EchoCast.names)){
      const pick=btn("",()=>{
        try{storage?.setItem("echo-heist-avatar-v1",id);}catch{}
        if(avatar!==id){
          avatar=id;
          mixer.avatar=id;
          view.avatar=id;
          const {yaw,tilt,manualRoute}=view.follow;
          view.setMission(sim);
          Object.assign(view.follow,{yaw,tilt,manualRoute,clock:fxTime});view.draw(fxTime);
        }
        closePanel();if(sim.status!=="ready")showMsg("目前角色 · "+name);
        if(id==="nailong")mixer.effect("nailong");
      });
      pick.setAttribute("aria-pressed",String(id===avatar));
      const canvas=element("canvas");canvas.setAttribute("aria-hidden","true");
      WarehouseView.portrait(canvas,id);
      pick.append(canvas,element("strong",null,name),element("span","crew-trait",traits[id]),element("small",null,id===avatar?"使用中":"選用"));
      list.append(pick);
    }
    const credit=element("p","cast-credit","本遊戲僅供非商用學習與教育。奶龍形象版權歸原權利人所有。模型改編自 ");
    const source=element("a",null,"WeDai 的 Blender 模型（GitHub）");
    source.href="https://github.com/bigdiu/naiwa-nailoong-blender-model";source.target="_blank";source.rel="noopener noreferrer";
    credit.append(source,"。");b.append(list,credit);a.append(btn(sim.status==="ready"?"返回選關":"返回遊戲",closePanel));
  }
  function dialog(mode,demoQuiz=false,demoLevel=sim.level.id){
    if(watch||academy||sim.status==="countdown")return;
    stopCoach();
    if(modal.open){if(panelMode===mode)return;closePanel(false);}
    fold();motion.suspend(true);mouse.use(null);resetInput();panelMode=mode;panel.dataset.mode=mode;
    const info={
      review:[sim.review?.timeout?"TIME LOOP ENDED":"ECHO RECORDING",
        EchoLoopUI.reviewTitle(sim)],
      cast:["CREW","選擇角色"],
      confirmRetry:["TIME SUSPENDED","重試本輪？"],
      duel:["OPERATION "+String(sim.level.id).padStart(2,"0")+"  /  "+sim.level.title,"光球對戰"],
      replay:["LOOP REPLAY","失敗前的行動"],guide:["FIELD MANUAL","操作指南"],pause:["TIME SUSPENDED","行動暫停"],
      demo:["機器人示範",demoQuiz?"解鎖 PolyU 示範":"解鎖普通模式示範"],
      intro:["POLYU MODE","開啟 PolyU 挑戰"],settings:["POLYU MODE","PolyU 模式與題庫"],quiz:["POLYU MODE",sim.pendingQuiz==="finish"?"通關驗證":sim.resumeAfterQuiz==="finish"?"錄影驗證":"首次倒帶驗證"],
      levels:["OPERATIONS","選擇關卡"],awards:["FIELD RECORD","獎章與成就"],ranks:["LEADERBOARD","線上排行榜"],caught:["SIGNAL LOST",sim.failureTitle||(sim.laserHit?"觸發雷射警報":"被巡邏機發現了")],won:["MISSION COMPLETE",sim.level.won]
    }[mode];
    if(pausingPanels.has(mode)){resumeStatus=sim.status;if(sim.status==="playing"||sim.status==="rewinding")sim.status="paused";}
    $("#panel-kicker").textContent=info[0];$("#panel-title").textContent=info[1];
    const b=$("#panel-body"),a=$("#panel-actions");b.replaceChildren();a.replaceChildren();b.scrollTop=0;
    $("#record-nav").replaceChildren();
    const para=s=>{const p=document.createElement("p");p.textContent=s;b.append(p);};
    $("#close-panel").hidden=["caught","won","quiz","replay","review"].includes(mode);
    const perform=(event,...args)=>{
      closePanel(false);attempt.act(event,...args);hud(true);
      if(!modal.open)$("#stage").focus({preventScroll:true});
    };
    if(["levels","awards","ranks"].includes(mode)){
      syncClears();EchoRecordsUI.tabs($("#record-nav"),mode,next=>dialog(next));
    }
    if(mode==="review"){
      EchoLoopUI.review(sim,b,a,element,btn,perform,restart);
      if(sim.review.blocked)para(shotLog().summary(sim));
      if(sim.review.late&&sim.review.role==="crane")coachLine("late",true);
      else if(sim.tapes.length===2&&!sim.level.car&&!sim.review.blocked&&!sim.review.timeout)coachLine("swap",true);
    }else if(mode==="duel"){
      duel=EchoDuel.open(b,a,{level:sim.level.id,name:EchoCast.names[avatar],sound:n=>mixer.effect(n),exit:()=>closePanel()});
    }else if(mode==="cast"){
      castMenu(b,a);
    }else if(mode==="demo"){
      demoRequest=new AbortController();
      EchoDemoAccess.prompt(b,demoRequest.signal,(model,level)=>{closePanel(false,true);startWatch(demoQuiz,model,level);},closePanel,demoQuiz,demoLevel);
    }else if(mode==="replay"){
      const clip=replayHistory.lastFailure;
      para("第 "+clip.round+" 輪 · "+clip.level.title+" · 回看 "+(clip.frames.at(-1).time-clip.frames[0].time).toFixed(1)+" 秒");
      const destination=sim.status==="caught"?"caught":"pause";
      stopReplay=EchoReplay.mount(b,a,clip,()=>dialog(destination));
      if(destination==="pause")a.firstElementChild.textContent="返回暫停選單";
    }else if(mode==="awards"){
      EchoRecordsUI.awards(b,book,completed,boardLevel,sim.quizEnabled?"polyu":"classic",polyuCompleted);a.append(btn("返回",closePanel));
    }else if(mode==="ranks"){
      EchoRecordsUI.board(b,book,boardLevel,boardMode,receipt?.motion||query?.get("motion")==="1");a.append(btn("返回",closePanel));
    }else if(mode==="intro"){
      para("首次倒帶與通關時，各答對一題。作答時倒數、守衛與分身會一起暫停。");
      para("普通模式的進度會保留。PolyU 的通關紀錄與排行榜分開計算，錯題會在這台裝置自動收藏。");
      const pool=library.pool();
      b.append(element("p","intro-pool",EchoQuiz.subjects[library.settings.subject]+"題庫 · "+pool.length+" 題可用"));
      const enable=btn("開始挑戰",()=>{
        book.write("polyIntro",true);closePanel(false);switchDispatchMode(true);
        if(!modal.open)changeLevel(previewId);
      });
      enable.disabled=!pool.length;
      a.append(enable,btn("設定題庫",()=>dialog("settings",true)));
    }else if(mode==="settings"){
      EchoQuizUI.settings({lib:library,body:b,actions:a,close:closePanel,enable:demoQuiz,apply:()=>{
        if(library.settings.enabled)book.write("polyIntro",true);
        if(sim.quizEnabled!==library.settings.enabled)attempt.act("mode",library.settings.enabled);
        writeHash(sim.status==="ready"?previewId:sim.level.id);modeBadge();closePanel();
      }});
    }else if(mode==="quiz"){
      EchoQuizUI.ask({lib:library,body:b,actions:a,goHome,checkpoint:sim.pendingQuiz,resume:sim.resumeAfterQuiz,
        grade:correct=>{attempt.act("answer",correct);mixer.effect(correct?"correct":"wrong");},
        advance:()=>{closePanel(false);attempt.act("advance");hud(true);}});
    }else if(mode==="levels"){
      const record=modeClears();
      const hint="城市篇及校園篇共十二關，可自由選擇。";
      para((sim.quizEnabled?"PolyU 模式已完成 ":"已完成 ")+record.size+" / "+levels.length+" 關。"+hint);
      const list=element("div","level-list");
      for(const l of levels){
        const current=l.id===sim.level.id;
        const row=btn("",()=>{
          if(current&&sim.status!=="ready"&&sim.status!=="caught"&&sim.status!=="won"){closePanel();return;}
          changeLevel(l.id);
        });
        row.dataset.operation=String(l.id);row.className="level-option";
        const copy=element("span","level-copy");copy.append(element("strong",null,l.title),element("span",null,l.short));
        const medal=modeMedal(l.id);
        const status=medal?EchoRecords.medals[medal].name:current?"目前關卡":"可遊玩";
        if(medal)row.dataset.medal=medal;
        row.append(element("b","op-number",String(l.id).padStart(2,"0")),copy,element("small",null,status));list.append(row);
      }
      b.append(list);a.append(btn("返回",closePanel));
      if(sim.status!=="ready")a.append(btn("返回首頁",goHome));
    }else if(mode==="guide"){
      const level=sim.status==="ready"?previewId:sim.level.id;
      para("首次遊玩可在首頁選「00 新手訓練」，跟教練練習移動、瞄準、防守和倒帶。關卡中點右上「⋯」會暫停時間，再點選視角或其他功能。");
      para("手機用左側搖桿移動，右手滑動轉向。窄視窗沒出現搖桿時，可在「⋯」選「開啟搖桿」。點機關標記可自動前往，靠近後點「互動」。戰鬥時輕點守衛或點「輔助發球」。");
      para("俯視及等角視角，左鍵點守衛或血條。按 F 或點「輔助發球」會追擊上次命中的守衛，或選最近的可攻擊目標。每次按一下發一球。");
      para("背後及第一人稱視角用中央準星，瞄準後按左鍵或 F。按住 Alt 可點選機關或「輔助發球」，Esc 暫停。每球間隔 0.5 秒，連發三球後冷卻 1.5 秒，停一秒可重置連發。");
      para("迎球前 0.2 秒跳躍、翻滾或反彈可觸發完美防守。完美翻滾能提早再次使用，完美反彈有雙倍威力。按 Q 消耗 3 格能量，以怒吼打斷蓄力。按 G 消耗 6 格能量，變大並震開附近守衛。");
      para("1.8 秒內再次命中可連擊。連中 3 次補能量，4 次縮短冷卻，5 次強化下一球，8 次進入 3 秒爆發。");
      para("按住右鍵拖動可環顧，放開後鏡頭回位。戰鬥中空白鍵跳躍、Z 翻滾、X 反彈。紅框表示已瞄準，綠色閃光表示命中，發球按鈕的藍條顯示冷卻。準星變黃時，可等待護盾倒數或換目標。紫色泡泡會短暫減速。");
      para("每輪有 60 秒。W 前進，S 後退，A、D 側移。方向鍵和手機搖桿也可移動。探索時按 R 倒帶，戰鬥中按 R 或點「重試」會先暫停確認，保留分身。");
      if(level===7){
        para("按住 Shift 奔跑。J、L 左右轉向，I、K 調整高低。手機左手搖桿移動，右手滑動轉向、輕點發球。");
        para("按 C 把鏡頭轉回前進方向。按 V 從背後進入第一人稱，再按一次回到背後。俯視與等角請在右上角「⋯」選取。橙色箭頭提示後方來球。");
        para("管理分身 · 本關兩段錄影分別負責 A 供電和 B 交接，無法單獨重錄。重試本輪會保留已錄好的分身。");
      }else para("按 V 或點右上角「⋯」切換背後、第一人稱、俯視和等角。拖動畫面或按 J、L 左右轉向。按 I、K 抬頭或低頭，按 W 朝視線方向前進。虛線框表示標記在畫面外，也能點選前往。");
      if(level===1)para("站在貨櫃上等待分身時，看到「加速等待」就可按住它或按住 T，以四倍速度等候。鬆開即可恢復。");
      if(level!==7)para("已有分身時，打開「暫停」再展開「管理分身」，選擇要重錄的分身。儲存新錄影前，仍可在暫停選單還原舊分身。");
      para("首頁選擇 PolyU，再從書本圖示選科目、加自訂題或查看錯題。首次倒帶及通關各需答對一題。答題時遊戲暫停，答錯可看解析，再答一題。答對後按「繼續」完成驗證。");
      const steps=element("ol","guide-list");for(const step of (sim.status==="ready"?levels[previewId-1]:sim.level).guide)steps.append(element("li",null,step));b.append(steps);
      para(EchoRecordsUI.target(sim.status==="ready"?previewId:sim.level.id));
      para("黃色屏障升起後，擊退全部守衛才能離開。區內任何位置都可以擊退守衛。清場後若需回到機關，按 E 或點「返回機關」。");
      para("探索時按 R 倒帶，最多保留兩個分身。時間耗盡會暫停，讓你選擇重試或儲存。封鎖期間只有確認重試後才會重置本輪守衛，原有分身會保留。");
      a.append(btn("明白了",closePanel));
    }else if(mode==="confirmRetry"){
      para("戰鬥已暫停。重試會回到本輪起點，守衛重新出現，保留已錄好的 "+sim.tapes.length+" 個分身。");
      const resume=btn("繼續戰鬥",()=>{closePanel();$("#stage").focus({preventScroll:true});});
      resume.autofocus=true;
      a.append(resume,btn("確認重試本輪",()=>perform("retry")));
    }else if(mode==="pause"){
      para(sim.yard.running?"封鎖區內的時間與分身已暫停。重試本輪會重置守衛並保留先前的分身。":"時間與分身同步暫停。");volumeControls(b);
      if(sim.level.id===1){
        if(motion.active)para("身體轉向，右手微調準星。左手平伸互動，雙手舉高一秒倒帶。戰鬥時左手抬至胸前發一球，平伸翻滾，交叉雙臂反彈。雙臂張開後收回施放能量技能。");
        b.append(btn(motion.active?"體感校準 · 切換控制":"啟用體感控制",adjustMotion));
      }
      const prev=attempt.lastRetry;
      if(prev)para("上次重試 · "+prev.reason+" · 時間軸 "+format(prev.time)+" · 剩 "+prev.health+" 心");
      EchoLoopUI.manage(sim,b,element,btn,perform);
      if(replayHistory.lastFailure)a.append(btn("回看最近一次失敗",()=>dialog("replay")));
      a.append(btn("繼續行動",closePanel),btn("重試本輪",()=>sim.yard.running?dialog("confirmRetry"):perform("retry")),btn("重玩本關",restart));
    }else if(mode==="caught"){
      EchoLoopUI.manage(sim,b,element,btn,perform);
      if(lastFailure!==sim.yard){
        lastFailure=sim.yard;failures.set(sim.level.id,(failures.get(sim.level.id)||0)+1);
      }
      const lost=sim.failureTitle==="防線失守";
      if(lost){
        const direct=sim.shots.filter(ball=>ball.id==="yard");
        const hits=direct.filter(ball=>ball.applied).length;
        para("被擊中 "+sim.yard.contacts+" 次（含護盾）　"+shotLog().summary(sim));
        para("擊退 "+sim.yard.defeated+" / "+sim.yard.roster.count+" 台　剩餘耐久 "+sim.yard.remaining+" 格");
        para(!hits?touchMode?"輕點守衛，或使用輔助發球。":view.perspective?"移動滑鼠，讓中央準星變紅，再按左鍵或 F。右鍵只用於環顧。":"進戰後按一下 F 輔助發球，也可直接點守衛或血條。":"看準來球，跳躍或反彈。三球連發後要等 1.5 秒。");
      }
      para(sim.failureBody||(sim.laserHit?"你碰到了第 "+sim.laserHit+" 道光束。等它轉綠再穿越，避險區內可以停下。重試會保留分身。":
        sim.lockStart!=null?"留在貨櫃綠圈，金庫門打開後再出發。"+(sim.lockStart>EchoSim.LOCK_BY?
          EchoSim.lateCrane(sim.craneStart)?"吊車到站較晚，可以先重錄 A。":"可重錄 B，爭取在時間軸 00:47 前接通。":
          "重試會保留兩個分身。"):"避開橙色扇形，接通 B 後立即倒帶。重試會保留分身。"));
      const retry=btn("重試本輪",()=>perform("retry"));
      retry.autofocus=true;a.append(retry);
      const practice=lost?(sim.shots.some(ball=>ball.applied)?3:2):4;
      if(lost||failures.get(sim.level.id)>=2)a.append(btn(["","","練習瞄準","練習反彈","練習倒帶"][practice],()=>startAcademy(practice,sim.level.id)));
      if(replayHistory.lastFailure)a.append(btn("回看最後 5 秒",()=>dialog("replay")));
      a.append(btn("重玩本關",restart));
    }else{
      const next=levels[sim.level.id];
      if(!receipt){
        syncClears();receipt=book.finish(attempt,completed,avatar);
        if(sim.quizEnabled)polyuCompleted.add(sim.level.id);
        saveProgress(next?.id??sim.level.id);
      }
      if(modeClears().size===levels.length)para("十二座站點已全部打通，可以重玩各關挑戰金章。");
      else if(next)para("下一關是第 "+next.id+" 關「"+next.title+"」。");
      else para("已完成 "+modeClears().size+" / "+levels.length+" 關。返回首頁可挑戰其他關卡。");
      EchoRecordsUI.result(b,receipt);
      if(sim.level.id===1&&!receipt.vent){
        view.ventUnlocked=true;
        para("已解鎖捷徑提示。再次升上三樓時，留意貨櫃右側的維修風管。");
      }
      if(sim.quizEnabled)para("PolyU 問答答對 "+sim.quizCorrect+" 題，共作答 "+sim.quizAttempts+" 次。");
      if(next)a.append(btn("前往下一關",()=>changeLevel(next.id)));
      a.append(btn("返回首頁",()=>returnToMap(next?.id??sim.level.id)));
      a.append(btn("查看排名",()=>openRecords("ranks")),btn("重玩本關",restart));
    }
    if(mode==="pause"||mode==="caught")a.append(btn("返回首頁",goHome));
    if(guardedPanels.has(mode))resultGuard.open(performance.now());
    modal.show(pausingPanels.has(mode),pausingPanels.has(mode)||mode==="replay"||mode==="review"&&!sim.review.timeout);
    if(resultOpen())(a.querySelector("[autofocus]")||a.querySelector("button"))?.focus({preventScroll:true});
    if(mode==="demo")$("#demo-password").focus();hud(true);
  }
  function openRecords(section){
    boardLevel=sim.status==="ready"?previewId:sim.level.id;boardMode=sim.quizEnabled?"polyu":"classic";dialog(section);
  }
  function format(t){const n=Math.max(0,Math.ceil(t-.00001));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");}
  const yardKeys={Space:"jump",KeyZ:"roll",KeyX:"reflect",KeyQ:"roar",KeyG:"super"};
  const yardButtons=$$("[data-yard]");
  function movement(){
    const x=(keys.has("KeyD")||keys.has("ArrowRight")?1:0)-(keys.has("KeyA")||keys.has("ArrowLeft")?1:0)+stick.x;
    const y=(keys.has("KeyS")||keys.has("ArrowDown")?1:0)-(keys.has("KeyW")||keys.has("ArrowUp")?1:0)+stick.y;
    return view.keyboardVector(x+pose.right,y-pose.forward);
  }
  function useSkill(key){
    if(!sim.yard||watch||port||modal.open||sim.status!=="playing")return;
    if(key==="roll"&&view.perspective){
      const v=movement(),dir=v.x||v.z?v:view.keyboardVector(0,-1);
      attempt.act("ability",key,Math.round(Math.atan2(dir.x,dir.z)*1000));
    }else attempt.act("ability",key);
    hud(true);
  }
  for(const b of yardButtons)b.onclick=()=>useSkill(b.dataset.yard);
  $("#yard-return").onclick=()=>{
    if(!watch&&!port&&!modal.open&&sim.shotTarget&&sim.level.receiver){
      attempt.act("mark",sim.level.receiver.station);hud(true);
    }
  };
  // Project on the same camera frame as the reticle. The labels stay legible at any distance.
  const labels=$("#guard-labels"),healthBars=[],numbers=[];
  function paintGuards(playing){
    const yard=sim.yard,enemies=playing?yard.enemies:[],hits=playing?yard.damage:[];
    labels.hidden=!enemies.length&&!hits.length;
    healthBars.forEach(el=>el.hidden=true);
    numbers.forEach(el=>el.hidden=true);
    if(labels.hidden){view.guardBoxes=[];return;}
    const present=p=>p.z>=-1&&p.z<=1&&p.x>=0&&p.x<=view.w&&p.y>=0&&p.y<=view.h;
    const text=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
    for(const [i,box] of view.layoutGuardBars().entries()){
      const b=box.bot;
      let bar=healthBars[i];
      if(!bar){
        bar=healthBars[i]=element("div","guard-bar");
        bar.append(element("i"),element("span"));labels.append(bar);
      }
      bar.hidden=false;
      bar.classList.toggle("guarded",b.guard>0);
      bar.classList.toggle("struck",b.flash>0);
      bar.firstElementChild.style.setProperty("--hp",b.hp/b.max*100+"%");
      text(bar.lastElementChild,b.guard>0?(b.covered?"掩護 ":"盾 ")+(Math.ceil(b.guard*10)/10).toFixed(1)+"s":b.hp+"/"+b.max);
      bar.style.cssText="left:"+box.x+"px;top:"+box.y+"px;width:"+box.w+"px;height:"+box.h+"px";
    }
    for(const [i,hit] of hits.entries()){
      const p=view.project(hit.x,hit.y,hit.z);
      if(!present(p))continue;
      let num=numbers[i];
      if(!num){num=numbers[i]=element("b","guard-hit");labels.append(num);}
      const age=sim.time-hit.at;
      num.hidden=false;num.classList.toggle("defeated",hit.defeated);
      text(num,"−"+hit.loss);
      num.style.left=EchoSim.clamp(p.x+(p.x>view.w-65?-44:44),25,view.w-25)+"px";
      num.style.top=Math.max(20,p.y-22-(reduced.matches?0:age*59))+"px";
      num.style.opacity=String(Math.min(1,(.65-age)*5));
    }
  }
  function yardHUD(playing){
    paintGuards(playing);
    const result=$("#fh-impact"),victory=$("#fh-victory");
    const y=sim.yard,panel=$("#yard-hud"),live=!!y?.running&&(playing||sim.status==="paused");
    if(live&&!shell.classList.contains("in-yard"))fold();
    shell.classList.toggle("in-yard",live);
    $("#yard-retry").hidden=!live||!!watch;
    shell.classList.toggle("escorting",live&&sim.route?.action==="shelf");
    panel.hidden=!live;
    victory.hidden=!playing||y?.victory==null||sim.time-y.victory>1;
    result.hidden=!playing||!y||sim.time-y.flashAt>.54||!victory.hidden;
    if(!result.hidden){
      const message="PERFECT!　"+({jump:"完美跳躍",roll:"翻滾加速",reflect:"雙倍反彈"})[y.defense];
      if(result.textContent!==message)result.textContent=message;
    }
    if(!live)return;
    const t=sim.time;
    const marker=$("#yard-bearing"),bearing=view.perspective?view.follow.warning(sim):null;
    marker.hidden=bearing===null;
    if(bearing!==null){
      marker.style.setProperty("--turn",bearing+"rad");
      const side=Math.abs(bearing)>2.77?"back":bearing>0?"right":"left";
      if(marker.dataset.side!==side){
        marker.dataset.side=side;
        marker.lastChild.textContent=side==="back"?"後方來球":side==="right"?"右側來球":"左側來球";
      }
    }
    const write=(selector,value)=>{const item=$(selector);if(item.textContent!==value)item.textContent=value;};
    const armor=$("#fh-armor");armor.max=Math.max(1,y.total);armor.value=y.remaining;
    $("#fh-power").value=y.energy;
    panel.classList.toggle("hurt",t-y.hurt<.25&&!y.absorbed);
    panel.classList.toggle("absorbed",t-y.hurt<.25&&y.absorbed);
    panel.classList.toggle("reflect",y.until.reflect>t||sim.player.giant);
    write("#yard-phase",sim.level.id===1?"擊退吊車守衛":y.title);
    write("#yard-clock","守衛總耐久 "+y.remaining+"/"+y.total);
    write("#yard-count","擊退 "+y.defeated+"/"+y.roster.count+" 台");
    $("#yard-opening").hidden=y.preparation<=0||!!watch;
    if(y.preparation>0)write("#yard-opening","可先發球 · 守衛 "+y.preparation.toFixed(1)+" 秒後反擊");
    write("#yard-heat",motion.active?"左手抬起發球":view.perspective&&!touchMode?"準星發球　左鍵 / F":y.until.fury>t?"爆發 · 雙倍威力 "+(y.until.fury-t).toFixed(1)+"s":
      y.comboPower?"下一球 · 雙倍威力":sim.hot?"正在冷卻 · 留意來球":
      sim.burst===2?"再發一球，冷卻 1.5 秒":"連發 3 球後冷卻 1.5 秒");
    panel.dataset.ready=String(y.preparation>0);
    write("#yard-health","♥".repeat(y.health)+"♡".repeat(5-y.health));
    write("#yard-shield","× "+y.shield);
    write("#yard-energy","能量 "+y.energy+"/6");
    const away=!sim.level.car&&sim.near()!==sim.level.receiver.station;
    $("#yard-return").hidden=!away||!!watch;
    const status=sim.level.id===5?"艙壓 "+Math.round(sim.charge*100)+"% · 清場後回 C":
      sim.level.id===6?(sim.phase===2?"同步完成 · 清場後回 E":sim.phase===1?"第一拍已鎖定":"第 4 圈同步 · 清場後回 E"):"";
    // Assisted fire picks a target. In a shoulder lens F instead fires through the reticle.
    const aim=$("#yard-aim");
    const aimed=sim.shots.some(s=>s.applied);
    aim.hidden=!!watch||aimed&&reticle.dataset.aim!=="wait";
    if(!aim.hidden)write("#yard-aim",motion.active?
      (reticle.dataset.aim==="hit"?"已瞄準 · 左手從腰間抬到胸口發球":"轉身對準目標 · 右手微調準星"):
      EchoLoopUI.aimText(touchMode,view.perspective,reticle.dataset.aim));
    const incoming=y.enemies.some(b=>b.tele&&!b.echo)||y.orbs.some(o=>{
      const x=sim.player.x-o.x,z=sim.player.z-o.z;
      return !o.reflected&&!o.echo&&x*o.dx+z*o.dz>0&&Math.hypot(x,z)<(y.boss?4.5:3.3);
    });
    const warning=y.until.reflect>t?"反彈護罩生效":motion.active?
      (y.ready.reflect>t?"來球！左手平伸翻滾":"來球！交叉雙臂反彈"):touchMode?"來球！跳躍或反彈":
      y.ready.reflect>t?"來球！空格跳躍":"來球！按 X 反彈或空格跳躍";
    const zone=y.dangerZone&&Math.hypot(sim.player.x-y.dangerZone.x,sim.player.z-y.dangerZone.z)<y.dangerZone.radius+.18;
    const threat=$("#fh-threat");
    // The opening buffer ends on launch. Show the warning during the wind-up,
    // while there is still time to react to the first shot.
    const imminent=!watch&&(zone||incoming);
    threat.hidden=!imminent;
    if(imminent){
      const side=bearing==null?"":Math.abs(bearing)>2.77?"後方 · ":bearing>0?"右側 · ":"左側 · ";
      write("#fh-threat",zone?"離開地面紅圈！":side+warning);
    }
    panel.dataset.danger=String(!!imminent);
    write("#yard-alert",t<y.until.blocked?"擊退全部守衛才能離開":
      y.preparation>0?"":y.weakUntil>t?"弱點暴露 · 立即反擊":t-y.hurt<.7&&y.absorbed?"護盾已擋下來球":y.stolen>0?"反擊紫色機器人！":
      t<y.untilNotice&&y.notice!==sim.level.receiver?.prompt?y.notice:sim.player.giant?"超級形態  "+Math.ceil(y.until.super-t)+" s":
      status&&(sim.hot||sim.level.id===6&&sim.phase===0)?status:"");
    for(const b of yardButtons){
      const key=b.dataset.yard,cost=key==="roar"?3:key==="super"?6:0;
      b.hidden=key==="super"&&y.total<6||key==="roar"&&y.total<3;
      b.disabled=watch||y.ready[key]>t||cost>y.energy||key==="super"&&sim.player.giant;
      b.dataset.lit=String(y.until[key]>t||!!cost&&cost<=y.energy);
      const remaining=Math.max(0,(y.ready[key]||0)-t);
      if(remaining)b.dataset.cooldown=remaining.toFixed(1)+"s";
      else if(b.hasAttribute("data-cooldown"))delete b.dataset.cooldown;
      b.title=key==="roar"?"消耗三格能量，震暈附近的機器人":key==="super"?"消耗六格能量，變大並獲得護盾":y.ready[key]>t?"冷卻 "+(y.ready[key]-t).toFixed(1)+" 秒":b.textContent;
    }
  }
  let lastFeedback=null;
  function relayHUD(playing){
    yardHUD(playing);
    paintCursor();
    const enabled=playing&&!watch;
    const log=shotLogs.get(sim.yard);
    feedback.hidden=!enabled||!log||sim.time>=log.until;
    if(!feedback.hidden&&feedback.textContent!==log.message)feedback.textContent=log.message;
    const id=enabled&&sim.shotTarget;
    const hit=sim.yard.damage.findLast(d=>d.direct);
    if(enabled&&hit&&hit!==lastFeedback){
      lastFeedback=hit;
      if(!reduced.matches&&touchMode)window.navigator?.vibrate?.(15);
    }
    const flow=!!sim.level.car,chain=$("#flow-chain");
    chain.hidden=!id||sim.chain<2;
    if(!chain.hidden){
      const perk=({3:"能量 +1",4:"加快發球",5:"強化泡泡",8:"爆發"})[sim.chain];
      const line="連擊 ×"+sim.chain+(perk?"　"+perk:flow?"　"+sim.stylePoints+" 分":"");
      if(chain.textContent!==line)chain.textContent=line;
      chain.style.setProperty("--left",Math.max(0,1-(sim.time-sim.lastHit)/1.8)*100+"%");
    }
    const reward=$("#flow-points"),age=sim.time-sim.lastHit;
    reward.hidden=!id||!flow||!sim.combo||age>.59||!sim.shots.at(-1)?.applied||Math.abs(sim.lastHit-sim.shots.at(-1).land)>.04;
    if(!reward.hidden){
      const hit=sim.shots.at(-1),b=hit.end,p=view.project(b.x,b.y,b.z);
      reward.hidden=!hit.hit||p.z>1||p.z< -1||p.x<0||p.y<0||p.x>view.w||p.y>view.h;
      const line="+"+(sim.combo*100);
      if(line!==reward.textContent)reward.textContent=line;
      reward.style.left=EchoSim.clamp(p.x-32,36,view.w-36)+"px";
      reward.style.top=Math.max(26,p.y-32-(reduced.matches?0:age*69))+"px";
      reward.style.opacity=String(Math.min(1,(.59-age)*5));
    }
    const controls=$("#relay-controls"),fire=$("#relay-fire");
    controls.hidden=!enabled;
    shell.dataset.relay=id||"";
    fire.hidden=!id;
    $("#fh-cheer").hidden=$("#relay-cheer").hidden=!enabled||avatar!=="nailong"||sim.cargo==="carried"||!!id;
    if(!id)return;
    const gauge=sim.hot?"red":sim.burst===2?"amber":sim.shots.at(-1)?.burst===3&&sim.time-sim.shots.at(-1).at<1.92?"blue":"green";
    shell.dataset.heat=gauge;
    const directAim=view.perspective&&!touchMode;
    const text=sim.hot?"冷卻 "+sim.recovery.toFixed(1)+" s":"輔助發球";
    for(const [i,dot] of $$(".fh-charges i").entries())dot.toggleAttribute("data-full",i<3-sim.burst);
    const accessible=text+"，餘 "+(3-sim.burst)+" 球";
    if(fire.getAttribute("aria-label")!==accessible)fire.setAttribute("aria-label",accessible);
    const label=fire.querySelector("span");
    if(label.textContent!==text)label.textContent=text;
    const shortcut=fire.querySelector("kbd");
    shortcut.hidden=motion.active||touchMode;
    const keysHint=directAim?"Alt 點選":"F";
    if(shortcut.textContent!==keysHint)shortcut.textContent=keysHint;
    const panel=$("#yard-hud"),input=touchMode?"touch":directAim?"aim":"point";
    if(panel.dataset.input!==input)panel.dataset.input=input;
    fire.classList.toggle("charging",sim.charging);
    fire.classList.toggle("fired",!!log&&sim.time<log.until-.52);
    fire.disabled=sim.charging;
    $("#fh-reload").value=1-sim.recovery/(sim.shots.at(-1)?.cooldown??(sim.hot?1.5:.5));
    fire.title="優先追擊上次命中的守衛，或自動選擇最近的可攻擊目標。";
    if($("#yard-hud").dataset.danger==="true"&&!sim.yard.preparation||sim.hot)return;
    const last=sim.shots.at(-1),manual=sim.shots.filter(ball=>ball.id==="yard");
    const missed=manual.length>=3&&manual.slice(-3).every(ball=>!ball.hit);
    if(last&&!last.hit&&sim.time-last.at<.85&&view.perspective&&!touchMode){
      const b=sim.yard.pick(sim);
      if(!b)return;
      const p=view.project(b.x,b.y,b.z);
      const dx=p.x-view.w/2,dy=p.y-view.h/2;
      if(p.z>=-1&&p.z<=1&&Math.hypot(dx,dy)>24)$("#yard-alert").textContent="偏離目標　準星往"+(Math.abs(dx)>Math.abs(dy)?dx<0?"左":"右":dy<0?"上":"下")+"移";
    }
    if(missed&&reticle.dataset.aim!=="hit"){
      $("#yard-alert").textContent=motion.active?"右手調整準星 · 變紅時抬左手":touchMode?"點「輔助發球」自動選敵":view.perspective?"按住 Alt 點「輔助發球」可自動選敵":"按 F 自動瞄準最近的守衛";
    }
  }
  function loopGuide(playing){
    const cue=$(".fh-brief"),plan=$("#loop-steps");
    if(!playing||watch||modal.open||performance.now()>=captionUntil)$("#fh-caption").hidden=true;
    const on=playing&&!watch&&!modal.open&&!port&&!duel&&!sim.yard.running;
    const first=on&&sim.level.id===1;
    const hint=first?EchoLoopUI.guide(sim,touchMode,motion.active):on?EchoLoopUI.approach(sim,touchMode):null;
    $("#early-fight").hidden=!(on&&sim.canEngage);
    cue.dataset.guided=String(!!hint);plan.hidden=!first;$("#objectives").hidden=first;
    speedButton.hidden=!first||!sim.waitSteps;
    if(speedButton.hidden)holdingWait=false;
    speedButton.classList.toggle("running",!speedButton.hidden&&(keys.has("KeyT")||holdingWait));
    if(!hint){cue.dataset.tone="";$("#fh-lift").hidden=true;return;}
    const {title,steps,index,note,progress,voice,tone}=hint;
    if(cue.dataset.tone!==tone)cue.dataset.tone=tone;
    const key=steps&&title+steps.join("")+index;
    if(steps&&plan.dataset.key!==key){
      plan.dataset.key=key;plan.firstElementChild.textContent=title;
      plan.lastElementChild.replaceChildren(...steps.map((s,i)=>{
        const row=element("li",i===index?"current":i<index?"done":"");
        row.append(element("i",null,i<index?"✓":i+1),element("span",null,s));return row;
      }));
    }
    const next=(sim.level.id===6||sim.level.campus)&&sim.nextStation;
    const shortcut=next&&!touchMode&&sim.near()!==next?
      (sim.level.campus?" · N 帶路":" · N 前往 "+(next==="goal"?"E":next.toUpperCase())):"";
    const heading=steps?steps[index]:title;
    const detail=note&&note!==heading?note:steps?title:"";
    directive(heading,detail+shortcut,steps?(index+1)+" / "+steps.length:"");
    const lift=$("#fh-lift");lift.hidden=progress==null;
    if(progress!=null)lift.value=progress;
    if(voice)coachLine(voice);
    $("#fh-tip").hidden=true;
  }
  function directive(heading,note,step){
    if(touchMode){heading=EchoLoopUI.touchMessage(heading);note=EchoLoopUI.touchMessage(note);}
    for(const [id,value] of [["#fh-directive",heading],["#fh-detail",note],["#fh-step",step]]){
      const node=$(id);if(node.textContent!==value)node.textContent=value;
    }
  }
  function teach(playing){
    const tip=$("#fh-tip"),y=sim.yard;
    tip.hidden=true;
    if(!playing||watch||modal.open||duel)return;
    let text="";
    const mobile=touchMode;
    if(y.running){
      if(y.contacts>=2&&sim.time-y.hurt<2.1)text=mobile?"來球靠近時點反彈":"來球靠近時按 X 反彈";
      else if(sim.level.id===1&&y.elapsed<4.2&&view.perspective&&!mobile){
        text=mouse.fallback?"J / L 左右轉身　I / K 調整高低":"準星固定在中央，移動滑鼠轉身";
      }
    }else if(sim.player.use&&sim.level.receiver?.record&&y.done&&sim.time-y.clearedAt>2.7){
      text=mobile?"站穩後按倒帶，讓分身留守":"站穩後按 R 倒帶，讓分身留守";
    }else if(sim.time>5&&sim.time<12&&!sim.route&&!sim.tapes.length&&!sim.player.walking&&
       Math.hypot(sim.player.x-sim.frames[0].x,sim.player.z-sim.frames[0].z)<.2)
      text=mobile?"推動左側搖桿移動":mouse.locked?"WASD 或方向鍵移動　按住 Alt 點選機關":"WASD 或方向鍵移動　直接點標記前往";
    if(motion.active){
      text=y.running?(y.contacts>=2?"交叉雙臂反彈 · 左手平伸翻滾":"右手瞄準 · 左手抬到胸口發球，放低再抬"):
        sim.player.use?"雙手舉高一秒，讓分身留守":"左手平伸前往機關或互動 · 雙手舉高倒帶";
    }
    if(text&&!mouse.alt&&!mouse.retry){tip.hidden=false;if(tip.textContent!==text)tip.textContent=text;}
    if(!fieldVoice||avatar!=="nailong"||sim.level.id!==1||!view.perspective||mobile)return;
    if(y.running&&!y.introduced&&!offered.has("aim")){
      y.introduced=true;offered.add("aim");coach.speak("aim");
    }
    if(y.running&&reticle.dataset.aim==="hit"&&y.elapsed>3.8&&!offered.has("ready")){
      offered.add("ready");coach.speak("ready");
    }
    if(y.done&&sim.player.use==="crane"&&!offered.has("hit")){offered.add("hit");coach.speak("hit");}
  }
  function hud(force=false){
    if(academy)return;
    if(port)return;
    motion.suspend(modal.open||!menu.hidden||!!watch||!["playing","rewinding","countdown"].includes(sim.status));
    syncMouse();
    if(sim.level.id===1&&view.ventUnlocked==null){
      view.ventUnlocked=!!book.read("vent/unlocked")||["classic","polyu"].some(mode=>book.best(1,mode)?.vent===false);
    }
    if(!watch&&force)replayHistory.capture(sim);
    cues.update(sim);
    const state=sim.status,playing=state==="playing";
    $("#markers").hidden=modal.open||state==="caught"||state==="won";
    const goal=FollowCamera.objective(sim);
    const dock=sim.level.id===6;
    const task=dock?sim.level.tasks[sim.tapes.length][0]:sim.level.car?sim.level.tasks.find(([id])=>!sim.isTaskDone(id))?.[0]:sim.goal()==="entry"?"goal":sim.goal();
    const done=id=>dock?(id==="first"?sim.tapes.length>0:id==="second"?sim.tapes.length>1:id==="goal"?state==="won":sim.hasOtherRole(id)):
      sim.level.expert?sim.isTaskDone(id):sim.hasHold(id)||(state==="won"&&id===sim.level.tasks[2][0]);
    const key=[state,sim.round,sim.tapes.map(t=>t.id).join(),goal,sim.route?.action,Object.values(sim.flags).join(),sim.phase,sim.cargo,sim.storedRound,sim.yard?.running,sim.player.use,touchMode].join("|");
    const time=format(EchoSim.DURATION-sim.time);
    if($("#clock").textContent!==time)$("#clock").textContent=time;
    $("#clock").classList.toggle("urgent",playing&&sim.time>=50);
    const progress=(sim.time/EchoSim.DURATION*100).toFixed(2)+"%";$("#progress").style.width=progress;$("#head").style.left=progress;
    const badge=$("#fh-quiz");
    badge.hidden=!sim.quizEnabled;
    if(!badge.hidden){
      const msg="PolyU　"+sim.quizPassed.size+"/2";
      if(badge.textContent!==msg)badge.textContent=msg;
    }
    machineHUD();relayHUD(playing);teach(playing);
    // The action is pending until the answer is confirmed. Keep the same
    // objective behind the sheet even when the player is holding a switch.
    if(state!=="question"&&state!=="paused")loopGuide(playing);
    const risk=$("#fh-warning");risk.hidden=sim.exposure<.04||!playing;risk.querySelector("progress").value=sim.exposure;
    const here=sim.near(),near=here==="vent"&&!view.ventVisible()?null:here,ctx=$("#fh-context");
    const assist=playing&&!near&&!here&&!sim.route&&!sim.yard.running&&sim.nearbyStation();
    const held=sim.level.id<=2&&near&&sim.player.use===near;
    const usedStation=near==="entry"||sim.level.car&&(near==="source"&&sim.cargo!=="source"||near==="car"&&sim.riding||near==="shelf"&&sim.gatePowered());
    const returning=playing&&!watch&&!here&&!!sim.returnStation&&!sim.route;
    $("#station-return").hidden=!returning;
    const guidedPad=sim.level.id===5&&near==="gauge"||$(".fh-brief").dataset.guided==="true"&&!!near&&(dock||sim.level.campus||sim.level.id===5||sim.level.id===4);
    ctx.hidden=returning||guidedPad||!!watch||!playing||sim.level.id===1&&held||(!near&&!assist)||sim.ventTime>0||!!sim.route||!!usedStation||!!sim.shotTarget&&!sim.level.car;
    const soon=playing&&!watch&&sim.level.id===1&&view.ventUnlocked&&sim.ventApproaching();
    if(soon){
      ctx.hidden=false;ctx.firstElementChild.textContent="即將抵達";
      ctx.lastElementChild.textContent="右側維修風管";
    }else if(!ctx.hidden){
      const plate=sim.level.id===3&&!!sim.level.controls[near]||sim.level.expert&&sim.level.pads.includes(near)&&!sim.level.actions.includes(near);
      const storedHere=near==="shelf"&&sim.cargo==="shelf"&&!sim.released;
      ctx.firstElementChild.textContent=motion.active?"左手平伸":held||plate||storedHere?"R":touchMode&&near==="vent"?"互動":"E";
      ctx.lastElementChild.textContent=held?"記錄並倒帶":assist?"走近"+sim.level.marks.find(m=>m.id===assist).name:storedHere?"倒帶，讓核心留在 B":plate?"記錄這段踏板路線":sim.level.expert?(sim.promptFor?.(near)||sim.level.prompts[near]):sim.player.use?"放開"+sim.level.controls[near]:sim.level.prompts[near];
    }
    if(sim.serial!==lastSerial){lastSerial=sim.serial;if(playing&&!watch)showMsg(sim.message);}
    if(!$("#fh-message").hidden&&(performance.now()>msgUntil||!playing||
       sim.level.id===1&&!watch&&(held||sim.player.layer==="lift"&&!view.ventVisible())))showMsg("");
    if(force || lastHUD!==key){
      lastHUD=key;shell.classList.toggle("rewinding",state==="rewinding");
      $("#primary").disabled=!playing;$("#pause").disabled=!(playing||state==="paused"||state==="rewinding");
      $("#round").textContent="LOOP "+String(sim.round).padStart(2,"0");
      trackStatus();
      $("#echo-count").textContent=sim.tapes.length+" / 2";
      $("#recorded").style.width=(Math.max(0,...sim.tapes.map(t=>t.duration))/60*100)+"%";
      for(let i=0;i<2;i++){
        const el=$("#slot"+i),tp=sim.tapes[i];el.classList.toggle("filled",!!tp);
        el.lastElementChild.textContent=tp?EchoLoopUI.role(sim,tp,true)+" "+EchoLoopUI.stamp(tp):"空槽 0"+(i+1);
        el.dataset.short=tp?EchoLoopUI.role(sim,tp,true).split(" ")[0].slice(0,2):"";
        const event=$("#fh-event"+i);
        event.hidden=!tp;
        if(tp){
          const at=tp.dockAt??tp.info?.at??tp.duration;
          event.style.left=Math.min(100,Math.max(0,at/60*100))+"%";
          event.title=el.lastElementChild.textContent;
        }
        el.title=tp?"已保護 · "+EchoLoopUI.role(sim,tp)+" · "+EchoLoopUI.stamp(tp):"尚未錄製";
      }
      for(const li of $$("#objectives li")){
        const id=li.dataset.task;li.classList.toggle("done",!!done(id));li.classList.toggle("current",!done(id)&&id===task);
      }
      if(state==="won"){
        const {heading,note,step}=EchoLoopUI.completed(sim);
        directive(heading,note,step);
      }else if(state!=="question"&&state!=="paused"&&$(".fh-brief").dataset.guided!=="true"){
        const tasks=$$("#objectives li");
        const active=tasks.find(el=>el.classList.contains("current"))||tasks.find(el=>!el.classList.contains("done"))||tasks.at(-1);
        directive(active?.lastElementChild.textContent||sim.level.title,sim.level.short,(tasks.indexOf(active)+1)+" / "+tasks.length);
      }
      $$(".marker").forEach(el=>{
        el.classList.toggle("routing",el.dataset.place===sim.route?.action);
        el.classList.toggle("is-current",el.dataset.place===goal);el.classList.toggle("is-done",!!done(el.dataset.place));
      });
      if(sim.level.car){
        const badge=$(".marker.is-shelf"),text=sim.shelfLabel();
        badge.lastElementChild.textContent=text;badge.setAttribute("aria-label","B 交接台 · "+text);
        badge.classList.toggle("anchored",sim.cargo==="shelf");
      }
      const touch=!watch&&touchMode&&playing;shell.classList.toggle("touching",touch);
      updateMarkerSize();
      $("#touch-move").hidden=!touch;$("#touch-use").hidden=!touch;
    }
    if(watch){paintWatch();return;}
    if(state==="won")failures.delete(sim.level.id);
    if(state==="question"&&!modal.open)dialog("quiz");
    if(state==="review"&&!modal.open)dialog("review");
    if((state==="won"||state==="caught")&&!modal.open)dialog(state);
  }
  let lastAimTime=-1;
  function poseAction(event){
    if(!event)return;
    if(sim.shotTarget){
      if(event==="fire")fireRelay(centre);
      else if(event==="power")useSkill(sim.yard.energy>=6?"super":"roar");
      else if(["jump","roll","reflect"].includes(event))useSkill(event);
    }else if(event==="rewind")primary();
    else if(event==="use"){
      if(sim.canEngage)engage();
      else{
        const goal=EchoMotion.destination(sim,EchoSim.H);
        if(!goal)action();
        else{attempt.act("mark",goal);hud(true);}
      }
    }
  }
  function loop(now){
    if(academy||motion.configuring){last=now;requestAnimationFrame(loop);return;}
    // A frame may have been queued before loading the level finished.
    now=Math.max(last,now);
    const previous=last,delta=Math.min((now-previous)/1000,.50);last=now;
    if(sim.status==="ready"&&!watch&&!port&&!duel){accumulator=0;requestAnimationFrame(loop);return;}
    if(port){port.frame(now);requestAnimationFrame(loop);return;}
    if(duel){duel.frame(now);requestAnimationFrame(loop);return;}
    if(!menu.hidden){requestAnimationFrame(loop);return;}
    if(motion.active&&!watch&&!modal.open&&!document.hidden){
      pose=motion.read(sim.status!=="playing"?"idle":sim.shotTarget?"fight":"walk");
      // A marker can keep moving the player even with a neutral stick.
      // Halt before stepping that route when the camera loses the player.
      if(!modal.open&&sim.status==="playing"&&sim.route&&motion.stale){
        motionInterrupted("追蹤已中斷，前往機關的路線已暫停。請回到鏡頭中央再繼續。");
      }
      if(!modal.open&&sim.status==="playing")poseAction(pose.event);
    }else pose=EchoMotion.idle();
    if(sim.status==="countdown"){
      if(!document.hidden){
        sim.advanceCountdown(Math.round(now)-Math.round(previous));
        if(sim.status==="countdown")paintCountdown();
        else{
          // Keep only movement held through zero. Never buffer a shot or rewind.
          const held=[...keys].filter(code=>movementKeys.has(code));
          resetInput();for(const code of held)keys.add(code);
          accumulator=0;dispatch();mixer.effect("lock");hud(true);
        }
      }
      requestAnimationFrame(loop);return;
    }
    if(view.perspective&&!modal.open&&!document.hidden){
      const turn=Number(keys.has("KeyL"))-Number(keys.has("KeyJ"));
      const pitch=Number(keys.has("KeyK"))-Number(keys.has("KeyI"));
      view.follow.look(turn+pose.turn,pitch+pose.tilt,delta,pose.yawStep,pose.pitchStep);
    }
    if(watch){
      if(!document.hidden&&!watch.paused&&!watch.finished){
        const elapsed=delta*watch.speed;fxTime+=elapsed;accumulator+=elapsed;
        while(accumulator>=EchoSim.STEP&&!watch.finished){accumulator-=EchoSim.STEP;watch.step();}
        if(sim!==watch.game)watchMission();
      }else accumulator=0;
    }else if(!modal.open&&!document.hidden){
      // Scale only the accumulator, keeping one fixed timeline for player, guards and tapes.
      const slow=sim.status==="playing"&&!reduced.matches&&
        (sim.time-sim.yard.flashAt<.15||sim.time-sim.yard.victory<.32);
      const elapsed=delta*(slow?.52:1);
      if(!reduced.matches || sim.status==="playing")fxTime+=elapsed;
      accumulator+=elapsed;
      const v=movement();
      while(accumulator>=EchoSim.STEP){
        const extra=!v.x&&!v.z&&(keys.has("KeyT")||holdingWait)?Math.min(3,sim.waitSteps):0;
        for(let i=0;i<=extra;i++){
          attempt.step(v.x,v.z,pose.run||keys.has("ShiftLeft")||keys.has("ShiftRight")||!!sim.yard&&Math.hypot(stick.x,stick.y)>.91);
          replayHistory.capture(sim);
        }
        accumulator-=EchoSim.STEP;
      }
    }else accumulator=0;
    const targetRate=modal.open?3:view.soft?24:view.perspective?60:40;
    // Keep the red sight, the visible guard and the next click on the same simulation step.
    const changed=sim.shotTarget&&sim.time!==lastAimTime;
    if(changed||now-lastDraw>=1000/targetRate){
      view.draw(fxTime);lastDraw=now;lastAimTime=sim.time;hud();
    }
    // A handoff can be followed by a rewind before the next low-rate render.
    else if(sim.yard&&(sim.cargo!==cues.previous?.cargo||sim.yard.sound!==cues.previous?.yard))cues.update(sim);
    requestAnimationFrame(loop);
  }
  function togglePause(){
    if(watch){pauseWatch(!watch.paused);return;}
    if(modal.open){if(pausingPanels.has(panelMode))closePanel();}
    else if(["playing","rewinding"].includes(sim.status))dialog("pause");
  }
  $("#polyu").onclick=()=>dialog("settings");$("#levels").onclick=()=>openRecords("levels");$("#records").onclick=()=>openRecords("awards");$("#primary").onclick=primary;$("#pause").onclick=togglePause;$("#fh-audio").onclick=$("#sound").onclick=()=>mixer.toggle();$("#help").onclick=()=>dialog("guide");$("#close-panel").onclick=closePanel;
  $("#watch-bot").onclick=()=>{if(!modal.open)dialog("demo",sim.quizEnabled);};
  $("#cast").onclick=()=>dialog("cast");
  function enterPort(first=false){
    if(modal.open||watch||port||sim.level.id!==7)return;
    const status=sim.status,remaining=msgUntil-performance.now(),left=accumulator;
    sim.status="paused";mouse.use(null);resetInput();
    port=EchoPort.open({shell,view,mixer,mouse,first,storage,reduced:reduced.matches,name:EchoCast.names[avatar],exit(){
      port=null;sim.status=status;resetInput();
      last=performance.now();lastDraw=-1;msgUntil=last+remaining;accumulator=left;
      hud(true);$("#stage").focus?.({preventScroll:true});
    }});
  }
  $("#duel").onclick=()=>{
    if(sim.level.id===7)enterPort();
    else if(!watch&&sim.level.id>=5)dialog("duel");
  };
  $("#bot-pause").onclick=()=>pauseWatch(!watch.paused);$("#bot-exit").onclick=stopWatch;
  $("#bot-speed").onclick=()=>{watch.speed=watch.speed===4?1:watch.speed*2;paintWatch();};
  for(const button of cameraButtons)button.onclick=()=>{
    chooseCamera(button.dataset.cameraMode);
    if(sim.status==="playing")$("#stage").focus({preventScroll:true});
  };
  $("#recenter").onclick=centerCamera;
  $("#screen").onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen();else showMsg("目前瀏覽器已使用可用的遊戲畫面。");}
    catch{showMsg("目前的瀏覽器視窗無法切換全螢幕。");}
  };
  document.addEventListener("fullscreenchange",()=>{
    $("#screen").setAttribute("aria-label",document.fullscreenElement?"離開全螢幕":"全螢幕");
    if(sim.status==="ready"&&!watch)paintDispatch();
  });
  const trailer=$("#trailer-player"),movie=$("#trailer-video");
  function playTrailer(){
    $("#trailer-error").hidden=true;
    movie.poster="assets/trailer-poster.webp";
    movie.querySelector("track").src="assets/trailer-zh.vtt";
    movie.src=$("#trailer-download").href;
    movie.play().catch(error=>{
      // Browsers that require a second gesture still have native play controls.
      if(trailer.open&&error.name==="NotSupportedError")$("#trailer-error").hidden=false;
    });
  }
  function openTrailer(){
    if(sim.status!=="ready"||watch||modal.open||trailer.open)return;
    trailer.showModal();
    mixer.setHidden(true);
    playTrailer();
  }
  movie.addEventListener("error",()=>{
    if(trailer.open&&movie.error)$("#trailer-error").hidden=false;
  });
  $("#trailer-retry").onclick=playTrailer;
  $("#trailer-close").onclick=()=>trailer.close();
  trailer.addEventListener("click",e=>{
    if(e.target!==trailer)return;
    const r=trailer.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)trailer.close();
  });
  trailer.addEventListener("close",()=>{
    movie.pause();
    movie.removeAttribute("src");
    movie.load();
    mixer.setHidden(document.hidden||!!watch?.paused);
    $("#dispatch-trailer")?.focus({preventScroll:true});
  });
  function wakeSound(e){
    if(trailer.open||e.target?.closest?.("#sound,#dispatch-sound,#dispatch-trailer")||e.code==="KeyM"||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.type==="pointerdown"&&e.pointerType==="touch")return;
    mixer.unlock();
  }
  for(const type of ["pointerdown","touchend","click","keydown"])document.addEventListener(type,wakeSound,{capture:true,passive:true});
  document.addEventListener("keydown",e=>{
    if(trailer.open||academy||motion.configuring)return;
    if(!modal.open&&e.code==="Escape"&&(!$("#fh-options").hidden||!$("#fh-route").hidden)){
      e.preventDefault();fold();$("#stage").focus({preventScroll:true});return;
    }
    if(!menu.hidden){
      if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.code==="KeyM")mixer.toggle();
      return;
    }
    if((e.code==="AltLeft"||e.code==="AltRight")&&!e.ctrlKey&&!e.metaKey&&mouse.owner){
      e.preventDefault();mouse.hold(true);return;
    }
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(port){port.key(e,true);return;}
    if(modal.open)return;
    if(sim.status==="countdown"){
      if(movementKeys.has(e.code)){keys.add(e.code);e.preventDefault();paintCountdown();}
      if(!e.repeat&&e.code==="Escape")goHome();
      if(!e.repeat&&e.code==="KeyM")mixer.toggle();
      return;
    }
    if(!watch&&sim.status==="ready"){if(e.code==="KeyM")mixer.toggle();else if(e.code==="KeyH")dialog("guide");return;}
    if(sim.level.car&&e.code==="KeyC"){if(!e.repeat)centerCamera();return;}
    if(e.code==="KeyV"){
      if(!e.repeat){
        if(sim.level.car){chooseCamera(view.mode==="follow"?"first":"follow");return;}
        const modes=cameraButtons.filter(b=>!b.hidden).map(b=>b.dataset.cameraMode);
        chooseCamera(modes[(modes.indexOf(view.mode)+1)%modes.length]);
      }
      return;
    }
    if(watch){
      if(["KeyJ","KeyL","KeyI","KeyK"].includes(e.code))keys.add(e.code);
      if(!e.repeat&&e.code==="KeyM")mixer.toggle();
      if(e.code==="Escape"||(e.code==="Space"&&!e.target?.closest?.("button"))){e.preventDefault();if(!e.repeat)pauseWatch(!watch.paused);}
      return;
    }
    if(e.target?.closest?.("#field-ui button")&&["Space","ArrowUp","ArrowDown","ArrowRight","ArrowLeft"].includes(e.code)&&e.target.matches(":focus-visible"))return;
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();
    if(sim.status==="playing"&&EchoInput.isFire(e)){
      e.preventDefault();
      if(e.repeat){
        if(sim.shotTarget&&!sim.charging)shotLog().note(sim,"放開 F 再按一下");
      }else if(view.perspective&&mouse.retry)shotLog().note(sim,"點一下場景，重新鎖定滑鼠");
      else fireRelay(view.perspective?centre:null);
      return;
    }
    if(e.repeat){if(sim.status==="playing")keys.add(e.code);return;}
    if(e.code==="KeyH"){dialog("guide");return;}
    if(e.code==="Escape"){e.preventDefault();togglePause();return;}if(e.code==="KeyM"){mixer.toggle();return;}
    if(sim.status!=="playing")return;
    if(e.code==="KeyE"&&sim.canEngage){e.preventDefault();engage();return;}
    if(e.code==="KeyN"&&(sim.level.id===6||sim.level.campus)&&!sim.yard.running){
      const next=view.markerEls.find(el=>el.dataset.place===sim.nextStation);
      if(next){selectMarker(next);hud(true);}
      return;
    }
    if((sim.shotTarget||sim.level.car&&e.code==="Space")&&yardKeys[e.code]){
      e.preventDefault();useSkill(yardKeys[e.code]);return;
    }
    if(e.code===(sim.level.car?"KeyT":"KeyC")){cheer();return;}
    if(e.code==="KeyR")primary();else if(e.code==="KeyE"||e.code==="Space")action();else keys.add(e.code);
  });
  document.addEventListener("keyup",e=>{
    if(academy)return;
    if((e.code==="AltLeft"||e.code==="AltRight")&&mouse.alt){e.preventDefault();mouse.hold(false);}
    keys.delete(e.code);if(sim.status==="countdown")paintCountdown();port?.key(e,false);
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&trailer.open)movie.pause();
    if(!academy&&sim.status==="countdown")motion.suspend(document.hidden);
    mixer.setHidden(!!document.hidden||trailer.open||!!watch?.paused||!menu.hidden);resetInput();last=performance.now();accumulator=0;
    if(document.hidden){duel?.pause();port?.pause();mouse.use(null);mouse.hold(false);}
    if(port)return;
    if(watch){if(document.hidden)pauseWatch(true);return;}
    if(document.hidden&&["playing","rewinding"].includes(sim.status)&&!modal.open)dialog("pause");
  });
  window.addEventListener("blur",()=>{
    resultGuard.clear();
    if(academy)return;
    resetInput();port?.pause();
    if((motion.active||mouse.owner===controls)&&!motion.configuring&&!modal.open&&["playing","rewinding"].includes(sim.status))dialog("pause");
    mouse.hold(false);
  });
  function selectMarker(el){
    const id=el.dataset.place;
    attempt.act("mark",id);
    if(sim.route?.action===id&&!sim.yard.running){
      sim.say(id==="core"?"正在前往核心，到達後自動拾取":"正在前往 "+el.textContent+" · 移動即可取消");
    }
  }
  $("#markers").addEventListener("click",e=>{
    const el=e.target.closest("[data-place]");if(!el||modal.open||watch)return;
    if(sim.status==="playing"){selectMarker(el);hud(true);}
  });
  window.addEventListener("hashchange",()=>{
    if(motion.configuring)motion.stop();
    academy?.leave();
    const target=linkedLevel();if(!target)return;
    port?.leave();
    if(watch)stopWatch();
    if(panelMode==="demo")closePanel(false);
    syncClears();
    applyRouteMode(target);
    if(sim.status==="ready"){
      previewId=target.id;sim=createMission(target.id);sim.quizEnabled=library.settings.enabled;attempt=new EchoRecords.Attempt(sim);
      presentMission(0,savedCamera());dispatch();return;
    }
    if(target.id!==sim.level.id||target.quiz!==sim.quizEnabled)changeLevel(target.id);
  });
  scene.addEventListener("contextmenu",e=>{if(!port)e.preventDefault();});
  scene.addEventListener("pointerenter",trackAim);
  scene.addEventListener("pointerleave",()=>{if(mouse.owner!==controls&&!view.follow.orbit)forgetAim();});
  scene.addEventListener("pointercancel",()=>{if(mouse.owner!==controls)forgetAim();});
  scene.addEventListener("pointerdown",e=>{
    if(mouse.owner===controls&&e.pointerType!=="touch")return;
    if(!view.perspective&&sim.shotTarget&&e.button===0&&e.isPrimary){
      const bot=view.shotAt(view.pointerAt(e.clientX,e.clientY))?.target;
      pressedGuard=bot?{bot,id:e.pointerId,x:e.clientX,y:e.clientY}:null;
    }
    if(view.perspective&&!modal.open&&sim.status==="playing"&&!watch?.finished)view.follow.begin(e);
    if(view.follow.orbit?.held)paintCursor();else trackAim(e);
  });
  scene.addEventListener("pointermove",e=>{
    if(mouse.owner===controls&&e.pointerType!=="touch")return;
    view.follow.turn(e);
    if(view.follow.orbit?.held)return;
    if(view.follow.drag?.moved)forgetAim();else trackAim(e);
  });
  for(const type of ["pointercancel","lostpointercapture"])scene.addEventListener(type,e=>view.follow.end(e));
  scene.addEventListener("pointerup",e=>{
    if(mouse.owner===controls&&e.pointerType!=="touch")return;
    const down=pressedGuard;
    if(down?.id===e.pointerId)pressedGuard=null;
    if(view.follow.end(e)){
      if(sim.level.car&&e.pointerType==="touch")forgetAim();
      return;
    }
    if(watch||modal.open||sim.status!=="playing"||port)return;
    const travel=!!sim.level.car;
    if(e.button!==0&&!(travel&&e.button===2))return;
    if(sim.shotTarget&&e.button===0){
      const cursor=motion.active?centre:view.pointerAt(e.clientX,e.clientY);
      if(!cursor)return;
      const keep=down?.id===e.pointerId&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<14;
      fireRelay(cursor,keep?down.bot:null);
      return;
    }
    const p=view.floorAt(e.clientX,e.clientY);
    if(p)attempt.act("point",p.x,p.z);else sim.say("請點選平台表面或機關標記。");
    hud(true);
  });
  function setStick(e){
    const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
    const distance=Math.hypot(dx,dy),radius=r.width*.34;
    if(!radius)return;
    const travel=Math.min(1,distance/radius),speed=Math.max(0,(travel-.14)/.86),length=distance||1;
    stick.x=dx/length*speed;stick.y=dy/length*speed;
    pad.lastElementChild.style.transform="translate("+dx/length*travel*radius+"px,"+dy/length*travel*radius+"px)";
  }
  pad.onpointerdown=e=>{if(watch||sim.status!=="playing"||pid!==null)return;pid=e.pointerId;pad.setPointerCapture(pid);setStick(e);};
  pad.onpointermove=e=>{if(e.pointerId===pid)setStick(e);};
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===pid)resetStick();};
  $("#touch-use").onclick=action;
  const renderDispatch=EchoDispatch.mount($("#dispatch"),{
    map:EchoCityMap.draw,portrait:WarehouseView.portrait,
    choose(id){previewId=id;paintDispatch();},
    launch(id){
      if(id!==previewId||sim.status!=="ready"||modal.open||trailer.open||academy||watch)return false;
      changeLevel(id);return true;
    },
    motion(){
      if(previewId!==1||sim.status!=="ready"||watch||academy||modal.open)return;
      motion.open(1,(_,level)=>level===0?startAcademy(0):changeLevel(1),true);
    },
    selectMode:switchDispatchMode,settings:()=>dialog("settings"),cast:()=>dialog("cast"),
    screen:()=>$("#screen").click(),help:()=>dialog("guide"),sound:()=>mixer.toggle(),
    demo:()=>dialog("demo",sim.quizEnabled,previewId),medals:()=>openRecords("awards"),
    ranks:()=>openRecords("ranks"),trailer:openTrailer,academy:()=>startAcademy(0),
    practice(){changeLevel(7);enterPort(firstLink);}
  });
  loadBrief();dispatch();
  view=new WarehouseView(sim,(!watchLink&&linkedCamera)||savedCamera(),avatar);view.fieldBounds=fieldBounds;cameraButtonsState();
  if(!watchLink&&(linkedCamera||linkedAvatar)){
    query.delete("camera");query.delete("avatar");
    try{window.history.replaceState(null,"",window.location.pathname+(query.size?"?"+query:"")+(window.location.hash||""));}catch{}
  }
  document.addEventListener("pointerdown",e=>{
    if(!usedTouch&&e.pointerType==="touch"){usedTouch=true;updateMarkerSize();}
  },{capture:true,passive:true});
  anyTouch.addEventListener?.("change",updateMarkerSize);
  coarse.addEventListener?.("change",refreshInputMode);
  narrowScreen.addEventListener?.("change",refreshInputMode);updateSound();hud(true);
  if(watchLink){
    const level=Number(query.get("level"));
    dialog("demo",query.get("mode")==="polyu",validId(level)?level:0);
  }

  if(!watchLink&&query){
    const level=Number(query.get("ranks")),mode=query.get("mode");
    if(validId(level)&&Object.hasOwn(EchoRecords.modes,mode)){
      boardLevel=level;boardMode=mode;dialog("ranks");
      try{window.history.replaceState(null,"",window.location.pathname+(window.location.hash||""));}catch{}
    }
  }
  const trainingLink=query?.get("training")==="1";
  const novice=!linkedAvatar&&!linkedCamera&&!book.read("academy/seen")&&!completed.size;
  if(!modal.open&&!watchLink&&!link&&(trainingLink||novice)){
    if(trainingLink){
      query.delete("training");
      try{window.history.replaceState(null,"",location.pathname+(query.size?"?"+query:"")+location.hash);}catch{}
    }
    startAcademy();
  }
  last=performance.now();requestAnimationFrame(loop);
})();
