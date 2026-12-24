/* The browser and the leaderboard replay the same input against the same mission rules. */
(() => {
  "use strict";
  const {STEP}=EchoSim;
  const limits=[[38,65],[23,42],[35,60],[28,48],[40,65],[40,65],[48,75],[31,54],[35,59],[39,64],[44,68],[50,80]];
  const originalStations=[1,2,3,4,5,6];
  const medals={bronze:{name:"銅章",order:1},silver:{name:"銀章",order:2},gold:{name:"金章",order:3}};
  const modes={classic:"普通",polyu:"PolyU"};
  const achievements=[
    {id:"first",name:"首次得手",hint:"完成任意一關。"},
    {id:"clean",name:"一次過關",hint:"在同一次挑戰中零重試通關。"},
    {id:"secret",name:"神出鬼沒",hint:"不重試、不錄製門鎖分身，從維修風管取得核心。"},
    {id:"vent",name:"風管奇兵",hint:"從彩虹邨球場的維修風管進入金庫並通關。"},
    {id:"quiz",name:"一答即中",hint:"在一關 PolyU 挑戰中，兩次驗證都在首次作答時答對。"},
    {id:"fast",name:"分秒必爭",hint:"獲得第一枚金章。"},
    {id:"campaign",name:"穿越六站",hint:"完成前六關。"},
    {id:"goldSet",name:"六站全金",hint:"在前六關各獲得一枚金章。"},
    {id:"courier",name:"跨輪交接",hint:"從上一輪的 B 交接台領回核心，完成轉運倉。"},
    {id:"marksman",name:"百發百中",hint:"在轉運倉至少命中一球，且零失手通關。"},
    {id:"duo",name:"時空拍檔",hint:"與分身接通光橋，再完成出庫。"},
    {id:"perfectRelay",name:"完美行動",hint:"在轉運倉接通光橋，零失誤取得金章。"},
    {id:"bubbles",name:"泡泡守衛",hint:"一場轉運倉行動中擊破至少三名機器人並完成出庫。"},
    {id:"echoTag",name:"雙重奏",hint:"讓搬運分身也擊中機器人，完成核心交接。"},
    {id:"allSeven",name:"香港全線",hint:"完成城市篇七關。"},
    {id:"goldSeven",name:"七站全金",hint:"城市篇七關各取得一枚金章。"},
    {id:"parry",name:"以球還球",hint:"迎球前 0.2 秒內開啟反彈護罩，並完成關卡。"},
    {id:"untouched",name:"毫髮無傷",hint:"通關前，至少一場守衛戰全程沒有損失生命或護盾。允許重試。"},
    {id:"eight",name:"勢不可擋",hint:"在一場戰鬥中打出八連擊並通關。"},
    {id:"king",name:"維港之星",hint:"擊敗泡泡王並完成第七關。"},
    {id:"campus",name:"五校巡禮",hint:"完成校園篇五關。"},
    {id:"campusGold",name:"一級榮譽",hint:"校園篇五關均取得金章。"},
    {id:"all12",name:"全港連線",hint:"完成城市篇及校園篇全部十二關。"},
    {id:"dragon",name:"奶龍特工",hint:"使用奶龍完成城市篇七關。"}
  ];
  const validLevel=id=>Number.isInteger(id)&&id>=1&&id<=limits.length;
  const freeSelection=true;
  function frontier(cleared){return EchoCampaign.levels.find(level=>!cleared.has(level.id))?.id||limits.length;}
  const canPlay=validLevel;
  function medalFor(level,ticks,retries){
    const [gold,silver]=limits[level-1];
    if(ticks<=gold*30&&retries===0)return "gold";
    return ticks<=silver*30?"silver":"bronze";
  }
  function duration(ticks){
    const hundredths=Math.round(ticks*100/30);
    return Math.floor(hundredths/6000)+":"+String(Math.floor(hundredths/100)%60).padStart(2,"0")+"."+String(hundredths%100).padStart(2,"0");
  }
  function compare(a,b){return a.ticks-b.ticks||a.retries-b.retries;}
  class Attempt {
    constructor(game){
      this.game=game;this.initialQuiz=!!game.quizEnabled;this.events=[];this.ticks=0;this.retries=0;this.answerReady=false;
    }
    step(x,z,sprint=false){
      const status=this.game.status;
      if(status!=="playing"&&status!=="rewinding")return;
      const dx=Math.round(x*10000),dz=Math.round(z*10000);
      const last=this.events.at(-1),run=sprint&&this.game.level.car?1:0;
      if(last?.[0]==="walk"&&last[2]===dx&&last[3]===dz&&(last[4]||0)===run)last[1]++;
      else this.events.push(run?["walk",1,dx,dz,1]:["walk",1,dx,dz]);
      if(status==="playing")this.ticks++;
      this.game.tick(STEP,dx/10000,dz/10000,!!run);
    }
    act(name,...args){
      if(name==="point")args=args.map(n=>Math.round(Math.max(-20,Math.min(20,n))*10000)/10000);
      this.events.push([name,...args]);
      this.apply(name,args);
    }
    apply(name,args){
      const g=this.game;
      switch(name){
        case "mark": g.target(args[0]);break;
        case "point": g.navigate(args[0],args[1]);break;
        case "use": g.useNearest();break;
        case "engage": if(g.canEngage)g.engage();break;
        case "save": g.chooseRecording(args[0]);break;
        case "cancel": g.cancelReview();break;
        case "retake": this.retries++;g.retake(args[0]);break;
        case "restore": this.retries++;g.restore();break;
        case "pulse": g.pulse(...args);break;
        case "ability": g.ability(...args);break;
        case "rewind": g.rewind();break;
        case "retry":
          this.lastRetry={time:g.time,health:g.yard.health,reason:g.failureTitle||
            (g.review?.timeout?"時間耗盡":g.yard.running?"主動重試戰鬥":"主動重試")};
          this.retries++;g.retry();break;
        case "mode": g.quizEnabled=args[0];break;
        case "answer": g.quizAttempts++;if(args[0])g.quizCorrect++;this.answerReady=args[0];break;
        case "advance": this.answerReady=false;g.completeQuiz();break;
      }
    }
    result(){
      const g=this.game;
      if(g.status!=="won")return null;
      const retries=this.retries+(g.stats?.returns||0);
      return {level:g.level.id,mode:g.quizEnabled?"polyu":"classic",ticks:this.ticks,retries,
        medal:medalFor(g.level.id,this.ticks,retries),vent:g.ventUsed,perfect:!!g.quizEnabled&&g.quizCorrect===2&&g.quizAttempts===2,
        misses:g.misses,paired:!!g.paired,
        ...(g.level.car?{hits:g.hits,combo:g.maxCombo,points:g.stylePoints,...g.stats}:{})};
    }
    proof(){
      const level=this.game.level;
      return {version:level.insetRails?8:7,level:level.id,quiz:this.initialQuiz,events:this.events};
    }
  }
  function verify(proof){
    const reject=()=>{throw new Error("invalid-run");};
    if(!proof||![7,8].includes(proof.version)||!validLevel(proof.level)||typeof proof.quiz!=="boolean"||
      !Array.isArray(proof.events)||proof.events.length>12000)reject();
    const g=EchoCampaign.createMission(proof.level);
    // Old HKU/CUHK runs include map clicks. Replay those routes against
    // their original bridge widths, without changing the shared level.
    if(proof.version===8&&!g.level.insetRails)reject();
    if(proof.version===7&&g.level.insetRails)g.legacyRails=true;
    g.quizEnabled=proof.quiz;g.start();
    const run=new Attempt(g);
    let remainingTicks=108000,paths=0;
    for(const event of proof.events){
      if(!Array.isArray(event)||g.status==="won")reject();
      const [name,...args]=event;
      if(name==="walk"){
        const [n,x,z]=args;
        if(!(args.length===3||proof.level===7&&args.length===4&&args[3]===1)||!Number.isInteger(n)||n<1||n>remainingTicks||
          !Number.isInteger(x)||!Number.isInteger(z)||Math.hypot(x,z)>10001)reject();
        remainingTicks-=n;
        for(let i=0;i<n;i++){
          if(g.status!=="playing"&&g.status!=="rewinding")reject();
          if(g.status==="playing")run.ticks++;
          g.tick(STEP,x/10000,z/10000,args[3]===1);
        }
      }else{
        const playing=g.status==="playing";
        switch(name){
          case "mark":
            if(!playing||args.length!==1||typeof args[0]!=="string"||!Object.hasOwn(g.level.points,args[0])||++paths>250)reject();break;
          case "point":
            if(!playing||args.length!==2||!args.every(n=>Number.isFinite(n)&&Math.abs(n)<=100)||++paths>250)reject();break;
          case "rewind": case "use":
            if(!playing||args.length)reject();break;
          case "engage":
            if(!playing||args.length||!g.canEngage)reject();break;
          case "ability":
            if(!playing||!EchoYard.actions.includes(args[0]))reject();
            if(args.length!==1&&!(args.length===2&&args[0]==="roll"&&Number.isInteger(args[1])&&Math.abs(args[1])<=3142))reject();
            break;
          case "pulse":
            if(!playing||!(args.length===0||args.length===3&&args.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=100000)))reject();
            break;
          case "save":
            if(args.length!==1||!Number.isInteger(args[0])||!g.canChoose(args[0]))reject();break;
          case "cancel":
            if(args.length||g.status!=="review"||g.review.timeout)reject();break;
          case "retake":
            if(args.length!==1||!g.canRetake(args[0]))reject();break;
          case "restore":
            if(args.length||!g.retaking||!["playing","caught","review"].includes(g.status))reject();break;
          case "retry":
            if(!["playing","caught","rewinding","review"].includes(g.status)||args.length)reject();break;
          case "mode":
            if(!["playing","rewinding"].includes(g.status)||args.length!==1||typeof args[0]!=="boolean")reject();break;
          case "answer":
            if(g.status!=="question"||args.length!==1||typeof args[0]!=="boolean"||run.answerReady)reject();break;
          case "advance":
            if(g.status!=="question"||args.length||!run.answerReady)reject();break;
          default: reject();
        }
        run.apply(name,args);
      }
    }
    const result=run.result();
    if(!result||!result.ticks||(result.mode==="polyu"&&(!g.quizPassed.has("rewind")||!g.quizPassed.has("finish"))))reject();
    return result;
  }
  const prefix="echo-heist-awards-v1/";
  class Book {
    constructor(storage){this.storage=storage;this.memory=new Map();this.unsaved=new Set();}
    read(key){
      if(this.unsaved.has(key))return this.memory.get(key);
      try{const raw=this.storage?.getItem(prefix+key);if(raw!=null)return JSON.parse(raw);}catch{}
      return this.memory.get(key)??null;
    }
    write(key,value){
      this.memory.set(key,value);
      try{this.storage?.setItem(prefix+key,JSON.stringify(value));this.unsaved.delete(key);}catch{this.unsaved.add(key);}
    }
    best(level,mode,legacy=false){
      const bucket=legacy===true?"best/":legacy==="relay"?"relay/":legacy==="bridge"?"bridge/":legacy==="yard"?"yard/":legacy==="guard"?"guard/":"counter/";
      const entry=this.read(bucket+level+"/"+mode);
      return entry&&Number.isInteger(entry.ticks)&&entry.ticks>0&&Number.isInteger(entry.retries)&&entry.proof?entry:null;
    }
    medal(level,mode){
      const value=this.read("medal/"+level+"/"+mode);return Object.hasOwn(medals,value)?value:null;
    }
    highest(level,completed){
      const values=[this.medal(level,"classic"),this.medal(level,"polyu"),completed.has(level)?"bronze":null].filter(Boolean);
      return values.sort((a,b)=>medals[b].order-medals[a].order)[0]||null;
    }
    earned(completed){
      const found=new Set(achievements.filter(a=>this.read("earned/"+a.id)===true).map(a=>a.id));
      if(completed.size)found.add("first");
      if(originalStations.every(id=>completed.has(id)))found.add("campaign");
      if(originalStations.every(id=>this.highest(id,completed)==="gold"))found.add("goldSet");
      if(completed.has(7))found.add("courier");
      const schools=EchoCampaign.levels.filter(l=>l.campus);
      if(schools.length===5&&schools.every(l=>completed.has(l.id))){
        found.add("campus");
        if(schools.every(l=>this.highest(l.id,completed)==="gold"))found.add("campusGold");
        if(EchoCampaign.levels.every(l=>completed.has(l.id)))found.add("all12");
      }
      if(EchoCampaign.levels.slice(0,7).every(l=>completed.has(l.id)))found.add("allSeven");
      if(EchoCampaign.levels.slice(0,7).every(l=>this.highest(l.id,completed)==="gold"))found.add("goldSeven");
      return found;
    }
    finish(attempt,completed,avatar){
      const result=attempt.result(),previous=this.earned(completed),{level,mode,medal}=result;
      const before=this.medal(level,mode),best=this.best(level,mode);
      const personalBest=!best||compare(result,best)<0;
      if(personalBest)this.write("counter/"+level+"/"+mode,{...result,proof:attempt.proof()});
      if(!before||medals[medal].order>medals[before].order)this.write("medal/"+level+"/"+mode,medal);
      completed.add(level);
      const earned=this.earned(completed);
      const battle=attempt.game.battle;
      if(battle?.perfectReflect)earned.add("parry");
      if(battle?.untouched)earned.add("untouched");
      if(battle?.best>=8)earned.add("eight");
      if(battle?.king)earned.add("king");
      if(["nailong","mint","courier"].includes(avatar))this.write("dragon/"+level,true);
      if(EchoCampaign.levels.slice(0,7).every(l=>this.read("dragon/"+l.id)))earned.add("dragon");
      if(level===7){
        if(result.tags>=3)earned.add("bubbles");
        if(result.echoHits>0)earned.add("echoTag");
        if(result.hits&&!result.misses)earned.add("marksman");
        if(result.paired)earned.add("duo");
        if(result.paired&&!result.misses&&medal==="gold")earned.add("perfectRelay");
      }
      if(level===1&&!result.vent)this.write("vent/unlocked",true);
      if(level===1&&result.vent&&!result.retries&&!attempt.game.hasOtherRole("lock"))earned.add("secret");
      if(!result.retries)earned.add("clean");if(result.vent)earned.add("vent");if(result.perfect)earned.add("quiz");
      if(medal==="gold")earned.add("fast");
      const added=[...earned].filter(id=>!previous.has(id));
      for(const id of added)this.write("earned/"+id,true);
      return {...result,personalBest,added};
    }
  }
  globalThis.EchoRecords={limits,medals,modes,achievements,validLevel,freeSelection,frontier,canPlay,medalFor,duration,compare,Attempt,verify,Book};
})();
