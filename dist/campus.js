/* Campus chapter. Each tape needs its own final pad. Optional scanner strikes
   are part of the player's actual route and therefore part of verified replay. */
(()=>{
  "use strict";
  const {ExpertMission,levels}=EchoCampaign,{clamp,STEP}=EchoSim;
  const suggestedArrival=20;
  // Room for the moving character, the inset rail and the width of its posts.
  const railMargin=.46,bankMargin=.42;
  const pt=(x,z)=>({x,z});
  const sites=[
    {id:8,title:"香港大學",english:"HKU",district:"本部大樓",token:"鐘芯",
      short:"讓兩個分身奏響鐘樓，在中庭守住第三拍。",brief:"紅磚拱廊下，三道鐘聲才可打開東門。",
      names:["北鐘","南鐘","中庭"],hue:0xffbe62,gate:-2.9,delay:1.5,
      paths:[[-6.4,-1.9,-3.9,-2.1],[-6.4,-1.9,2.1,3.9]],
      guide:"分別錄下 A 北鐘和 B 南鐘。第三輪沿任一側拱廊到 C，讓三座鐘共鳴。清場後穿過東門領取鐘芯。"},
    {id:9,title:"香港中文大學",english:"CUHK",district:"天人合一亭",token:"水鏡",
      short:"沿池畔帶回倒影，清場後穿過限時水橋。",brief:"先取水印，再用分身把水面和山影連成一線。",
      names:["山影","湖光","鏡池"],hue:0x67ebcb,gate:2.7,delay:1,scan:["水印"],window:7,
      paths:[[-6.4,-1.9,-.92,.92]],
      guide:"先觸碰 P 水印，再站上 A 錄影。另一個分身站 B。到 C 清場，回到 C 即可啟動 7 秒水橋。錯過可回 C 再啟動。"},
    {id:10,title:"香港科技大學",english:"HKUST",district:"紅鳥日晷",token:"日核",
      short:"校準日晷，在光束重合的瞬間啟動海灣光門。",brief:"留下兩個分身校準日晷，戰鬥後對準指針。",
      names:["晨光","暮光","日晷"],hue:0xff7657,gate:0,delay:1.25,dial:true,
      paths:[[-6.4,-1.9,-2.8,-1],[-6.4,-1.9,1,2.8]],
      guide:"讓兩個分身分別留在 A、B。到 C 清場後回 C，等日晷轉到青色區按 E。點 C 可自動等候並對準。每 5 秒可再試一次。"},
    {id:11,title:"香港理工大學",english:"POLYU",district:"賽馬會創新樓",token:"藍圖",
      short:"錄下兩條設計路線，清場後把兩層藍圖拼合。",brief:"沿流線外牆收集圖層，把模型送到成品台。",
      names:["原型","外殼","工坊"],hue:0xc39aff,gate:-2.7,delay:1.3,scan:["描線","掃描"],pieces:["底稿","合版"],
      paths:[[-6.4,-1.9,-3.3,-1.65],[-6.4,-1.9,1.65,3.3]],
      guide:"第一段從 P 描線到 A，第二段從 Q 掃描到 B。到 C 清場，金盾亮起時改打無盾守衛。依次走到 D、E 拼合兩層藍圖，再去東側出口。"},
    {id:12,title:"香港城市大學",english:"CITYUHK",district:"創意媒體中心",token:"光譜",
      short:"同步聲畫，挑戰泡泡王，限時完成最後剪接。",brief:"在多面體影棚裡完成五校聯映。",
      names:["聲軌","畫軌","影棚"],hue:0x72d7ff,gate:2.6,delay:1.8,scan:["收音","取景"],pieces:["分鏡","合成"],window:8,final:true,
      paths:[[-6.4,-1.9,-4.4,-2.7],[-6.4,-1.9,2.7,4.4],[-6.4,-1.9,-.72,.72]],
      guide:"錄 P 到 A 的聲軌，再錄 Q 到 B 的畫軌。到 C 擊退護衛與泡泡王，踩 D 開始倒數，在 8 秒內經 E 合成並抵達出口。錯過可回 D 再試。"}
  ];
  class Campus extends ExpertMission{
    newRun(){
      super.newRun();this.part=0;this.latched=false;this.autoDial=false;
      this.standingOn=null;this.standingSince=0;
      this.player.angle=this.frames[0].angle=Math.PI/2;
    }
    get pair(){return this.hasOtherRole("a")&&this.hasOtherRole("b");}
    describeRecording(){
      const info=super.describeRecording();
      // Foot position triggers campus pads, including steps taken on the pad.
      if(!info.role&&this.readyPad)info.role=this.near();
      if(info.role){
        let n=this.frames.length-1;
        while(n>0&&this.contactAt(this.frames[n-1])===info.role)n--;
        info.at=n*STEP;
      }
      if(info.role)info.slow=info.at>suggestedArrival;
      return info;
    }
    get lastArrival(){
      return this.tapes.reduce((last,t)=>!last||t.info.at>last.info.at?t:last,null);
    }
    get slowTape(){
      const last=this.lastArrival;
      return last?.info.slow?last:null;
    }
    get waitSteps(){
      if(this.status!=="playing"||!this.pair||this.route||this.player.walking||
        this.near()!=="hub"||this.charge||this.yard.active)return 0;
      // Keep the last second of the approach and all of the charge at normal speed.
      return Math.max(0,Math.round((this.lastArrival.info.at-this.time-1)/STEP));
    }
    // Use the same inner edge for walking, map targets and replay pathfinding.
    // The HKU balustrades extend across both banks between the two bridges.
    routeValid(x,z){
      if(!super.routeValid(x,z))return false;
      const l=this.level;
      if(!l.insetRails||this.legacyRails)return true;
      const gap=x<0?0:1,pad=l.id===8&&gap===0?bankMargin:0;
      if(x<=l.platforms[gap][1]-pad||x>=l.platforms[gap+1][0]+pad)return true;
      return l.bridges.some(([a,b,c,d])=>x>=a-pad&&x<=b+pad&&z>=c+railMargin&&z<=d-railMargin);
    }
    // Ease nearly straight approaches into the opening. Pure strafing keeps
    // its direction and stops at the rail instead of turning the player.
    bridgeInput(v){
      if(!this.level.insetRails||this.yard.running||!v.x||Math.abs(v.z)>.32*Math.abs(v.x))return v;
      const {x,z}=this.player;
      for(const [a,b,c,d] of this.level.bridges){
        const side=v.x>0?x-a:b-x,offset=z-(c+d)/2;
        if(side<-.72||side>b-a-.3||Math.abs(offset)>(d-c)/2+.55)continue;
        if(Math.abs(offset)<(d-c)/2-railMargin-.04||offset*v.z<0&&Math.abs(v.z)>.12)continue;
        const speed=Math.hypot(v.x,v.z),turn=Math.sign(offset)*.55*speed;
        return {x:Math.sign(v.x)*Math.sqrt(speed*speed-turn*turn),z:-turn};
      }
      return v;
    }
    get aligned(){return this.time%5>=3.5;}
    get stationReady(){
      return this.pair&&this.charge>=1&&!this.yard.done&&this.near()==="hub"&&!this.route;
    }
    get returnStation(){return null;}
    showMarker(id){
      return !this.yard.running&&id===this.goal();
    }
    // The player's last step may have just entered a pad, before next tick's
    // mechanism pass. E, R, timeout and point-and-click use the same contact.
    get readyPad(){
      const track=this.track;
      return !!track&&track.at(-1)===this.near()&&track.slice(0,-1).every(k=>this.flags[k]);
    }
    reviewRecording(info,timeout){
      if(timeout&&this.readyPad){
        this.player.use=this.near();info=this.describeRecording();
      }
      super.reviewRecording(info,timeout);
    }
    get nextStation(){return this.goal();}
    gatePowered(){return this.latched;}
    get track(){
      const id=!this.hasOtherRole("a")?"a":!this.hasOtherRole("b")?"b":null;
      return id?this.level.tracks[id]:null;
    }
    goal(){
      if(!this.pair)return this.track.find(k=>!this.flags[k])||this.track.at(-1);
      if(!this.yard.done)return "hub";
      return this.latched?"goal":this.level.after[this.part]||"hub";
    }
    isTaskDone(id){
      if(id==="goal")return this.status==="won";
      if(id==="hub")return this.yard.done;
      if(id==="a"||id==="b")return this.hasOtherRole(id);
      if(id==="p"||id==="q")return this.hasOtherRole(id==="p"?"a":"b")||!!this.flags[id];
      return !!this.flags[id];
    }

    // Prevent an early R or timeout from consuming the only remaining slot.
    canChoose(id){return this.readyPad&&super.canChoose(id);}
    get rewindBlock(){
      if(this.readyPad||this.yard.running)return "";
      const label=this.level.labels[this.goal()];
      if(this.pair)return "已保留兩個分身。"+(this.near()===this.goal()?this.instructions().note:"前往 "+label+"。");
      const end=this.track.at(-1);
      return this.goal()===end?"尚未錄到機關。請站上 "+label+" 再倒帶。":
        "尚未完成路線。先到 "+label+"，再站上 "+this.level.labels[end]+"。";
    }
    rewind(){
      if(this.status!=="playing")return;
      if(this.yard.running)return super.rewind();
      const reason=this.rewindBlock;
      if(reason){this.say(reason);return;}
      this.player.use=this.near();super.rewind();
    }
    rewindHint(){
      const slow=this.slowTape;
      if(slow)return this.level.labels[slow.info.role]+" 第 "+Math.ceil(slow.info.at)+" 秒就位，可在暫停選單單獨重錄。";
      return this.pair?"兩段錄影就緒。前往 C，等分身到位。":"按提示錄下第二段路線。";
    }
    navigate(x,z,id=null){
      if(id==="goal"&&!this.latched){this.say(this.instructions().note);return;}
      if(id==="hub"&&!this.pair){this.say(this.instructions().note);return;}
      if(id==="hub"&&this.level.dial&&this.yard.done)this.autoDial=true;
      super.navigate(x,z,id);
    }
    target(id){
      if(id==="hub"&&this.level.dial&&this.yard.done)this.autoDial=true;
      super.target(id);
    }
    operate(id){
      if(id==="goal"&&this.latched&&this.pair&&this.yard.done){this.finish();return;}
      if(id==="hub"&&this.level.dial&&this.yard.done&&this.aligned)this.unlock();
      this.say(this.instructions().note);
    }
    unlock(){
      this.latched=true;this.phase=3;
      if(this.level.window&&!this.timer)this.timer=this.level.window;
      this.say("光門已開，前往"+this.level.token+"。");
    }
    puzzle(dt){
      const l=this.level,here=this.near();
      if(here!==this.standingOn){
        this.standingOn=here;this.standingSince=this.time-dt;
      }
      if(here==="p"||here==="q")this.flags[here]=true;
      if(!this.pair)return;
      if(!this.yard.done){
        if(here==="hub"&&this.active("a")&&this.active("b"))this.charge=clamp(this.charge+dt/l.delay,0,1);
        else if(!this.yard.running)this.charge=0;
        return;
      }
      this.phase=this.latched?3:2;
      if(here==="goal"&&this.latched){this.finish();return;}
      if(this.timer>0){
        this.timer=Math.max(0,this.timer-dt);
        if(!this.timer){
          this.latched=false;this.part=0;this.flags.d=this.flags.e=false;this.route=null;
          // A player still beyond the shutter must be able to re-arm it.
          if(this.player.x>=l.gates[0].x-.34){
            Object.assign(this.player,{x:4.93,z:l.gate,walking:false});
          }
          this.say("窗口已關閉。回到"+(l.final?" D":" C")+" 重啟，無需重打守衛。");
        }
      }
      if(this.latched)return;
      if(l.dial){if(this.autoDial&&this.aligned&&here==="hub")this.unlock();return;}
      if(here!==l.after[this.part])return;
      if(l.final&&this.part===0)this.timer=l.window;
      this.flags[here]=true;this.part++;
      if(this.part===l.after.length)this.unlock();
      else this.say("第一層已就緒，現在前往 E。");
    }
    onBalloonHit(){
      if(this.level.id===8)this.unlock();
      else this.say(this.instructions().note);
    }
    instructions(mobile=false,perspective=false){
      const l=this.level,id=this.goal(),label=l.labels[id],record=mobile?"點倒帶":"按 R 倒帶";
      const select=mobile||!perspective?"點選 ":"按住 Alt 點選 ";
      const run=this.tapes.length+1;
      if(!this.pair){
        if(this.readyPad){
          const at=this.standingOn===id?this.standingSince:this.time;
          if(at>suggestedArrival+1e-7)return {title:label+" 就位偏晚",note:record+"保留，或暫停重試本輪",tone:"warn"};
          return {title:label+" 已就緒",note:"留在原地，"+record,tone:"safe"};
        }
        if(this.player.x>4.9)return {title:"光門尚未開啟",note:"門旁沒有開關，先回 "+label,tone:"warn"};
        return {title:"錄影 "+run+" / 2 · "+label,note:select+label+(this.track.at(-1)===id?"，站穩後"+record:"，再到 "+l.labels[this.track.at(-1)])};
      }
      if(!this.yard.done){
        const roster=EchoYard.rosters[l.id+1];
        const title=l.labels.hub+" · "+roster.waves+" 波 "+roster.count+" 台";
        const at=this.lastArrival.info.at,remaining=Math.max(0,Math.ceil(at-this.time));
        const note=this.near()!=="hub"?select+"C，與分身同步":this.charge?"保持站位，準備迎戰":
          remaining?"留在 C · 約 "+remaining+" 秒後同步":"留在 C 等待 A、B 分身";
        return {title,note,progress:this.charge};
      }
      if(l.dial&&!this.latched)return {title:"日晷 · "+(this.aligned?"光束重合":(3.5-this.time%5).toFixed(1)+" 秒後重合"),note:this.autoDial?"留在 C，重合時自動開門":mobile?"點 C，重合時自動開門":this.aligned?"在 C 按 E 或"+select+"C 對準":select+"C 自動對準，或等青光時按 E",progress:this.time%5/5,tone:this.aligned?"safe":""};
      const timed=this.timer>0;
      return {title:(timed?"倒數 "+this.timer.toFixed(1)+" 秒":"守衛已清除"),note:"前往 "+label+(id==="goal"?"，自動收取":id==="hub"?" 啟動水橋":id==="d"?"，再到 E":" 完成合成"),tone:timed&&this.timer<3?"warn":"safe",progress:timed?this.timer/l.window:null};
    }
    readout(){
      const l=this.level,track=this.track;
      let value,detail,fill;
      if(track){
        value=this.tapes.length+" / 2";fill=this.tapes.length/2;
        const path=role=>l.tracks[role].map(k=>k.toUpperCase()).join(" → ")+(this.hasOtherRole(role)?" ✓":"");
        detail="分身路線　"+path("a")+"　／　"+path("b");
      }else if(!this.yard.done){
        value=this.yard.running?"守衛戰":"同步";fill=this.charge;
        detail="A "+(this.active("a")?"已就位":"移動中")+"　B "+(this.active("b")?"已就位":"移動中");
      }else{
        value=this.latched?"已開門":l.dial?"校準中":l.pieces?this.part+" / 2":"待啟動";
        fill=this.timer>0?this.timer/l.window:this.latched?1:l.dial?this.time%5/5:this.part/2;
        detail=l.window?"限時 "+l.window+" 秒，錯過可回 "+(l.final?"D":"C")+" 再試":
          l.dial?"每 5 秒重合一次，青色區持續 1.5 秒":l.pieces?"底稿 D → 合版 E → 藍圖":"三鐘共鳴，東門已解鎖";
      }
      return {label:l.district,value,fill,detail};
    }
  }
  for(const site of sites){
    const {id,names,gate,scan=[],pieces=[]}=site;
    const points={a:pt(-6.85,-3.65),b:pt(-6.85,3.65),hub:pt(-1.12,0),goal:pt(9.25,gate)};
    const labels={a:"A "+names[0],b:"B "+names[1],hub:"C "+names[2],goal:site.token};
    if(scan[0]){points.p=pt(-9.34,-2.18);labels.p="P "+scan[0];}
    if(scan[1]){points.q=pt(-9.34,2.18);labels.q="Q "+scan[1];}
    if(pieces.length){
      points.d=pt(1.12,site.final?-3.15:3.15);points.e=pt(3.75,-points.d.z);
      labels.d="D "+pieces[0];labels.e="E "+pieces[1];
    }
    const tracks={a:scan[0]?["p","a"]:["a"],b:scan[1]?["q","b"]:["b"]};
    const marks=Object.entries(points).map(([key,p])=>({id:key,symbol:key==="goal"?"gem":labels[key][0],
      name:key==="goal"?site.token:labels[key].slice(2),at:[p.x,1.25,p.z]}));
    levels.push({...site,missionClass:Campus,expert:true,campus:true,insetRails:id===8||id===9,points,labels,tracks,marks,spawn:pt(-8.51,0),
      platforms:[[-10.55,-6.05,-5.35,5.35],[-2.23,5.31,-4.62,4.62],[7.36,10.55,-4.7,4.7]],
      bridges:[...site.paths,[5,7.7,gate-.92,gate+.92]],blocks:[],
      gates:[{id:"portal",x:6.36,z:gate,half:.94,wait:"光門旁沒有開關，請先完成 C 區任務。"}],
      actions:Object.keys(points).filter(k=>!["a","b"].includes(k)),pads:["a","b"],controls:{a:labels.a,b:labels.b},prompts:labels,
      receiver:{station:"hub",id:"signal",center:[2.47,1.73,0],prompt:"守住 "+names[2]+"，反彈來球。",success:"校園守衛已撤離。"},
      after:pieces.length?["d","e"]:["hub"],
      tasks:[["a","A","錄下 "+labels.a],["b","B","錄下 "+labels.b],["hub","C","守住"+names[2]],["goal","gem","取得"+site.token]],
      welcome:site.short,guide:[site.guide,"按 N 前往下一站。背後及第一人稱視角要按住 Alt 點選標記。分身留守 A、B，在 C 按住 T 可四倍快轉，計時照常。暫停後可單獨重錄。"],
      won:site.token+"已取得",outcome:site.final?"聲音與影像合而為一，五校聯映正式開始。":site.district+"的訊號已恢復。"});
  }
})();
