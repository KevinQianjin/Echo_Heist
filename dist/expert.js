/* Three expert operations use positional recordings and the same 60-second clock as the campaign. */
(() => {
  "use strict";
  const {FacilityMission,levels}=EchoCampaign,{clamp,readTape}=EchoSim;
  const pt=(x,z)=>({x,z}),d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const pad=(id,symbol,name,x,y,z)=>({id,symbol,name,at:[x,y,z]});
  const ramp=[2.65,3.5,1.60];
  const alt=x=>clamp((x-ramp[0])/ramp[1],0,1)*ramp[2];
  class ExpertMission extends FacilityMission {
    newRun(){
      super.newRun();this.flags={};this.contacts=new Set();this.phase=0;this.charge=0;
      this.timer=0;this.hold=0;this.note="";
      this.crossed=false;this.cycle=0;this.missed=false;
    }
    height(x){return this.level.highDeck?alt(x):0;}
    surface(x){return this.height(x)>0?"ramp":"ground";}
    active(id){return this.contacts.has(id);}
    contactAt(actor){return this.level.pads.find(id=>d(actor,this.level.points[id])<.76);}
    near(){
      const here=this.contactAt(this.player);
      if(here)return here;
      return this.level.actions.find(id=>d(this.player,this.level.points[id])<.98)||null;
    }
    stepMechanisms(dt){
      this.contacts.clear();
      const on=this.contactAt(this.player);
      this.player.use=on||null;if(on){this.contacts.add(on);this.flags[on]=true;}
      for(const tape of this.tapes){
        const other=this.contactAt(readTape(tape,this.time));if(other)this.contacts.add(other);
      }
      this.puzzle(dt);
      for(const [i,g] of this.level.gates.entries()){
        const open=this.gatePowered(i);
        const occupied=Math.abs(this.player.x-g.x)<.34 && Math.abs(this.player.z-g.z)<g.half+.12;
        if(open||!occupied)this.gateOpen[i]=clamp(this.gateOpen[i]+dt*(open?1.9:-2.2),0,1);
      }
    }
    gatePowered(){return this.phase===2;}
    navigate(x,z,action=null){
      if(this.status==="playing")this.planRoute(x,z,action,"棧橋以外沒有落腳點。");
    }
    routeBlocked(route){
      const g=this.level.gates.find((g,i)=>this.gateOpen[i]<.77&&Math.abs(this.player.x-g.x)<.70&&Math.abs(this.player.z-g.z)<g.half+.30);
      if(!g){EchoSim.Mission.prototype.routeBlocked.call(this,route);return;}
      route.stuck=0;if(route.waiting!==g.id){route.waiting=g.id;this.say(g.wait);}
    }
    interact(wanted){
      if(this.status!=="playing")return;
      if(wanted==="clear"&&this.level.points.clear&&d(this.player,this.level.points.clear)<.86){this.say("已離開內門踏板，可在這裡記錄倒帶。");return;}
      const id=this.near();
      if(!id||(wanted&&wanted!==id)){this.say("先走到機關旁，再按 E。");return;}
      this.route=null;this.player.walking=false;
      if(this.level.actions.includes(id)){this.operate(id);return;}
      this.player.use=id;this.flags[id]=true;this.say(this.level.controls[id]+"已有人站定。");
    }
    rewindHint(){return this.level.rewind[this.tapes.length-1];}
    goal(){return this.level.tasks[Math.min(this.phase,2)][0];}
    isTaskDone(id){return id==="goal"?this.status==="won":this.level.tasks.findIndex(t=>t[0]===id)<this.phase && this.level.tasks.some(t=>t[0]===id);}
    updatePatrol(){}
  }
  class Relay extends ExpertMission {
    active(id){return super.active(id)&&(id!=="c"||this.lit.violet!=null);}
    get carrierAt(){
      const tape=this.tapes.find(t=>t.info?.role==="c");
      return tape?.linkAt==null?null:Math.max(tape.info.at,tape.linkAt);
    }
    describeRecording(){
      const info=super.describeRecording();
      if(this.legacyReplay||this.tapes.length!==1||
        !(info.role==="b"&&this.hasOtherRole("c")||info.role==="c"&&this.hasOtherRole("b")))return info;
      // Rehearse just the two operators with the player at spawn. Crossing B,
      // completing the handoff and being able to walk through the gate differ.
      const preview=new Relay(this.level);
      preview.start();
      preview.tapes=[...this.tapes,{frames:this.frames,linkAt:this.yard.clearedAt}];
      while(preview.status==="playing"&&preview.gateOpen[0]<.77)preview.tick(EchoSim.STEP);
      if(preview.gateOpen[0]<.77)return {...info,issue:"handoff"};
      const left=EchoSim.DURATION-preview.time;
      return {...info,gateAt:preview.time,left,late:left<10-1e-7};
    }
    rewindHint(){
      if(this.hasOtherRole("b")&&this.hasOtherRole("c"))return "現在點晶片，角色會在東閘前等候，開閘後自動取件。";
      return this.hasOtherRole("c")?"前往 A，等 C 接通再校準。校準完成後換到 B。":"前往 C，清場後留守並倒帶。";
    }
    interact(wanted){
      super.interact(wanted);
      if(this.status==="playing")this.promptShot();
    }
    puzzle(dt){
      const a=this.active("a"),b=this.active("b"),c=this.active("c");
      if(this.phase===2){
        if(b&&c&&!a)return;
        this.resetRelay("接收端失去供電，請重新送訊。");return;
      }
      if(this.phase===0){
        this.charge=a&&c&&!b?clamp(this.charge+dt/1.4,0,1):0;
        if(this.charge>=1){this.phase=1;this.timer=4.6;this.hold=0;this.note="";this.say("載波已鎖定。離開 A，於 4.6 秒內交給 B。");}
        return;
      }
      this.timer=Math.max(0,this.timer-dt);
      if(!c||a&&b||this.timer<=0){this.resetRelay(!c?"C 失去載波。":a&&b?"A、B 同時發訊，頻道衝突。":"錯過交接時間。");return;}
      this.hold=!a&&b?this.hold+dt:0;
      if(this.hold>=.60){this.phase=2;this.note="";this.say("B 已接手。保持 B 與 C，發射艙已開放。");}
    }
    resetRelay(note){this.phase=0;this.charge=0;this.hold=0;this.timer=0;this.note=note;this.say(note);}
    operate(){if(this.phase===2&&this.active("b")&&this.active("c")&&!this.active("a"))this.finish();else this.say("先完成交接，讓 B 與 C 保持通電。");}
    readout(){
      if(this.hasOtherRole("b")&&this.hasOtherRole("c")){
        const at=this.tapes.find(t=>t.info?.gateAt!=null)?.info.gateAt;
        if(this.gateOpen[0]>=.77)return {label:"東閘已開",value:"B + C",fill:1,detail:"穿過東閘，取走中繼晶片"};
        if(at>this.time)return {label:"東閘開啟倒數",value:(at-this.time).toFixed(1)+"s",fill:this.time/at,detail:"先點晶片，到閘前等候"};
      }
      if(this.phase===0&&this.carrierAt!=null&&!this.active("c")&&this.time<this.carrierAt){
        return {label:"C 接通倒數",value:(this.carrierAt-this.time).toFixed(1)+"s",fill:this.time/this.carrierAt,
          detail:this.active("a")?"留在 A，C 接通後才開始校準":"先到 A 等分身接通 C"};
      }
      if(this.phase===0)return {label:"載波校準",value:Math.round(this.charge*100)+"%",fill:this.charge,detail:this.note||
        (this.yard.done?"留在 C 倒帶":!this.hasOtherRole("c")?"先在 C 清場，站穩倒帶":
        !this.active("c")?"等待 C 接通":!this.active("a")?"到 A 開始校準":"留在 A，再等 "+(1.4*(1-this.charge)).toFixed(1)+" 秒")};
      if(this.phase===1)return {label:"交接剩餘",value:this.timer.toFixed(1)+"s",fill:this.timer/4.6,detail:"A 離位，B 接手，C 持續供電"};
      return {label:"訊號已接通",value:"B + C",fill:1,detail:this.hasOtherRole("b")?"等待東閘打開":"留在 B，記錄並倒帶"};
    }
  }
  class Airlock extends ExpertMission {
    get exitWindow(){return this.legacyReplay?3.35:5;}
    useNearest(){
      if(!this.legacyReplay&&this.phase===2&&this.near()!=="goal"){
        // A second E must never stop the trip or send the player back to C.
        if(this.route?.action!=="goal")this.target("goal");
        return;
      }
      super.useNearest();
    }
    // The A tape must end OFF the pad. Budget from the release, not the rewind.
    get opener(){return this.tapes.find(t=>t.info?.releasedAt!=null);}
    get supplier(){return this.tapes.find(t=>t.info?.role==="b");}
    get nextStation(){
      if(!this.opener)return this.flags.a?"clear":"a";
      if(!this.supplier)return "b";
      return this.phase===2?"goal":"gauge";
    }
    describeRecording(){
      const info=super.describeRecording();
      if(info.role==="a")return {...info,issue:"release"};
      if(info.role!=="b"&&!this.flags.a)return info;
      const supplying=info.role==="b";
      let at=info.at;
      if(!supplying){
        at=(this.frames.findLastIndex(f=>f.use==="a")+1)*EchoSim.STEP;
        info.releasedAt=at;info.at=at;
      }
      const release=supplying?this.opener?.info.releasedAt:at;
      const supply=supplying?at:this.supplier?.info.at;
      info.left=Math.max(0,EchoSim.DURATION-Math.max(release??0,supply??0));
      if(release!=null&&supply!=null&&release-supply>=.45)info.issue="interlock";
      else info.late=info.left<this.level.reserve;
      return info;
    }
    rewindHint(){
      if(!this.opener)return "先錄 A 開門和退位，讓自己有時間進入校壓艙。";
      if(!this.supplier)return "等 A 退位再上 B，給最後一輪留 20 秒清場和出門。";
      return "先進艙到 C，B 供壓時迎戰兩波守衛。";
    }
    onBalloonHit(){this.say("守衛已清除，站在 C 等候自動鎖壓。");}
    inChamber(){const p=this.player;return p.x>-1.52&&p.x<3.0&&Math.abs(p.z)<1.68;}
    puzzle(dt){
      const a=this.active("a"),b=this.active("b");
      if(this.crossed)return;
      if(this.phase===2){
        this.timer=Math.max(0,this.timer-dt);
        if(this.timer<1e-7)this.timer=0;
        if(this.timer===0&&this.player.x<(this.legacyReplay?3.10:this.level.gates[1].x)){
          this.fail("錯過出艙時間","鎖壓後點天橋出口或按 E，5 秒內穿過外門。重試會保留兩個分身。");
        }
        return;
      }
      this.phase=this.inChamber()?1:0;
      if(this.phase===1 && a && b){
        this.hold+=dt;if(this.hold>=.45)this.fail("氣閘互鎖","A 還有人時 B 已供壓。讓 A 先離位，或把 B 的錄影延後。");
      }else this.hold=0;
      const sealed=this.phase===1&&!a&&b&&this.gateOpen[0]<.12;
      // The regulator holds below green while the guards still have energy.
      const held=sealed&&!this.yard.done;
      const rate=this.charge<.56?.14:.052;
      this.charge=clamp(this.charge+dt*(sealed?rate:-.30),0,held?.56:1);
      if(sealed&&this.yard.done&&this.near()==="gauge"&&this.charge>=.58&&this.charge<=.76){
        this.yard.damage.length=0;
        this.phase=2;this.timer=this.exitWindow;this.say("已自動鎖壓，立即點天橋出口。");
      }
      if(this.charge>=.94)this.fail("艙壓超限","壓力升過安全帶。下次清場後站在 C，艙壓達 58% 至 76% 時會自動鎖壓。");
    }
    gatePowered(i){return i===0?this.active("a")&&!this.active("b")&&this.phase!==2:this.phase===2&&this.timer>0;}
    updatePatrol(){
      if(this.phase===2&&!this.crossed&&this.player.x>=(this.legacyReplay?3.57:this.level.gates[1].x)){
        this.crossed=true;this.say("已通過外門，繼續前往天橋出口。");
      }
    }
    operate(id){
      if(id==="gauge"){
        if(this.phase===2){this.say("已鎖壓，趁外門開啟時通過。");return;}
        this.say(this.yard.done?"站在 C，等艙壓進入綠帶。":this.level.receiver.prompt);
      }else if(this.crossed)this.finish();else this.say("先從 C 鎖住艙壓，再穿過外門。");
    }
    readout(){
      if(this.crossed)return {label:"已通過外門",value:"OPEN",fill:1,detail:"前往天橋出口"};
      if(this.phase===2)return {label:"外門剩餘",value:this.timer.toFixed(1)+"s",fill:this.timer/this.exitWindow,detail:"已自動鎖壓，立即穿過外門"};
      return {label:"艙內壓力",value:Math.round(this.charge*100)+"%",fill:this.charge,band:[.58,.76],detail:this.phase===0?"A 開內門，先進艙":this.active("a")?"A 必須離開，內門才能密封":!this.active("b")?"等待 B 遠端供壓":!this.yard.done?"先擊退兩波守衛":this.returnStation?"回到 C 鎖壓":"綠帶 58–76% 自動鎖壓"};
    }
  }
  const orbit={period:15,first:5,firstEnd:7.4,second:10.8,secondEnd:13.4};
  function beat(time){
    const t=time%orbit.period;
    if(t<orbit.first)return {id:"wait",name:"等待第一拍",left:orbit.first-t};
    if(t<orbit.firstEnd)return {id:"first",name:"第一拍",left:orbit.firstEnd-t};
    if(t<orbit.second)return {id:"transfer",name:"換位",left:orbit.second-t};
    if(t<orbit.secondEnd)return {id:"second",name:"第二拍",left:orbit.secondEnd-t};
    return {id:"send",name:"發送窗口",left:orbit.period-t};
  }
  // Rehearse the two contact windows using absolute playback frames. An echo
  // holds its last frame. One or both recordings can be tested, in either order.
  function syncPlan(tapes){
    if(!tapes.length)return null;
    for(let cycle=0;cycle*orbit.period<EchoSim.DURATION;cycle++){
      const base=cycle*orbit.period,beats=[];
      for(const [start,end,pads] of [[orbit.first,orbit.firstEnd,"ab"],[orbit.second,orbit.secondEnd,"cd"]]){
        let ticks=0,previous="";
        for(let i=Math.round((base+start)/EchoSim.STEP);i<Math.round((base+end)/EchoSim.STEP);i++){
          const ids=tapes.map(t=>readTape(t,i*EchoSim.STEP).use);
          const key=ids.join("");
          ticks=ids.every(id=>id&&pads.includes(id))&&new Set(ids).size===ids.length?(previous===key?ticks+1:1):0;
          previous=key;
          if(ticks*EchoSim.STEP>=.9){
            beats.push({ids,at:(i+1-ticks)*EchoSim.STEP});break;
          }
        }
        if(!beats.length)break;
      }
      if(beats.length===2)return {cycle,first:beats[0],second:beats[1]};
    }
    return null;
  }
  class Observatory extends ExpertMission {
    newRun(){
      super.newRun();
      this.sync=syncPlan(this.tapes);
      if(this.pairedCycle!=null)this.cycle=this.pairedCycle;
      this.recordedBeat=null;this.standing=0;this.secondReached=false;
      const first=this.sync?.first.ids[0],second=this.sync?.second.ids[0];
      this.from=first==="a"?"b":"a";this.to=second==="c"?"d":"c";
    }
    // Rehearsing one tape is still free-form. With two tapes, only the
    // complete pair of recorded beats can arm E, even if A/B arrived early.
    get pairedCycle(){return !this.legacyReplay&&this.tapes.length===2?this.sync?.cycle:null;}
    get canEngage(){
      return this.status==="playing"&&this.pairedCycle===3&&!this.yard.active&&
        this.time>=40-1e-7&&this.time<50-1e-7&&!this.route&&this.near()==="goal";
    }
    engage(){
      if(!this.canEngage)return;
      this.yard.enter(this);
      this.say("提早迎戰 · 第 50 秒同步，清場後回到 E。");
    }
    get targetCycle(){
      if(this.sync)return this.sync.cycle;
      if(this.recordedBeat!=null&&(this.time<this.recordedBeat*orbit.period+orbit.secondEnd||
        this.secondReached))return this.recordedBeat;
      return Math.floor((this.time+orbit.period-orbit.firstEnd+.9-this.standing)/orbit.period);
    }
    get nextStation(){
      if(this.tapes.length===2)return "goal";
      return this.recordedBeat===this.targetCycle&&this.time>=this.targetCycle*orbit.period+orbit.firstEnd?this.to:this.from;
    }
    describeRecording(){
      const info=super.describeRecording(),draft={frames:this.frames};
      if(this.tapes.length>=2)return info;
      const plan=syncPlan([...this.tapes,draft]);
      if(!plan)return {...info,issue:this.tapes.length&&syncPlan([draft])?"differentBeat":"incompleteBeat"};
      return {...info,beat:plan.cycle,route:[plan.first.ids.at(-1),plan.second.ids.at(-1)]};
    }
    rewindHint(){
      if(!this.sync)return "分身未能同步。暫停後可選擇重錄。";
      return "第 "+(this.sync.cycle+1)+" 圈同步 · "+(this.tapes.length===2?"沿中橋前往 E，站穩兩拍。":
        "這輪錄 "+this.from.toUpperCase()+" 換 "+this.to.toUpperCase()+"，到站後再倒帶。");
    }
    // Preserve a valid pair of echoes during combat. Sending still requires the player on E.
    active(id){
      return super.active(id)||id==="goal"&&this.yard.active&&
        (this.legacyReplay||this.yard.running||this.phase>0);
    }
    get sending(){
      return this.phase===2&&this.time>=this.cycle*orbit.period+orbit.secondEnd&&
        (this.time%orbit.period>=orbit.secondEnd||this.time%orbit.period<orbit.first);
    }
    onBalloonHit(){this.say("守衛已清除，站在 E 等同步發送。");}
    puzzle(dt){
      if(this.pairedCycle!=null&&this.time<this.pairedCycle*orbit.period)return;
      if(this.tapes.length<2){
        this.standing=beat(this.time).id==="first"&&this.player.use===this.from?this.standing+dt:0;
        if(this.standing>=.90)this.recordedBeat=Math.floor(this.time/orbit.period);
        if(this.player.use!==this.to)this.secondReached=false;
        else if(this.recordedBeat!=null&&this.time<=this.recordedBeat*orbit.period+orbit.secondEnd-.9)this.secondReached=true;
      }
      if(this.phase===2&&this.active("goal")&&this.active("c")&&this.active("d")&&!this.active("a")&&!this.active("b")){
        if(this.yard.done&&this.near()==="goal"&&this.sending)this.finish();
        return;
      }
      if(this.yard.active&&(this.missed||Math.floor(this.time/orbit.period)!==this.cycle)){
        if(this.yard.done)this.fail("分身未能同步",this.phase===0?"第一拍未能同步。重試本輪，提早清場後回到 E 站穩。":"請重試本輪，確保兩個分身在第二拍站上 C 和 D。");
        return;
      }
      const cycle=Math.floor(this.time/orbit.period);
      if(this.pairedCycle!=null&&cycle!==this.pairedCycle)return;
      if(cycle!==this.cycle){this.cycle=cycle;this.phase=0;this.charge=0;this.missed=false;}
      const b=beat(this.time),a=this.active("a"),north=this.active("b"),c=this.active("c"),d=this.active("d"),e=this.active("goal");
      if(this.phase>0&&!e){this.phase=0;this.charge=0;this.missed=true;}
      if(this.phase===0){
        if(b.id==="first"&&!this.missed){
          this.charge=a&&north&&e&&!c&&!d?clamp(this.charge+dt/.90,0,1):0;
          if(this.charge>=1){this.phase=1;this.charge=0;this.say("第一拍鎖定。分身換到 C、D，你可在封鎖區內閃避。");}
        }else if(["transfer","second","send"].includes(b.id))this.missed=true;
      }else if(this.phase===1){
        if(b.id==="second"&&!this.missed){
          this.charge=c&&d&&e&&!a&&!north?clamp(this.charge+dt/.90,0,1):0;
          if(this.charge>=1){this.phase=2;this.say("第二拍鎖定。清場後在 E 自動發送。");}
        }else if(b.id==="send")this.missed=true;
      }else if(!c||!d||a||north){this.phase=0;this.charge=0;this.missed=true;}
    }
    operate(){
      if(this.pairedCycle!=null&&this.phase===0&&!this.missed&&!this.yard.running){
        this.say("已到 E，留在這裡等第 "+(this.pairedCycle+1)+" 圈同步。");return;
      }
      this.say(this.yard.done?"留在 E，等發送窗口開啟。":this.level.receiver.prompt);
    }
    readout(){
      const cycle=Math.floor(this.time/orbit.period),t=this.time%orbit.period;
      if(this.pairedCycle!=null&&this.phase===0&&!this.missed&&this.time<this.sync.first.at){
        const seconds=this.sync.first.at-this.time;
        return {label:"第 "+(this.pairedCycle+1)+" 圈同步",value:seconds.toFixed(1)+"s",fill:this.time/this.sync.first.at,
          detail:this.yard.done?"已清場，回 E 等同步":this.near()==="goal"?"留在 E 等第一拍":"沿中橋到 E 調度台"};
      }
      const b=this.phase!==2?beat(this.time):this.sending?
        {id:"send",name:"發送窗口",left:(t<orbit.first?0:orbit.period)+orbit.first-t}:
        {id:"send",name:"等待發送",left:orbit.secondEnd-t};
      const details={wait:"到 E 等兩個分身",first:"A + B + E 同步 0.9 秒",transfer:"留在 E，等分身換位",second:"C + D + E 同步 0.9 秒",send:!this.yard.done?"擊退所有守衛":this.returnStation?"回到 E 發送":"留在 E 自動發送"};
      return {label:"第 "+(cycle+1)+" 圈 · "+b.name,value:b.left.toFixed(1)+"s",fill:(this.time%orbit.period)/orbit.period,
        detail:this.tapes.length<2?"每圈 15 秒 · 分身按原時間重播":this.missed&&cycle>=(this.sync?.cycle??0)?"錯過同步，重試本輪保留分身":details[b.id]};
    }
  }
  const relay={
    receiver:{station:"c",id:"violet",center:[4.76,2.17,.38],record:true,
      prompt:"站穩 C，擊退三台守衛接通載波，再按 R 倒帶。",success:"載波已接通。留守 C 並倒帶，讓分身重演。"},
    id:4,missionClass:Relay,expert:true,title:"港鐵車站",english:"MTR Station",district:"金鐘月台",brief:"讓載波由 A 換到 B，恢復金鐘站的中繼訊號。",short:"在 C 擊退三台守衛，讓 A 與 B 限時交接。",
    spawn:pt(-8.1,3.86),points:{a:pt(-7.70,-2.73),b:pt(-3.71,2.62),c:pt(2.02,-1.75),goal:pt(8.12,1.33)},
    platforms:[[-10.42,-2.06,-5.35,5.44],[.57,4.51,-4.82,4.34],[6.27,10.39,-3.70,4.02]],
    bridges:[[-2.16,.67,-1.10,1.00],[4.41,6.37,.84,2.74]],gates:[{id:"link",x:5.35,z:1.79,half:.95,wait:"東閘正在等 B 接手訊號。"}],blocks:[[-9.86,-8.00,-5.12,-3.72],[2.36,4.14,-4.53,-3.15],[7.22,9.46,-2.88,-1.00]],
    pads:["a","b","c"],actions:["goal"],controls:{a:"A 發送台",b:"B 接收台",c:"C 載波台"},
    prompts:{a:"發送",b:"接收",c:"維持載波",goal:"取走中繼晶片"},
    tasks:[["prime","C","擊退三台守衛穩定載波"],["handoff","B","限時交接"],["goal","gem","取得晶片"]],
    marks:[pad("a","A","發送",-7.70,1,-2.73),pad("b","B","接收",-3.71,1,2.62),pad("c","C","載波",2.02,1,-1.75),pad("goal","gem","晶片",8.15,2.45,.86)],
    welcome:"先到 C 擊退三台守衛，留在原地倒帶。接著要在同一段錄影裡從 A 換到 B。",
    rewind:["C 的分身會重播。等載波校準完成，從 A 趕到 B 再倒帶。","確認 B 與 C 同時在線，再穿過東閘。"],
    guide:["在 C 擊退三台守衛，留在 C 倒帶。下一輪先去 A，等分身完成清場、接通 C。","A 和 C 同時在線 1.4 秒後開始交接。離開 A，於 4.6 秒內在 B 站穩 0.6 秒。A、B 同時發送會造成衝突。","留在 B 倒帶，保留完整換位。最後一輪可立刻點晶片，角色會在東閘前等候，開閘後自動前進。"],
    won:"中繼晶片已取得",outcome:"月台訊號已恢復。沿著線索前往中環，穿越雨夜天橋。"
  };
  const airlock={
    reserve:20,
    receiver:{station:"gauge",id:"gold",center:[2.06,1.94,.78],
      prompt:"擊退兩波守衛，再站到 C 鎖壓。",success:"艙壓已鎖定。"},
    id:5,missionClass:Airlock,expert:true,title:"中環",english:"Central",district:"雨夜天橋",brief:"在雨中天橋錯開兩個分身的值守時間，在綠帶內鎖壓。",short:"錯開供壓，清場後回到 C 鎖壓。",
    spawn:pt(-8.50,3.10),points:{a:pt(-7.60,-2.50),b:pt(-4.12,3.23),clear:pt(-5.05,-.71),gauge:pt(.58,-.05),goal:pt(8.24,1.25)},
    platforms:[[-10.42,-3.75,-5.32,5.35],[-1.57,2.99,-1.69,1.69],[5.03,10.44,-4.46,4.56]],
    bridges:[[-3.87,-1.46,-.95,.95],[2.87,5.15,-.95,.95]],gates:[{id:"inner",x:-2.12,z:0,half:.95,wait:"等 A 開啟內門，再進入校壓艙。"},{id:"outer",x:3.32,z:0,half:.95,wait:"外門關閉，先到 C 鎖壓。"}],
    blocks:[[-9.90,-8.16,-4.97,-3.30],[6.14,9.84,-3.82,-1.30]],
    pads:["a","b"],actions:["gauge","goal"],controls:{a:"A 內門踏板",b:"B 供壓踏板"},prompts:{a:"開啟內門",b:"供壓",gauge:"查看艙壓",goal:"前往天橋出口"},
    tasks:[["inside","A","進入校壓艙"],["seal","C","清場後在 C 鎖壓"],["goal","gem","通過外門"]],
    marks:[pad("a","A","內門",-7.6,1,-2.5),pad("b","B","供壓",-4.12,1,3.23),pad("clear","shield","退位",-5.05,.61,-.71),pad("gauge","C","鎖壓",.58,2.38,-.72),pad("goal","gem","天橋出口",8.24,2.52,.88)],
    welcome:"先錄 A 開門，再走到「退位」才倒帶。建議留 20 秒應付兩波守衛與出門。",
    rewind:["第二段錄影可先在起點等候，讓 A 有時間退位，再走上 B 供壓。","現在進艙等分身換手。清場後站在 C，綠帶內自動鎖壓。"],
    guide:["A 控制內門。錄影時踏上 A，留出進艙時間，再點退位或自行走開。若錄影停在 A，內門會一直開著。","另錄一段延遲踏上 B 的動作。最後一輪先到 C，人在艙內時 A、B 同時運作會觸發互鎖。","在 C 迎戰兩波守衛。戰鬥時艙壓最高為 56%。清場後站回 C，進入 58–76% 綠帶會自動鎖壓。立即點天橋出口或按 E，在 5 秒內穿過外門。"],
    won:"雨夜天橋已通過",outcome:"天橋的訊號指向葵青碼頭。前往調度台補上缺失的座標。"
  };
  const observatory={
    receiver:{station:"goal",id:"blue",center:[5.03,3.94,.09],
      prompt:"擊退守衛，回到 E 自動發送。",success:"貨櫃座標已送出。"},
    id:6,ramp,missionClass:Observatory,expert:true,highDeck:true,title:"葵青碼頭",english:"Kwai Tsing",district:"貨櫃調度",brief:"在吊機下換位，讓分身同步送出貨櫃座標。",short:"錄下兩次換位，抓準時機擊退守衛。",
    spawn:pt(-8.42,.06),points:{a:pt(-6.93,-3.10),b:pt(-7.05,3.33),c:pt(1.22,-3.18),d:pt(1.30,3.20),goal:pt(7.86,.36)},
    platforms:[[-10.40,-4.42,-5.20,5.27],[6.08,10.43,-3.00,3.13]],
    bridges:[[-4.54,2.62,-4.22,-2.11],[-4.54,2.62,2.12,4.25],[-4.54,6.21,-.89,.89]],
    gates:[],blocks:[[-10.04,-8.32,-4.92,-3.62],[8.52,10.06,-2.82,-1.28]],
    pads:["a","b","c","d","goal"],actions:["goal"],controls:{a:"A 西北站",b:"B 西南站",c:"C 東北站",d:"D 東南站",goal:"E 調度台"},
    prompts:{a:"校準 A",b:"校準 B",c:"校準 C",d:"校準 D",goal:"發送座標"},
    tasks:[["first","A","錄下 A 換 C"],["second","B","錄下 B 換 D"],["goal","E","守住 E，清場發送"]],
    marks:[pad("a","A","西北",-6.93,.96,-3.10),pad("b","B","西南",-7.05,.96,3.33),pad("c","C","東北",1.22,.96,-3.18),pad("d","D","東南",1.30,.96,3.20),pad("goal","E","發送台",7.86,4.59,.08)],
    welcome:"每圈 15 秒。錄下 A 換 C、B 換 D 的兩段動作，最後自己守 E。",
    rewind:["錄第二段換位。用同一個調度節拍，讓分身準時抵達。","這一輪前往 E 守住兩拍，清場後回到 E 等待發送。"],
    guide:["每 15 秒一圈。第一拍是圈內第 5.0 至 7.4 秒，A、B、E 需一起站穩 0.9 秒。你可以單獨錄下自己的部分。","第一拍過後換位。第 10.8 至 13.4 秒改由 C、D、E 同步 0.9 秒，A、B 必須空出。第一拍鎖定後，離開 E 閃避也能維持同步。","用兩段錄影分別完成 A 到 C、B 到 D。最後自己站上 E，第一拍鎖定後迎戰五台守衛。第二拍鎖定後，讓分身留在 C、D。擊退守衛後回到 E，第 13.4 秒至下一圈第 5 秒會自動發送。若錯過，保持同步就能等下一次。"],
    won:"貨櫃座標已送出",outcome:"六座站點重新接通。返航訊號指向維港海旁的轉運倉。"
  };
  observatory.guide.push("兩個分身會按錄好的圈次同步。若是第 4 圈，可在時間軸 00:40 至 00:50 站在 E，按 E 或點「提早迎戰」。也可等第一拍鎖定再開戰。清場後回 E 等同步發送。");
  levels.push(relay,airlock,observatory);
  EchoCampaign.ExpertMission=ExpertMission;EchoCampaign.expertAltitude=alt;EchoCampaign.orbitBeat=beat;
  EchoCampaign.orbit=orbit;EchoCampaign.syncPlan=syncPlan;
})();
