/* Campaign input decisions. Only accepted actions enter the ranked replay. */
(()=>{
  "use strict";
  const activation=new Set(["Space","Enter","NumpadEnter"]);
  // Map views from a previous operation must not hide a campus on first arrival.
  const cameraKey=level=>level.campus?"echo-heist-campus-view-"+level.id:"echo-heist-view-v2";
  function savedCamera(level,storage){
    if(!level.car)try{
      const saved=storage?.getItem(cameraKey(level))??(!level.campus&&storage?.getItem("echo-heist-camera-v1"));
      if(["overhead","isometric","follow","first"].includes(saved))return saved;
    }catch{}
    return "follow";
  }
  class ResultGuard {
    constructor(){
      this.held=new Set();
      this.blocked=new Set();
    }
    open(now){
      this.until=now+450;
      this.blocked=new Set(this.held);
      this.press=null;
    }
    key(code,down,repeat,active,now,reading=false){
      if(!activation.has(code))return false;
      if(down)this.held.add(code);
      else this.held.delete(code);
      if(active&&down&&(reading||now<this.until||repeat))this.blocked.add(code);
      const prevent=active&&this.blocked.has(code);
      if(!down)this.blocked.delete(code);
      return prevent;
    }
    clear(){this.held.clear();this.blocked.clear();this.press=null;}
  }
  function isFire(e){
    if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
       e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return false;
    return e.code==="KeyF"||(!e.code||e.code==="Unidentified")&&/^[fF]$/.test(e.key);
  }
  // Each run owns its counters. No event history or identifiers are persisted.
  class Shots {
    constructor(){
      this.presses=0;this.denied=new Map();this.until=0;this.message="";
    }
    note(g,message,denied=false){
      this.message=message;this.until=g.time+.72;
      if(denied)this.denied.set(message,(this.denied.get(message)||0)+1);
    }
    fire(run,view,cursor,heldTarget=null){
      const g=run.game,y=g.yard;
      this.presses++;
      const reject=reason=>this.note(g,reason,true);
      if(!g.shotTarget)return reject("尚未進戰");
      if(view.follow.orbit)return reject("放開右鍵再發球");
      if(g.charging)return reject("冷卻中");
      let shot;
      if(heldTarget){
        if(!view.canSeeGuard(heldTarget))return reject("目標已離開");
        shot=view.guardShot(heldTarget,cursor);
      }else if(cursor)shot=view.shotAt(cursor);
      else{
        const target=view.assistTarget();
        if(!target)return reject("沒有可攻擊目標");
        shot=view.guardShot(target,null);
      }
      if(!shot)return reject("沒有可攻擊目標");
      if(shot.available===false)return reject("金盾防護中");
      run.act("pulse",...shot.coords);
      this.note(g,shot.aligned?"已發球":"未瞄準守衛");
    }
    summary(g){
      const direct=g.shots.filter(s=>s.id==="yard");
      const hits=direct.filter(s=>s.applied).length;
      const result=direct.length?"有效命中 "+hits+" / "+direct.length+" 球":"本輪未發球";
      const reasons=Array.from(this.denied,([reason,count])=>reason+" ×"+count);
      return [result,...(this.presses?["發球操作 "+this.presses+" 次"]:[]),...reasons].join("　");
    }
  }
  globalThis.EchoInput={ResultGuard,isFire,Shots,cameraKey,savedCamera};
})();
