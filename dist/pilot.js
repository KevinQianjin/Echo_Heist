/* Options are built from the mission briefings. The trained policy selects routes,
   recording times and sensor thresholds. Every issued action uses a player control. */
(() => {
  "use strict";
  const go=(target,note)=>({type:"go",target,note});
  const tap=(target,note)=>({type:"tap",target,note});
  const wait=(note,ready)=>({type:"wait",note,ready});
  const rewind={type:"rewind",note:"錄下這段路線，交給下一輪的分身"};
  const hold=ticks=>wait("站穩機關，讓分身錄下最後的位置",(_game,elapsed)=>elapsed>=ticks/30);
  const clock=(ticks,note)=>wait(note,game=>game.time>=ticks/30);
  function cross(index,p){
    return wait("觀察第 "+(index+1)+" 道雷射，抓準穿越空檔",game=>{
      const pulse=EchoCampaign.pulse(game.time,game.level.beams[index].offset);
      return pulse.live?pulse.remaining<=p.lead/30:pulse.remaining>=p.clearance/30;
    });
  }
  const clear=note=>({type:"defend",note});
  function options(id,p){
    switch(id){
      case 1:{
        const first=[go("crane"),clear("擊退吊車守衛"),hold(p.hold),rewind,go("lift")];
        if(p.vent)return [...first,wait("搭上貨櫃，等側面風管接近",g=>g.liftY>=p.ventHeight/100),
          tap("vent","從貨櫃側面進入維修風管"),wait("穿過風管進入金庫",g=>g.ventUsed),go("core")];
        const upper=wait("等待貨櫃與上層月台對齊",g=>g.liftY>=EchoSim.H-.06);
        return [...first,upper,go("lock"),rewind,go("lift"),upper,wait("等分身打開金庫門",g=>g.door>=.76),go("core")];
      }
      case 2: case 3:{
        const stations=p.reverse?["beta","alpha"]:["alpha","beta"];
        const pads=stations.flatMap(station=>[go(station),...(id===2&&station==="beta"?[clear("擊退泵站守衛，啟動東閘")]:[]),hold(p.hold),rewind]);
        if(id===2)return [...pads,go("goal"),wait("等兩道水閘加壓完成",g=>g.pressurized),tap("goal","領取密鑰")];
        return [...pads,go("entry"),clear("解除入口防線"),wait("等入口開啟",g=>g.gateOpen[0]>=.77),cross(0,p),...(p.shelter?[go("shelter"),cross(1,p)]:[]),go("goal")];
      }
      case 4:{
        const carrier=[go("c"),clear("守住 C，接通載波"),hold(p.hold),rewind];
        const switchAt=p.carrierFirst?wait("等待 A 與 C 校準載波",g=>g.phase===1):clock(p.switchAt,"守住發送台，等待交接");
        const relay=[go("a"),switchAt,go("b"),hold(p.hold),rewind];
        return [...(p.carrierFirst?[...carrier,...relay]:[...relay,...carrier]),go("goal")];
      }
      case 5:{
        const inner=[go("a"),clock(p.release,"留出進艙時間，再讓分身離開內門"),go("clear"),rewind];
        const pressure=[clock(p.supply,"等待內門分身退位，再開始供壓"),go("b"),rewind];
        return [...(p.innerFirst?[...inner,...pressure]:[...pressure,...inner]),go("gauge"),
          clear("擊退兩波守衛"),wait("站穩 C，等綠帶鎖壓",g=>g.phase===2),go("goal")];
      }
      case 6:{
        const north=[go("a"),clock(p.north,"在西北站守住第一拍"),go(p.swap?"d":"c"),rewind];
        const south=[go("b"),clock(p.south,"在西南站守住第一拍"),go(p.swap?"c":"d"),rewind];
        return [...(p.northFirst?[...north,...south]:[...south,...north]),go("goal"),
          clear("保護調度台"),wait("等分身同步後送出座標",g=>g.status==="won")];
      }
      case 7:return [
        go("a","站穩供電，預備開橋"),hold(p.hold),rewind,
        go("source","領取核心，等分身供電"),
        wait("等待光橋展開",g=>g.bridgeOpen),
        go("shelf","清除貨櫃區守衛，在 B 固定核心"),hold(p.handoff),rewind,
        go("shelf","接應分身，挑戰泡泡王"),
        go("goal","帶著核心沿加速帶直奔出口")
      ];
      case 8: case 9: case 10: case 11: case 12:{
        const l=EchoCampaign.levels[id-1];
        const tape=route=>[...route.map(k=>go(k)),hold(p.hold),rewind];
        return [...tape(l.tracks.a),...tape(l.tracks.b),go("hub"),clear("同步後守住"+l.names[2]),
          ...(id===8?[]:l.after.map(k=>go(k))),wait(l.dial?"等待日晷重合":"等待光門開啟",g=>g.latched),go("goal")];
      }
      default: throw new RangeError("Unknown operation");
    }
  }
  class Pilot {
    constructor(game,parameters,{delay=0,stride=3}={}){
      this.params=parameters;this.steps=options(game.level.id,parameters);this.index=0;this.stride=stride;this.cooldown=delay;
      this.entered=false;this.stalled=false;this.note="觀察起點和機關位置";
    }
    decide(attempt){
      const game=attempt.game;
      if(game.status!=="playing"||this.stalled)return;
      if(this.cooldown>0){this.cooldown--;return;}
      this.cooldown=this.stride-1;
      const step=this.steps[this.index];
      if(!step){this.stalled=true;return;}
      if(!this.entered){
        this.entered=true;this.fired=false;this.started=game.time;this.round=game.round;
        this.note=step.note||"前往"+game.level.marks.find(m=>m.id===step.target).name;
        if(step.type==="go"||step.type==="tap")attempt.act("mark",step.target);
        else if(step.type==="rewind")attempt.act("rewind");
      }
      const elapsed=game.time-this.started;
      const y=game.yard;
      if(y.running){
        const params=this.params,t=game.time;
        if(this.lastFight!==y){this.lastFight=y;this.lastTag=-10;}
        const candidates=y.enemies.filter(b=>y.allows(game,b)&&y.pick(game,b)===b);
        const score=b=>params.priority===1?b.hp:params.priority===2?-b.role:
          params.priority===3?b.wait+b.tele:Math.hypot(b.x-game.player.x,b.z-game.player.z);
        const bot=candidates.sort((a,b)=>score(a)-score(b))[0];
        if(y.energy>=6&&!game.player.giant)attempt.act("ability","super");
        const danger=y.orbs.some(o=>!o.reflected&&!o.echo&&Math.hypot(o.x-game.player.x,o.z-game.player.z)<(params.shield||34)/10);
        if(danger&&!(y.until.reflect>t)){
          if(!(y.ready.reflect>t))attempt.act("ability","reflect");
          else if(!(y.ready.jump>t))attempt.act("ability","jump");
          else if(y.energy>=3&&!game.player.giant)attempt.act("ability","roar");
          else if(y.depot&&!game.player.air&&!(y.ready.roll>t))attempt.act("ability","roll",1571);
        }
        const gap=game.burst===2&&y.remaining>1&&params.rest?30:params.cadence;
        if(bot&&!game.charging&&t-this.lastTag+1e-7>=(gap||15)/30){
          attempt.act("pulse",...[bot.x,bot.y,bot.z].map(n=>Math.round(n*1000)));
          this.lastTag=t;
        }
        this.note=y.boss?"反彈泡泡王的連擊，躲開落點":game.hot?"過熱，利用冷卻空檔防守":!candidates.length?"等護盾消退，再發球":y.title+" · 瞄準"+(bot?.name||"守衛");
      }
      let done;
      if(step.type==="go"){
        const target=game.level.points[step.target];
        done=!game.route&&(!game.level.car||!y.running)&&Math.hypot(game.player.x-target.x,game.player.z-target.z)<.95;
      }else if(step.type==="defend"){
        done=y.done;
      }else if(step.type==="wait")done=step.ready(game,elapsed);
      else if(step.type==="rewind")done=game.round>this.round;
      else done=true;
      if(done){this.index++;this.entered=false;}
      else if(elapsed>(game.level.car?50:23)||(game.round!==this.round&&step.type!=="rewind"))this.stalled=true;
    }
  }
  globalThis.EchoPilot={Pilot};
})();
