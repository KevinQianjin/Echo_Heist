/* Campaign briefings and floor plans. The same coordinates drive the models, triggers and routing. */
(() => {
  "use strict";
  const {Mission,spots,readTape,clamp,H}=EchoSim;
  const point=(x,z)=>({x,z});
  const warehouse={
    receiver:{station:"crane",id:"gold",center:[-5.26,2.16,-1.62],record:true,
      prompt:"瞄準守衛，準星變紅就發球。",success:"吊車已接通。留在 A 按 R 倒帶。"},
    welcome:"前往 A 吊車台，擊退守衛後按 R 倒帶。",
    id:1,title:"彩虹邨",english:"Choi Hung Estate",district:"晨光球場",brief:"在彩虹邨球場與過去的自己合作，奪取時間核心。",short:"擊退守衛，讓分身操作吊車。",points:spots,
    tasks:[["crane","A","擊退守衛啟動吊車"],["lock","B","接通金庫門鎖"],["core","gem","取得時間核心"]],
    controls:{crane:"吊車",lock:"門鎖"},prompts:{crane:"操作吊車",lock:"接通門鎖",core:"取得核心",vent:"進入維修風管"},
    marks:[
      {id:"crane",symbol:"A",name:"吊車台",at:[-6.62,1.97,1.42]},
      {id:"lift",symbol:"lift",name:"貨櫃",label:"搭乘貨櫃",at:[-.05,.46,1.85]},
      {id:"lock",symbol:"B",name:"門鎖台",at:[3.16,H+1.99,-1.95]},
      {id:"core",symbol:"gem",name:"核心",label:"取得時間核心",at:[7.34,H+2.88,-3.96]},
      {id:"vent",symbol:"vent",name:"風管",label:"穿過維修風管",at:[1.42,2.30,.67]}
    ],
    guide:["走到 A 吊車台。背後或第一人稱視角下，移動滑鼠讓中央準星變紅，再按左鍵或 F。手機可直接輕點守衛。命中後留在 A 按 R 倒帶。分身會重演你的動作，並維持錄影結束時的姿勢。","下一輪先登上貨櫃，升至三樓後在 B 接通門鎖，再次倒帶。","讓兩個分身各守一個機關，避開巡邏機的扇形視野，進入金庫取得核心。"],
    won:"時間核心已到手",outcome:"核心到手了。下一站是銅鑼灣電車路的潮汐泵站。"
  };
  const pump={
    receiver:{station:"beta",id:"blue",center:[3.03,2.30,1.03],record:true,
      prompt:"守住 B，擊退兩台守衛後倒帶。",success:"東閘已接通。留在 B 按 R 倒帶。"},
    id:2,title:"銅鑼灣",english:"Causeway Bay",district:"電車街口",brief:"越過電車路旁的冷卻水道，取回爐心的啟動鑰匙。",short:"接通西閘，在 B 擊退兩台守衛。",
    spawn:point(-8.42,4.35),points:{alpha:point(-7.43,-1.56),beta:point(.20,2.02),goal:point(7.82,-1.93)},
    platforms:[[-10.42,-3.99,-5.72,5.75],[-1.83,2.53,-5.72,5.75],[5.02,10.42,-5.72,5.75]],
    bridges:[[-4.09,-1.73,1.58,3.67],[2.43,5.12,-3.28,-1.13]],
    gates:[{id:"alpha",x:-2.91,z:2.63,half:1.05},{id:"beta",x:3.79,z:-2.20,half:1.08}],
    blocks:[[-9.86,-7.46,-5.38,-3.00],[-.98,1.11,-5.30,-3.13],[6.11,8.00,3.09,4.98],[-7.92,-6.96,-2.49,-2.07],[-.31,.69,1.14,1.52],[-9.72,-7.83,.79,2.33],[7.67,9.53,-4.96,-3.44],[7.20,8.45,-3.12,-2.49]],
    tasks:[["alpha","A","接通西閘"],["beta","B","擊退守衛接通東閘"],["goal","gem","取得潮汐密鑰"]],
    controls:{alpha:"西閘",beta:"東閘"},prompts:{alpha:"操作西閘",beta:"操作東閘",goal:"取得潮汐密鑰"},
    marks:[{id:"alpha",symbol:"A",name:"西閘",at:[-7.43,1.92,-2.18]},{id:"beta",symbol:"B",name:"東閘",at:[.20,1.92,1.40]},{id:"goal",symbol:"gem",name:"密鑰",at:[7.82,2.54,-2.45]}],
    welcome:"點選 A 西閘或走到手輪前按 E，讓第一個分身留守西岸。",
    guide:["西岸的 A 手輪控制第一道水閘。接通後倒帶，留下值守的分身。","點 B，穿過西閘前往中央泵房，擊退兩台守衛，在 B 再次倒帶。","兩座手輪同時供壓兩秒，東岸的鑰匙艙才會解鎖。點密鑰即可沿棧橋前往。"],
    won:"潮汐密鑰已取得",outcome:"水壓穩定，鑰匙艙已開啟。帶著密鑰前往旺角夜市。"
  };
  const reactor={
    receiver:{station:"entry",id:"blue",center:[-2.87,2.29,-3.55],yawOffset:.42,
      prompt:"雙踏板供電後，在入口擊退守衛開閘。",success:"爐心入口開啟。等光束變綠再穿過。"},
    id:3,ramp:[-1.66,7.94,1.66],title:"旺角",english:"Mong Kok",district:"霓虹夜市",brief:"同步兩座踏板，穿過夜市的脈衝雷射，關閉爐心。",short:"雙踏板充能，在入口擊退守衛開閘。",spawn:point(-8.28,1.60),
    points:{alpha:point(-7.65,-3.18),beta:point(-3.66,3.52),entry:point(-2.10,0),shelter:point(2.66,0),goal:point(8.14,1.06)},
    platforms:[[-10.40,-1.66,-5.52,5.58],[6.28,10.42,-3.37,3.39]],
    bridges:[[-1.76,6.38,-.94,.94],[2.03,3.57,-1.64,1.64]],
    gates:[{id:"sync",x:-1.43,z:0,half:.94}],beams:[{x:.82,offset:0},{x:4.52,offset:3.10}],
    blocks:[[-10.04,-8.33,-5.24,-3.70],[-4.93,-2.89,-4.98,-3.63],[8.55,9.84,-2.89,-1.57],[7.14,9.45,-1.91,.54]],
    tasks:[["alpha","A","壓住北踏板"],["beta","B","壓住南踏板"],["goal","gem","擊退守衛並穿越光束"]],
    controls:{alpha:"北踏板",beta:"南踏板"},prompts:{alpha:"壓住北踏板",beta:"壓住南踏板",goal:"關閉相位爐心"},
    marks:[{id:"alpha",symbol:"A",name:"北踏板",at:[-7.65,.91,-3.18]},{id:"beta",symbol:"B",name:"南踏板",at:[-3.66,.91,3.52]},{id:"entry",symbol:"lift",name:"入口",at:[-2.10,1.00,.58]},{id:"shelter",symbol:"shield",name:"避險區",at:[2.65,1.96,-.67]},{id:"goal",symbol:"gem",name:"爐心",at:[8.15,5.30,-.53]}],
    welcome:"讓兩個分身分別站住 A、B 踏板。踏上就會啟動，每站穩一座就倒帶。",
    guide:["走上 A 或 B 踏板就會供電。分兩輪錄下站穩的分身，讓兩座踏板同時受壓。","先到入口，兩個踏板充能後擊退守衛開閘。第一道光束熄滅時，前往中央避險區。兩道雷射交錯亮起，各自有獨立倒數。","在避險區等第二道轉綠，再點爐心或用方向鍵衝過去。紅光會觸發警報，重試本輪可保留兩個分身。"],
    won:"相位爐心已關閉",outcome:"爐心停轉，金鐘月台的中繼站卻亮起了呼號。"
  };
  const levels=[warehouse,pump,reactor];
  const onRect=(x,z,r)=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const [foot,run,rise]=reactor.ramp;
  const rampHeight=x=>clamp((x-foot)/run,0,1)*rise;
  function pulse(time,offset){
    const phase=(time+offset)%6.20,live=phase<3.54;
    return {live,remaining:live?3.54-phase:6.20-phase,warning:!live&&phase>5.56};
  }
  class FacilityMission extends Mission {
    newRun(){
      super.newRun();
      Object.assign(this.player,this.level.spawn,{angle:-2.45});
      Object.assign(this.frames[0],this.level.spawn,{angle:-2.45});
      this.flags={alpha:false,beta:false};this.gateOpen=this.level.gates.map(()=>0);
      this.charge=0;this.pressurized=false;this.laserHit=0;
    }
    get reactor(){return this.level.id===3;}
    height(x){return this.reactor?rampHeight(x):0;}
    surface(x){return this.reactor&&x>-1.66?(x>=6.28?"upper":"ramp"):"ground";}
    routeValid(x,z){
      if(!this.yard.permits(x,z))return false;
      const l=this.level;
      return (l.platforms.some(r=>onRect(x,z,r))||l.bridges.some(r=>onRect(x,z,r)))&&!l.blocks.some(r=>onRect(x,z,r));
    }
    valid(x,z,fromY){
      return this.routeValid(x,z)&&Math.abs(this.height(x)-fromY)<.30&&!this.level.gates.some((g,i)=>
        this.gateOpen[i]<.77 && Math.abs(x-g.x)<.34 && Math.abs(z-g.z)<=g.half+.16);
    }
    active(name){
      if(!this.reactor)return this.signal(name);
      const p=this.level.points[name];
      return distance(this.player,p)<.79||this.tapes.some(t=>distance(readTape(t,this.time),p)<.79);
    }
    near(){
      const p=this.player,pts=this.level.points;
      if(this.reactor&&distance(p,pts.entry)<.83)return "entry";
      for(const id of ["alpha","beta","goal"]){
        const radius=id==="goal"?1.00:this.reactor ? .79 : .96;
        if(distance(p,pts[id])<radius)return id;
      }
      return null;
    }
    interact(wanted){
      if(this.status!=="playing")return;
      if(wanted==="shelter"){this.say("這裡可以安全等候。第二道轉綠後前往爐心。");return;}
      const key=this.near();
      if(!key || (wanted&&wanted!==key)){this.say("靠近地圖標記再互動。");return;}
      const a=this.player;a.walking=false;this.route=null;
      if(key===this.level.receiver.station&&this.promptShot())return;
      if(key==="entry"){this.say(this.flags.blue?"趁綠燈穿過光束。":"留在入口等雙踏板供電，再擊退守衛。");return;}
      if(key==="goal"){
        const ready=this.reactor?this.active("alpha")&&this.active("beta")&&this.charge>=.98:this.pressurized;
        if(!ready){this.say(this.reactor?"爐心仍有保護，兩個踏板都需要分身留守。":"鑰匙艙正在等兩道水閘同時供壓。");return;}
        this.finish();return;
      }
      const name=this.level.controls[key];
      if(!this.reactor&&a.use===key){a.use=null;this.say("已放開"+name+"手輪。");return;}
      a.use=key;a.angle=Math.PI;this.flags[key]=true;
      this.say(this.reactor?name+"已壓住。現在倒帶，分身會站在原地。":name+"已接通。現在倒帶，分身會繼續操作手輪。");
    }
    goal(){return ["alpha","beta"].find(k=>!this.flags[k]&&!this.tapes.some(t=>t.flags[k]))||(this.reactor&&!this.flags.blue?"entry":"goal");}
    rewindHint(){
      if(["goal","entry"].includes(this.goal()))return this.reactor?"兩個分身出發了。到入口等踏板充能，擊退守衛開閘。":"兩個分身已出發。沿棧橋前往東岸拿密鑰。";
      return this.reactor?"再錄下另一座踏板，讓兩個分身同時供電。":"到中央泵房的 B 手輪，擊退兩台守衛再倒帶。";
    }
    navigate(x,z,action=null){
      if(this.status!=="playing")return;
      this.planRoute(x,z,action,this.reactor?"只能沿懸空棧道前進。":"冷卻水無法涉入，請從棧橋通過。");
    }
    routeBlocked(route){
      const i=this.level.gates.findIndex((g,i)=>this.gateOpen[i]<.77&&Math.abs(this.player.x-g.x)<.70&&Math.abs(this.player.z-g.z)<g.half+.32);
      if(i<0){super.routeBlocked(route);return;}
      route.stuck=0;
      if(route.waiting!==i){
        route.waiting=i;
        this.say(this.reactor?"點入口，等兩個分身站穩踏板後擊退守衛開閘。":"正在等待"+this.level.controls[this.level.gates[i].id]+"開啟。");
      }
    }
    stepMechanisms(dt){
      const a=this.active("alpha"),b=this.active("beta");
      if(this.reactor){
        const pad=["alpha","beta"].find(k=>distance(this.player,this.level.points[k])<.79);
        this.player.use=pad||null;if(pad)this.flags[pad]=true;
      }
      if(!this.pressurized)this.charge=clamp(this.charge+dt*(a&&b?(this.reactor?1:.5):-1.25),0,1);
      if(!this.reactor && this.charge>=1)this.pressurized=true;
      this.level.gates.forEach((g,i)=>{
        const powered=g.id==="sync"?this.charge>=.98&&this.flags.blue:g.id==="alpha"?a:b;
        const occupied=Math.abs(this.player.x-g.x)<.43&&Math.abs(this.player.z-g.z)<g.half+.12;
        if(powered||!occupied)this.gateOpen[i]=clamp(this.gateOpen[i]+(powered?1:-1)*dt*1.55,0,1);
      });
    }
    updatePatrol(){
      if(!this.reactor)return;
      const n=this.level.beams.findIndex(b=>pulse(this.time,b.offset).live&&Math.abs(this.player.x-b.x)<.24&&Math.abs(this.player.z)<=1.08);
      if(n>=0){this.laserHit=n+1;this.catches++;this.route=null;this.status="caught";}
    }
  }
  function createMission(id){
    const level=levels.find(l=>l.id===id)||levels[0];
    const Type=level.missionClass || (level.id===1?Mission:FacilityMission);
    return new Type(level);
  }
  globalThis.EchoCampaign={levels,createMission,rampHeight,pulse,FacilityMission};
})();
