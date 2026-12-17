/* The same light relay runs in the browser, bot and server-side score verifier. */
(()=>{
  "use strict";
  const upper=2,car=[-3.12,-.40,-1.18,1.18];
  const ramp=[-3.12,-.40,1.52,2.76];
  const inside=(x,z,r)=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3];
  class TransferMission extends EchoCampaign.ExpertMission {
    reset(){
      this.storedRound=0;this.delivery=null;this.paired=false;
      this.hits=0;this.maxCombo=0;this.stylePoints=0;
      super.reset();
    }
    newRun(){
      super.newRun();
      this.sprint=false;
      this.cargo=this.storedRound?"shelf":"source";
      this.riding=false;this.powerGap=0;this.pickedAt=null;this.trip=null;
      this.combo=0;this.lastHit=-10;this.bridgeAt=this.paired?-1:null;
    }
    get released(){return this.storedRound>0&&this.round>this.storedRound;}
    get hasOperator(){return this.tapes.some(t=>t.flags.a);}
    get guarded(){return this.tapes.some(t=>t.flags.a&&this.contactAt(t.frames.at(-1))==="a");}
    get powered(){return this.active("a");}
    get onTop(){return this.player.y>=upper-.001;}
    get bridgeOpen(){return this.paired;}
    get boost(){return !!this.flags.blue&&this.released;}
    get chain(){return this.time-this.lastHit<1.8?this.combo:0;}
    tick(dt,dx=0,dz=0,sprint=false){
      this.sprint=sprint;
      super.tick(dt,dx,dz);
    }
    follow(dt){
      if(!this.route&&this.player.roll){
        const a=this.yard.rollAngle;this.move(Math.sin(a),Math.cos(a),dt);return;
      }
      // The escort follows the charge past cover. WASD immediately takes control.
      if(this.yard.running&&this.route?.action==="shelf"&&this.player.x>1+this.yard.ratio*5.5){
        this.player.walking=false;return;
      }
      super.follow(dt);
    }
    onBalloonMiss(){this.combo=0;}
    onBalloonHit(){
      this.hits++;this.combo=Math.min(5,this.chain+1);this.lastHit=this.time;
      this.maxCombo=Math.max(this.maxCombo,this.combo);
      this.stylePoints+=100*this.combo;
    }
    pair(){
      this.paired=true;this.bridgeAt=this.time;
      this.say("分身供電，光橋已展開。點 B 自動帶路，進區後由你擊退 3 台守衛。");
      if(this.trip&&this.route?.action==="car"&&this.player.layer==="ground")super.target("shelf");
    }
    rewind(){
      const saved=this.tapes.slice();
      super.rewind();
      if(this.status!=="rewinding"||this.yard.running)return;
      const tape=this.tapes.at(-1);
      tape.pickedAt=this.pickedAt;
      // Reserve the two recordings for the operator and the handoff, including their shots.
      if(this.storedRound===this.round-1&&this.delivery){
        this.tapes=[...saved.filter(t=>t.flags.a).slice(-1),{...this.delivery,id:tape.id}];
      }else if(saved.some(t=>t.flags.a)&&(this.storedRound||!this.flags.a)){
        this.tapes=saved;
      }else if(this.flags.a)this.tapes=[tape];
    }
    surface(x,z){
      if(this.bridgeOpen&&inside(x,z,ramp))return "ramp";
      return inside(x,z,car)?"lift":x>=car[1]?"upper":"ground";
    }
    height(x,z){
      const floor=this.surface(x,z);
      if(floor==="ramp")return upper*(x-ramp[0])/(ramp[1]-ramp[0]);
      return floor==="lift"?this.liftY:floor==="upper"?upper:0;
    }
    routeValid(x,z,y){
      if(this.yard.running&&this.surface(x,z)!=="upper")return false;
      return (super.routeValid(x,z)||this.bridgeOpen&&inside(x,z,ramp))&&Math.abs(this.height(x,z)-y)<.31
        &&!EchoYard.cover.some(([l,r,n,s])=>x>=l-.18&&x<=r+.18&&z>=n-.18&&z<=s+.18);
    }
    valid(x,z,y){
      return this.routeValid(x,z,y)&&!this.level.gates.some((g,i)=>
        this.gateOpen[i]<.77&&Math.abs(x-g.x)<.34&&Math.abs(z-g.z)<g.half+.15);
    }
    move(dx,dz,dt){
      if(!this.route)this.trip=null;
      // The blue current pushes along the dispatch lane without changing the running direction.
      const fast=this.boost&&this.player.x>7.7&&this.player.x<14&&dx>0;
      const auto=this.yard.running&&this.route?.action==="shelf";
      const pace=this.player.roll?1.9:auto ? .26:this.sprint||fast?1.46:1;
      super.move(dx,dz,dt*pace);
    }
    // Only chain destinations the player requested. Manual movement cancels the trip.
    target(name){
      this.trip=null;
      const collect=this.released&&this.cargo==="shelf";
      if((name==="shelf"&&(collect||!this.released&&this.cargo==="carried"))||name==="goal"&&collect){
        this.trip=name;
        if(!this.onTop&&(!this.bridgeOpen||this.riding)){
          if(!this.riding)super.target("car");
          return;
        }
        super.target("shelf");
      }else super.target(name);
    }
    navigate(x,z,action=null){
      if(this.status!=="playing")return;
      if(!action)this.trip=null;
      const message=action==="goal"&&!this.gatePowered()?"先從 B 領回核心。":
        this.player.y<upper-.22&&x>=car[1]?"先搭升降台，到站後再前往 B。":"請沿著相連的貨台移動。";
      this.planRoute(x,z,action,message);
      // Leave the ramp through the centre aisle. This keeps both sides of the
      // encounter in the narrow portrait lens without steering the camera.
      if(action==="shelf"&&this.route&&this.player.x<=0){
        for(const q of this.route.path){
          if(q.x>-.35&&q.x<7.45)q.z*=EchoSim.clamp(1-(q.x+.35)/1.42,0,1);
        }
      }
    }
    gatePowered(){return this.released&&this.cargo==="carried";}
    puzzle(dt){
      if(this.powered)this.lit.gold??=this.time;
      if(this.guarded&&this.powered&&this.cargo==="carried"&&!this.released&&!this.paired){
        this.lit.violet=this.time;this.pair();
      }
      this.yard.advance(this,dt);
      if(this.status!=="playing")return;
      const aboard=this.player.layer==="lift";
      if(this.riding&&aboard&&this.liftY<upper){
        if(this.powered){
          this.powerGap=0;this.liftY=Math.min(upper,this.liftY+dt*(this.lit.gold!=null?1.55:.90));
          if(this.liftY===upper&&!this.trip)this.say(this.released?"到站了。點 B 領回核心。":"已到上層。點 B 固定核心。");
        }else if(this.liftY>0){
          this.powerGap+=dt;
          if(this.powerGap>=1)this.fail("升降台半途停機","分身離開了 A。回到 A 重錄，站在踏板上倒帶。");
        }
      }
      if(!aboard){
        this.riding=false;this.powerGap=0;
        if(this.player.layer==="ground")this.liftY=Math.max(0,this.liftY-dt*.9);
      }else{
        this.player.y=this.liftY;
        if(this.riding&&this.onTop&&this.trip&&!this.route)super.target("shelf");
      }
    }
    operate(id){
      if(id==="source"){
        if(this.cargo==="source"){
          if(!this.hasOperator){this.say("站在 A 按 R 倒帶，讓分身留守。");return;}
          this.cargo="carried";this.pickedAt=this.time;
          this.say("點 B 自動帶路，進入貨櫃區後由你擊退 3 台守衛。");
        }else this.say(this.storedRound?"核心已轉交 B。":"核心在你手上。");
      }else if(id==="car"){
        if(this.player.layer!=="lift"){this.say("先登上升降台中央。");return;}
        this.riding=true;
        this.say(this.onTop?this.readout().detail:this.powered?"升降台上行。":this.hasOperator?"等分身踏上 A。":"站在 A 按 R 倒帶。");
      }else if(id==="shelf"){
        if(!this.yard.done&&(this.cargo==="carried"&&!this.storedRound||this.released&&this.cargo==="shelf")){
          this.yard.tell(this,"擊退守衛，保護核心");return;
        }
        const onward=this.trip==="goal";
        this.trip=null;
        if(!this.storedRound&&this.cargo==="carried"){
          this.storedRound=this.round;this.cargo="shelf";
          const frames=[...this.frames,{...this.player,walking:false}];
          this.delivery={frames,flags:{...this.flags},duration:this.time,shots:this.shots.slice(),pickedAt:this.pickedAt,dockAt:this.time};
          this.say("核心已固定在 B。按 R 倒帶，下一輪接應分身。");
        }else if(this.released&&this.cargo==="shelf"){
          this.cargo="carried";this.pickedAt=this.time;
          if(onward)super.target("goal");
          this.say(this.boost?"藍色加速帶已開啟，直奔出口！":onward?"已領回核心，前往出口。":"已從 B 領回核心。點出口出庫，沿加速帶前進。");
        }else this.say(this.cargo==="shelf"?"核心已固定在 B。倒帶後才能領取。":this.cargo==="source"?"先從西側貨架取出核心。":"核心在你手上，送到東側出口。");
      }else if(id==="goal"){
        if(this.gatePowered())this.finish();
        else this.say("倒帶後從 B 領回核心，再到出口。");
      }
    }
    interact(wanted){
      super.interact(wanted);
      if(this.near()==="a")this.say("留在 A 按 R 倒帶，讓分身接通光橋。");
    }
    rewindHint(){
      if(this.released)return "點出口，自動經 B 領回核心。途中由你與分身迎戰。";
      if(!this.hasOperator)return this.level.welcome;
      if(!this.guarded)return "分身沒有留在 A。回到 A，站在踏板上倒帶。";
      return "點貨架取核心，等分身接通光橋，點 B 開始護送。";
    }
    goal(){
      if(this.storedRound&&!this.released)return "shelf";
      if(this.released&&this.cargo==="shelf"&&this.trip!=="shelf")return "goal";
      if(this.gatePowered()||this.status==="won")return "goal";
      if(!this.guarded&&this.cargo==="source")return "a";
      if(this.cargo==="source")return "source";
      return this.onTop||this.bridgeOpen?"shelf":"car";
    }
    isTaskDone(id){
      if(id==="a")return this.guarded;
      if(id==="source")return this.cargo!=="source";
      if(id==="shelf")return !!this.storedRound;
      return id==="goal"&&this.status==="won";
    }
    shelfLabel(){
      if(this.yard.running)return "防守中";
      if(this.status==="won"||this.gatePowered())return "已領取";
      return this.cargo==="shelf"?(this.released?"可領回":"已固定"):"交接台";
    }
    promptFor(id){
      if(id==="shelf"&&this.cargo==="shelf")return this.released?"從 B 領回核心":"核心已固定 · 倒帶後領回";
      return this.level.prompts[id];
    }
    readout(){
      if(this.yard.running)return {label:"護送進度",value:Math.round(this.yard.ratio*100)+"%",fill:this.yard.ratio,
        detail:this.yard.stolen>0?"核心被吸住，反擊紫色機器人":"清除泡泡守衛，保護核心"};
      if(this.status==="won")return {label:"接力完成",value:"已出庫",fill:1,detail:"三輪接力成功"};
      if(!this.guarded&&this.cargo==="source")return {label:"供電踏板",value:this.active("a")?"已接通":"A",fill:this.active("a") ? .25 : .08,
        detail:this.active("a")?"留在 A，按 R 倒帶":"點 A 前進，讓分身供電"};
      if(this.cargo==="shelf"&&!this.released)return {label:"核心位置",value:"B · 已固定",fill:.66,detail:"按 R 倒帶，核心留在 B"};
      if(this.gatePowered())return {label:"出庫門",value:this.boost?"加速中":"已開啟",fill:.94,detail:"點出口，把核心送出倉庫"};
      if(this.cargo==="source")return {label:"核心位置",value:"西側貨架",fill:.33,detail:"點貨架拿取核心"};
      if(this.released&&this.cargo==="shelf"){
        const detail=this.trip==="shelf"?"前往 B 領回核心，之後再點出口":
          this.trip==="goal"?"經 B 領回核心後自動前往出口":"點出口，自動經 B 領回核心，途中迎戰";
        return {label:"接應分身",value:"B · 出口",fill:.82,detail};
      }
      if(this.guarded&&!this.released&&!this.bridgeOpen&&!this.riding&&!this.onTop)
        return {label:"光橋",value:"等待 A",fill:.41,detail:"等待分身供電，過橋後由你反擊"};
      if(this.bridgeOpen||this.onTop)return {label:this.bridgeOpen?"光橋":"核心位置",value:this.bridgeOpen?"已展開":"上層",fill:.58,detail:"點 B 固定核心"};
      const detail=this.riding?this.powerGap?"A 斷電，升降台暫停":this.powered?"正在上升":"等待分身踏上 A":"搭升降台前往 B";
      return {label:"升降台",value:this.powered?this.lit.gold!=null?"加速中":"已通電":"等待 A",fill:(this.released ? .68 : .41)+this.liftY*.075,detail};
    }
  }
  const pt=(x,z)=>({x,z});
  const mark=(id,symbol,name,x,y,z)=>({id,symbol,name,at:[x,y,z]});
  const level={
    id:7,title:"維多利亞港",english:"Victoria Harbour",district:"海濱終局",expert:true,missionClass:TransferMission,upper,car,skybridge:ramp,
    brief:"穿過海旁轉運倉，與分身聯手挑戰泡泡王。",short:"護送核心穿過貨櫃對戰區。",
    spawn:pt(-8.65,2.65),points:{a:pt(-7.6,-2.45),source:pt(-5.30,2.18),car:pt(-1.76,0),shelf:pt(8.21,-.96),goal:pt(14.22,1.18)},
    platforms:[[-10.34,-3.10,-4.84,4.84],[-.42,9.93,-5.35,5.35],[11.94,16.35,-3.64,3.64]],
    bridges:[car,[9.86,12.05,-.90,.90]],blocks:[[-10.08,-8.69,-4.60,-2.60],[14.19,16.05,-3.45,-1.79]],
    gates:[{id:"dispatch",x:10.87,z:0,half:.90,wait:"先從 B 領回核心。"}],
    pads:["a"],actions:["source","car","shelf","goal"],controls:{a:"A 供電踏板"},
    prompts:{a:"升降供電",source:"從貨架取核心",car:"啟動升降台",shelf:"在 B 固定核心",goal:"交付核心"},
    tasks:[["a","A","站上 A，按 R 倒帶"],["shelf","B","穿越對戰區，在 B 倒帶"],["goal","gem","領回核心，送到出口"]],
    marks:[mark("a","A","供電",-7.60,1,-2.45),mark("source","gem","貨架",-5.30,1.15,2.18),{...mark("car","lift","升降台",-1.76,.5,0),onLift:true},mark("shelf","B","交接台",8.21,upper+1,-.96),mark("goal","shield","出口",14.22,upper+1.5,1.18)],
    welcome:"點 A 出發，站定按 R 倒帶，讓分身供電。",
    guide:["點 A 走到踏板，站定後按 R。下一輪點貨架取核心，分身接通光橋後點 B 自動帶路，也可改搭升降台。進入貨櫃區後由你反擊，擊退守衛才能繼續護送。",
      "上層有三台守衛。背後或第一人稱視角用中央準星對準，變紅時按左鍵或 F。連發三球後冷卻 1.5 秒。擊退三台後在 B 交接，按 R 錄下護送路線。生命耗盡可重試本輪，保留已錄好的分身。",
      "第三輪點出口，角色會經 B 領回核心並自動前往出口。途中由你與分身擊退三台守衛，再挑戰泡泡王。它的生命降到五格時會加速。只點 B 會停在交接台，領取後再點出口。",
      "Shift 奔跑、空白鍵跳躍、Z 翻滾、X 反彈。Q 消耗三格能量震暈，G 消耗六格變大。收集愛心、盾牌或閃電補給。",
      "按住右鍵拖動環顧，鬆手鏡頭回位。右鍵輕點地面移動。手機左手搖桿、右手滑動轉向，輕點守衛發球。C 回正，V 切換視角，奶龍按 T 賣萌。"],
    won:"核心已完成交接",outcome:"你與兩個分身合力把核心送出了雨港。"
  };
  EchoCampaign.levels.push(level);
})();
