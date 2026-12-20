/* Training is local. No campaign mission, leaderboard proof or demo policy is created. */
(()=>{
  "use strict";
  const titles=["維港集合","移動與視角","瞄準與發球","閃避與反彈","時間倒帶","核心考核","訓練完成"];
  const awards=[
    ["graduate","新晉特工","完成天台訓練。"],
    ["accuracy","神準射手","三發擊破三個訓練氣球。"],
    ["partner","時間旅人","首次與分身合作開門。"]
  ];
  const captions={
    welcome:"喂，新嚟嘅特工，跟住我啦！",move:"向前行，去光圈！",
    aim:"望住中間個白點，變紅色就可以發球啦！",jump:"睇實個波，跳起避開佢！",
    block:"開護罩，彈返畀佢！",two:"得你一個，點撳兩個掣呀？",
    rewind:"企穩，倒帶試吓！",echo:"犀利喎，同過去嘅自己合作！",
    trial:"最後一關，攞到核心就過關！",done:"做得好，出發去彩虹邨啦！",
    ready:"就係而家！",hit:"搞掂，倒帶啦！"
  };
  const fieldCaptions={
    wait:"企定喺貨櫃上面，等之前嘅你幫手！",
    deck:"到喇！行去 B 嗰邊開鎖！",
    stay:"唔好行開，快啲倒帶啦！",
    late:"時間唔夠，早啲開吊車啦！",
    swap:"等等！呢個分身仲有用㗎！",
    final:"兩個分身都準備好喇，去攞核心啦！"
  };
  const fieldPaths={
    wait:"assets/music/academy-wait.mp3",
    deck:"assets/music/academy-deck.mp3",
    stay:"assets/music/academy-stay.mp3",
    late:"assets/music/academy-late.mp3",
    swap:"assets/music/academy-swap.mp3",
    final:"assets/music/academy-final.mp3"
  };
  const paths={
    welcome:"assets/music/academy-welcome.mp3",move:"assets/music/academy-move.mp3",
    aim:"assets/music/academy-aim.mp3",jump:"assets/music/academy-jump.mp3",
    block:"assets/music/academy-block.mp3",two:"assets/music/academy-two.mp3",
    rewind:"assets/music/academy-rewind.mp3",echo:"assets/music/academy-echo.mp3",
    trial:"assets/music/academy-trial.mp3",done:"assets/music/academy-done.mp3",
    ready:"assets/music/academy-ready.mp3",hit:"assets/music/academy-hit.mp3"
  };
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const start=()=>({x:0,y:0,z:4.75,angle:Math.PI,walking:false});
  const circle={x:0,y:0,z:.1},core={x:0,y:1,z:-5.45};
  const pads=[{x:-2.55,y:0,z:-1.8},{x:2.55,y:0,z:-1.8}];
  class Training {
    constructor(book,emit=()=>{},lesson=0){
      this.book=book;this.emit=emit;this.t=0;this.shots=0;this.hits=0;
      this.player=start();this.short=lesson>0;
      this.go(lesson);
    }
    unlock(key){
      if(this.book.read("academy/"+key))return;
      this.book.write("academy/"+key,true);
      this.emit("award",awards.find(a=>a[0]===key)[1]);
    }
    go(lesson){
      this.lesson=lesson;this.elapsed=0;this.notice="";this.readyAt=0;
      this.misses=0;this.burst=0;this.lastShot=-10;this.flash=0;this.orbit=0;
      this.echo=null;this.record=[];this.tape=null;this.rewindTime=0;
      this.jump=this.roll=this.block=0;this.incoming=null;this.nextBall=2.5;
      this.dodged=this.reflected=false;this.beat=0;this.opened=false;
      this.cleared=false;this.gate=0;this.yaw=0;this.pitch=.16;this.align=null;
      this.lockedAt=null;this.shot=null;this.celebrate=0;
      this.turned=this.sprinted=this.looked=this.reached=false;
      if(lesson!==6)this.player=start();
      if(lesson===2||lesson===3){this.player.z=2;this.pitch=.095;}
      if(lesson===4||lesson===5)this.record.push({...this.player,t:0});
      if(lesson===6&&!this.short)this.unlock("graduate");
      this.emit("stage",lesson);
      if(!this.short||lesson!==6)this.emit("voice",["welcome","move","aim","jump","two","trial","done"][lesson]);
    }
    get activePad(){return this.lesson===5?1:0;}
    get home(){return pads[this.activePad];}
    get away(){return pads[1-this.activePad];}
    get atPad(){return gap(this.player,this.home)<1.12;}
    get atOther(){return gap(this.player,this.away)<1.12;}
    get enemy(){
      if(this.lesson===2&&this.hits<3){
        return [{x:0,y:1.45,z:-4.3},{x:2.85+.64*Math.sin(1.35*this.t),y:2.05,z:-4.1},
          {x:-5.4,y:1.76,z:.15}][this.hits];
      }
      if(this.lesson===3||this.lesson===5&&!this.cleared)
        return {x:this.lesson===5?1.7+.42*Math.sin(this.t):0,y:1.65+.11*Math.sin(2*this.t),z:-3.9};
      return null;
    }
    get target(){
      if(this.lesson===1)return this.reached?{x:2.8,y:1.2,z:-3.4}:circle;
      if(this.enemy)return this.enemy;
      if(this.opened)return core;
      if(this.lesson===4||this.lesson===5)return this.echo?this.away:this.home;
      return null;
    }
    get hint(){
      if(this.notice&&this.until>this.t)return this.notice;
      switch(this.lesson){
        case 0:return "維多利亞港  ·  天台訓練基地";
        case 1:return !this.reached?"走進金色光圈":!this.turned?"轉動鏡頭，望向奶龍":!this.sprinted?"按住 Shift 移動，試試奔跑":"按住右鍵環顧，放開後回到背後";
        case 2:return this.hits===3?"三個氣球全部擊破！":this.misses>=2?"跟隨金色指示轉身，準星變紅後發球":"讓畫面中央準星對準氣球";
        case 3:return this.reflected?"反彈成功！":this.dodged?"泡泡靠近時，開啟反彈護罩":"泡泡靠近時跳躍或翻滾，避開一次";
        case 4:case 5:
          if(this.lesson===5&&!this.cleared)return "擊退守衛，再站上 B 踏板";
          if(this.rewindTime)return "時間倒流中";
          if(this.opened)return this.lesson===4?"光門已開！正式關卡最多可留下兩個分身":"穿過光門，取走時間核心";
          if(this.echo)return this.atOther?"站穩，等分身就位":"讓分身留守，走到 "+(this.activePad?"A":"B")+" 踏板";
          if(this.atPad)return "站穩，按 R 錄下動作並倒帶";
          return "前往 "+(this.activePad?"B":"A")+" 踏板，留下分身";
        default:return "完成六項訓練";
      }
    }
    say(text,seconds=1.2){this.notice=text;this.until=this.t+seconds;}
    look(dx,dy,orbit=false){
      if(!this.lesson||this.lesson>=6||this.rewindTime)return;
      this.align=null;
      if(orbit){this.orbit=wrap(this.orbit+dx);if(Math.abs(this.orbit)>.17)this.looked=true;return;}
      this.yaw=wrap(this.yaw+dx);this.pitch=clamp(this.pitch+dy,-.55,.72);
    }
    action(key,alignment){
      if(this.lesson===0){if(key==="skip")this.go(1);return;}
      if(this.lesson===6||this.rewindTime||this.orbit)return;
      if(key==="rewind"){
        if(this.lesson<4||this.tape||this.opened||this.lesson===5&&!this.cleared)return;
        if(!this.atPad){this.say("先站到發光的踏板上");return;}
        const end={...this.player,t:this.elapsed,walking:false};
        this.record.push(end);
        this.tape=this.record;this.rewindTime=.72;this.emit("effect","rewind");return;
      }
      if(this.lesson===3){
        if(key==="jump"&&!this.jump&&!this.roll)this.jump=.85;
        if(key==="roll"&&!this.roll&&!this.jump)this.roll=.68;
        if(key==="block"&&this.dodged&&!this.block){this.block=1.2;this.emit("effect","shield");}
        return;
      }
      if(key!=="fire"||!this.enemy||this.t<this.readyAt)return;
      if(this.t-this.lastShot>1)this.burst=0;
      this.lastShot=this.t;this.burst++;
      this.readyAt=this.t+(this.burst===3?1.5:.5);
      this.emit("effect","portPulse");
      if(this.lesson===2)this.shots++;
      this.shot={from:{...this.player},to:{...this.enemy},at:this.t,hit:!!alignment?.on,miss:alignment?.point};
      if(!alignment?.on){
        this.misses++;this.say("偏離目標，朝金色標記移動準星",.95);
        if(this.misses>=3)this.align={...this.enemy,until:this.t+.65};
        return;
      }
      this.align=null;this.misses=0;this.flash=.26;this.notice="";this.emit("effect","sparkle");
      if(this.lesson===2){
        this.hits++;
        if(this.hits===3){
          if(this.shots===3)this.unlock("accuracy");
          this.beat=1.25;
        }
      }else{
        this.cleared=true;this.emit("voice","hit");
      }
    }
    capture(){
      const p=this.player,record=this.record,last=record.at(-1);
      // Leave time spent listening to instructions out of the approach.
      if(record.length===1&&!p.walking){record[0]={...p,t:this.elapsed};return;}
      if(!last||this.elapsed-last.t>=1/30){
        record.push({...p,t:this.elapsed});
        // Limit both the buffer and playback time, even at low frame rates.
        while(record.length>480||this.elapsed-record[0].t>16)record.shift();
      }
    }
    playback(dt){
      this.replay+=dt;
      const frames=this.tape,time=frames[0].t+this.replay;
      while(this.index<frames.length-1&&frames[this.index+1].t<=time)this.index++;
      const a=frames[this.index],b=frames[this.index+1]||a;
      const u=b.t===a.t?0:clamp((time-a.t)/(b.t-a.t),0,1);
      this.echo={...a,x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,angle:a.angle+wrap(b.angle-a.angle)*u};
      if(!this.opened&&this.index===frames.length-1&&this.atOther){
        this.opened=true;this.emit("effect","gate");this.unlock("partner");
        if(this.lesson===4){this.emit("voice","echo");this.beat=3;}
      }
    }
    defend(dt){
      if(this.reflected)return;
      if(!this.incoming&&this.elapsed>=this.nextBall){
        this.incoming={progress:0,from:this.enemy,aim:{...this.player}};
        this.emit("effect","warningPop");
      }
      const b=this.incoming;
      if(!b)return;
      // The last part of each approach is slowed, including the trainee's own action.
      const scale=b.progress>.63?.42:1;
      b.progress+=dt*scale*.67;
      if(b.progress<1)return;
      this.incoming=null;this.nextBall=this.elapsed+1.2;
      if(this.dodged&&this.block){
        this.reflected=true;this.beat=1.55;this.flash=.35;this.emit("effect","sparkle");
        this.shot={from:{...this.player},to:b.from,at:this.t,hit:true,reflected:true};
      }else if(!this.dodged&&(this.jump||this.roll)){
        this.dodged=true;this.emit("voice","block");this.emit("effect","switch");this.notice="";
      }else this.say(this.dodged?"近一點再按反彈，試多一次":"沒有扣血，再試一次！",1.15);
    }
    update(dt,input={}){
      dt=clamp(dt,0,.1);this.elapsed+=dt;this.t+=dt;
      this.flash=Math.max(0,this.flash-dt);
      if(this.lesson===6)return;
      if(!this.lesson){if(this.elapsed>=5)this.go(1);return;}
      if(this.beat>0){
        this.beat-=dt;
        if(this.beat<=0){this.go(this.short?6:this.lesson+1);return;}
      }
      if(!input.orbit)this.orbit*=Math.exp(-dt*13);
      if(Math.abs(this.orbit)<.004)this.orbit=0;
      if(input.turn||input.tilt||input.yawStep||input.pitchStep)
        this.look((input.turn||0)*dt*1.95+(input.yawStep||0),(input.tilt||0)*dt*1.3+(input.pitchStep||0),!!input.orbit);
      if(this.align){
        const to=this.enemy||this.align,p=this.player,dx=to.x-p.x,dz=p.z-to.z;
        const d=Math.max(.1,Math.hypot(dx,dz)),shoulder=this.first?0:.56;
        this.yaw+=wrap(Math.atan2(dx,dz)-Math.asin(Math.min(.95,shoulder/d))-this.yaw)*(1-Math.exp(-10*dt));
        this.pitch+=(Math.atan2((this.first?1.64:2.37)-to.y,d+(this.first?0:4))-this.pitch)*(1-Math.exp(-10*dt));
        if(this.t>=this.align.until||input.forward||input.right)this.align=null;
      }
      if(this.rewindTime){
        this.rewindTime=Math.max(0,this.rewindTime-dt);
        if(!this.rewindTime){
          this.player=start();this.yaw=0;this.pitch=.17;this.index=0;this.replay=0;this.playback(0);
          this.say("分身正在重演你的路線",1.6);
        }
        return;
      }
      const p=this.player,dx=input.right||0,dz=input.forward||0;
      const len=Math.hypot(dx,dz),cx=Math.cos(this.yaw),sx=Math.sin(this.yaw);
      p.walking=!!len&&this.lesson!==3&&!this.beat;
      p.angle=Math.PI-this.yaw;
      if(p.walking){
        const speed=(input.run?5.9:3.65)*dt/Math.max(1,len);
        p.x=clamp(p.x+(dx*cx+dz*sx)*speed,-7,7);
        p.z=clamp(p.z+(dx*sx-dz*cx)*speed,this.opened?-6.6:this.enemy?-.4:-3.12,6.3);
        if(input.run)this.sprinted=true;
      }
      if(this.lesson===1){
        if(!this.reached&&gap(p,circle)<1.22){this.reached=true;this.emit("effect","switch");}
        if(this.reached&&Math.abs(wrap(Math.atan2(2.8-p.x,p.z+3.4)-this.yaw))<.34)this.turned=true;
        if(this.reached&&this.turned&&this.sprinted&&this.looked&&!input.orbit&&!this.beat){this.beat=1;this.say("移動訓練完成");this.emit("effect","switch");}
      }else if(this.lesson===3){
        const adjusted=dt*(this.incoming?.progress>.63?.42:1);
        for(const k of ["jump","roll","block"])this[k]=Math.max(0,this[k]-adjusted);
        this.defend(dt);
      }else if(this.lesson>=4){
        if(!this.tape){
          this.capture();
          if(this.atPad&&!this.lockedAt&&(this.lesson===4||this.cleared)){
            this.lockedAt=this.t;this.emit("voice","rewind");
          }
        }else this.playback(dt);
        if(this.opened){
          this.gate=Math.min(1,this.gate+dt*1.75);
          if(this.lesson===5&&gap(p,core)<1.22)this.go(6);
        }
      }
    }
  }
  globalThis.EchoAcademy={Training,awards,paths,captions,fieldPaths,fieldCaptions,titles,wrap,pads,core,circle};
})();
