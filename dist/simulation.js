/* Shared fixed-step rules for the player, machinery and recorded runs. */
(() => {
  "use strict";
  const H = 3.35, DURATION = 60, STEP = 1 / 30, COUNTDOWN_MS = 5000;
  const WINDUP=1.65, LIFT_SPEED=.71, ASCENT=WINDUP+H/LIFT_SPEED, VENT_ENTRY=1.04;
  const DOOR_PASS=.74, DOOR_SPEED=1.2, OPEN_DELAY=DOOR_PASS/DOOR_SPEED, LOCK_BY=47;
  // Allow a first-time player four seconds to cross the deck and operate B.
  const lateCrane=at=>at!=null&&at+ASCENT+4>LOCK_BY;
  const lift = {x0:-1.75, x1:1.55, z0:-0.85, z1:2.05};
  const deck = {x0:1.55, x1:10.55, z0:-5.95, z1:2.72};
  const spots = {
    crane: {x:-6.05,z:1.88}, lift: {x:-0.15,z:0.64},
    lock: {x:3.30,z:-1.40}, core: {x:7.35,z:-4.02}, vent: {x:1.14,z:0.65}
  };
  const groundBlocks = [
    [-10.3,-3.15,-5.8,-2.43], [-10.0,-7.76,3.12,5.58],
    [6.2,9.95,3.56,5.70], [-6.97,-6.31,1.06,1.65],
    [-6.87,-6.29,-1.99,-1.51], [-6.9,-6.32,2.48,3.05]
  ];
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const inside=(x,z,r)=>x>=r.x0 && x<r.x1 && z>=r.z0 && z<r.z1;
  const inBox=(x,z,a)=>x>a[0] && x<a[1] && z>a[2] && z<a[3];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function patrolAt(time) {
    const u = time * 0.43 + 0.8;
    const x = 6.57 + 2.32*Math.sin(u), z = 0.45+0.62*Math.cos(u);
    const angle = Math.atan2(2.32*Math.cos(u), -0.62*Math.sin(u));
    return {x,z,angle};
  }
  function readTape(tape, t) {
    return tape.frames[Math.min(tape.frames.length-1,Math.max(0,Math.round(t/STEP)))];
  }
  function initialActor() {return {x:-3.45,y:0,z:4.02,angle:-2.25,layer:"ground",use:null,walking:false};}
  function frame(a) {return {x:a.x,y:a.y,z:a.z,angle:a.angle,use:a.use,walking:a.walking,...(a.air||a.roll||a.giant?{air:a.air,roll:a.roll,giant:a.giant}:{})};}
  class Mission {
    constructor(level=null) {this.level=level;this.reset();}
    reset() {
      this.quizPassed=new Set();this.pendingQuiz=null;this.resumeAfterQuiz=null;this.quizAttempts=0;this.quizCorrect=0;
      this.stats={tags:0,returns:0,echoHits:0,decoys:0};
      this.battle={best:0,perfectReflect:false,untouched:false,king:false};
      this.retaking=null;
      this.tapes=[]; this.round=1; this.misses=0; this.nextId=1; this.totalTime=0; this.catches=0;
      this.historyFlags={crane:false,lock:false}; this.serial=0; this.message="";
      this.newRun(); this.status="ready";this.countdownMs=0;
    }
    newRun() {
      this.time=0; this.player=initialActor(); this.liftY=0; this.windup=0; this.door=0;
      this.deckAt=null;this.lockTripAt=null;
      this.review=null;this.swapId=undefined;
      this.failureTitle="";this.failureBody="";
      this.route=null; this.exposure=0; this.ventTime=0; this.ventUsed=false;
      this.drone=patrolAt(0); this.decoy=false; this.frames=[frame(this.player)];
      this.flags={crane:false,lock:false}; this.status="playing";
      this.yard=this.level?new EchoYard.Yard():null;
      this.combo=0;this.lastHit=-10;
      this.shots=[];this.lit={};this.pendingRewind=false;this.cheerUntil=0;
      this.launch=null;this.impact=null;
      this.echoShots=this.tapes.flatMap(t=>t.shots||[]).sort((a,b)=>a.at-b.at);
    }
    // Enter once per run. Clearing the field and operating its station are separate.
    get stationReady(){
      const r=this.level?.receiver;
      if(!r||this.flags[r.id]||this.route?.action===r.station||this.near()!==r.station)return false;
      if(r.station==="goal"&&(this.phase<1||this.missed))return false;
      if(r.station==="entry"&&this.charge<.98)return false;
      if(r.station==="gauge"&&(this.phase!==1||!this.active("b")||this.active("a")))return false;
      return !r.record||!this.tapes.some(t=>t.flags[r.id]&&t.frames.at(-1).use===r.station);
    }
    get shotTarget(){return this.status==="playing"&&this.yard?.running?"yard":null;}
    get returnStation(){
      const r=this.level?.receiver;
      if(!r||!this.yard?.done||this.near()===r.station)return null;
      if((r.record&&!this.player.use)||(r.station==="gauge"&&this.phase!==2)||r.station==="goal")return r.station;
      return null;
    }
    // A shared simulation clock caps clicks, assisted shots, replays and the pilot.
    get chain(){return this.time-this.lastHit<1.8?this.combo:0;}
    onBalloonMiss(){this.combo=0;}
    get recovery(){
      const shot=this.shots.at(-1);
      return shot?Math.max(0,shot.at+(shot.cooldown??(shot.burst===3?1.5:.5))-this.time):0;
    }
    get charging(){return this.recovery>1e-7;}
    get hot(){return this.charging&&this.shots.at(-1).burst===3;}
    get burst(){
      const shot=this.shots.at(-1);
      return this.hot?3:shot&&this.time-shot.at<1-1e-7?shot.burst:0;
    }
    get pendingHit(){
      const s=this.shots.at(-1);
      return s?.hit&&s.land>this.time+1e-7&&this.yard.remaining<=s.power;
    }
    pulse(...point){
      if(this.shotTarget&&!this.charging)this.yard.throwBall(this,point);
    }
    ability(key,angle){this.yard?.ability(this,key,angle);}
    advancePulses(dt){
      const crossed=t=>t<=this.time+1e-7&&t>this.time-dt+1e-7;
      for(const shot of this.echoShots){
        if(crossed(shot.at)&&this.yard.running)this.launch=shot;
        if(crossed(shot.land)){
          if(this.yard.running){this.impact=shot;this.yard.resolve(this,shot,true);}
        }
      }
      const s=this.shots.at(-1);
      if(!s||!crossed(s.land))return;
      this.impact=s;
      this.yard.resolve(this,s,false);
    }
    secureStation(shot){
      const r=this.level.receiver;
      this.lit[r.id]=this.time;this.flags[r.id]=true;
      if(shot)shot.link=r.id;
      this.onBalloonHit(shot);
      if(this.pendingRewind){
        this.pendingRewind=false;
        if(!this.returnStation)this.rewind();
      }
    }
    onBalloonHit(){
      const r=this.level.receiver;
      if(r.record&&this.near()!==r.station){
        this.say("守衛已清除，回到"+this.level.controls[r.station]+"站定後再倒帶。");return;
      }
      if(r.record){
        this.player.use=r.station;this.flags[r.station]=true;
        if(this.level.id===1)this.historyFlags.crane=true;
      }
      this.say(r.success);
    }
    promptShot(){
      if(!this.stationReady&&!this.shotTarget)return false;
      this.say(this.level.receiver.prompt);return true;
    }
    // Only a human launch uses this clock. No fixed steps or ranked inputs run before zero.
    beginCountdown(){
      if(this.status!=="ready")return;
      this.countdownMs=COUNTDOWN_MS;this.status="countdown";
    }
    advanceCountdown(ms){
      if(this.status!=="countdown")return;
      this.countdownMs=Math.max(0,this.countdownMs-Math.max(0,ms));
      if(!this.countdownMs){this.status="ready";this.start();}
    }
    start() {if(this.status==="ready"){this.newRun(); this.say(this.level?.welcome || "靠近 A 吊車台按 E，或直接點選地圖上的 A。");}}
    say(message) {this.message=message; this.serial++;}
    signal(name) {return this.player.use===name || this.tapes.some(t=>readTape(t,this.time).use===name);}
    height(x,z) {if(inside(x,z,lift))return this.liftY; if(inside(x,z,deck))return H; return 0;}
    surface(x,z) {if(inside(x,z,lift))return "lift"; if(inside(x,z,deck))return "upper"; return "ground";}
    valid(x,z,fromY) {
      if(this.yard&&!this.yard.permits(x,z))return false;
      if(x<-10.25 || x>10.26 || z<-5.64 || z>5.94 || Math.abs(this.height(x,z)-fromY)>0.29) return false;
      const area=this.surface(x,z);
      if(area==="ground")return !groundBlocks.some(b=>inBox(x,z,b));
      if(area==="upper") {
        if(x>4.67 && x<5.02 && z<-1.98)return false;
        if(x>=4.67 && z>-2.37 && z<-1.94 && (x<6.33 || x>8.33 || this.door<DOOR_PASS))return false;
        if(inBox(x,z,[2.81,3.55,-2.11,-1.75]))return false;
      }
      return true;
    }
    move(dx,dz,dt) {
      const a=this.player, len=Math.hypot(dx,dz);
      if(len<0.01) {a.walking=false;return;}
      const oldX=a.x, oldZ=a.z, step=Math.min(1,len)*3.72*dt*(this.yard?.until.slow>this.time?.62:1);
      dx=dx/len*step; dz=dz/len*step;
      if(this.yard?.running&&!this.yard.permits(a.x+dx,a.z+dz))this.yard.blocked(this);
      if(this.valid(a.x+dx,a.z,a.y))a.x+=dx;
      if(this.valid(a.x,a.z+dz,a.y))a.z+=dz;
      a.walking=Math.hypot(a.x-oldX,a.z-oldZ)>0.001;
      if(a.walking) {a.angle=Math.atan2(dx,dz); a.use=null;}
      a.layer=this.surface(a.x,a.z); a.y=this.height(a.x,a.z);
    }
    radiusFor(id){
      if(this.level?.id===1||!this.level)return {crane:1.20,lock:1.13,core:1.16,vent:1.43}[id];
      if(this.level.expert)return this.level.pads.includes(id)?.76:.98;
      return id==="goal"?1:this.level.id===3?id==="entry"?.83:.79:.96;
    }
    ventApproaching(){
      return this.level?.id===1&&this.player.layer==="lift"&&!this.ventUsed&&this.ventTime<=0&&
        this.liftY>VENT_ENTRY-.8*LIFT_SPEED&&this.liftY<=VENT_ENTRY&&dist(this.player,spots.vent)<this.radiusFor("vent");
    }
    near() {
      const a=this.player;
      if(a.layer==="ground" && dist(a,spots.crane)<this.radiusFor("crane"))return "crane";
      if(a.layer==="upper" && dist(a,spots.lock)<this.radiusFor("lock"))return "lock";
      if(a.layer==="upper" && dist(a,spots.core)<this.radiusFor("core") && a.z<-2.38)return "core";
      if(a.layer==="lift" && this.liftY>VENT_ENTRY && this.liftY<2.30 && dist(a,spots.vent)<this.radiusFor("vent"))return "vent";
      return null;
    }
    // Proximity assistance only walks to valid points, using the same gates and
    // terrain checks as clicking a label. The optional vent is never auto-selected.
    nearbyStation(){
      if(!this.level||this.ventTime>0||this.yard?.running)return null;
      let best=null,range=2.55;
      for(const {id} of this.level.marks){
        if(["vent","shelter","clear","lift","car"].includes(id))continue;
        if(id==="lock"&&this.hasOtherRole("lock"))continue;
        const spot=this.level.points[id];if(!spot)continue;
        if(this.level.id===1&&id!=="crane"&&this.player.y<H-.1)continue;
        if(this.level.id===1&&id==="crane"&&this.player.layer!=="ground")continue;
        const d=dist(this.player,spot);
        if(d<range&&Math.abs(this.height(spot.x,spot.z)-this.player.y)<.95){range=d;best=id;}
      }
      return best;
    }
    useNearest(){
      const here=this.near();
      // E confirms the selected route. A nearby console must not steal the trip.
      if(this.level?.id===1&&this.route?.action==="core"&&here!=="core")return;
      if(here){
        if(this.level?.id<=2&&this.player.use===here){
          this.say("機關已接通，按 R 倒帶。移開就會放手。");return;
        }
        this.interact(here);return;
      }
      const next=this.returnStation||this.nearbyStation();
      if(next){if(this.route?.action!==next)this.target(next);return;}
      if(this.level?.id===1&&this.player.layer==="lift"&&this.liftY<H){
        this.say("留在貨櫃上，抵達三樓後再離開。");return;
      }
      const goal=this.level?.id===1&&this.player.layer==="ground"&&this.craneStart!=null?"lift":this.goal();
      const target=this.level?.marks.find(m=>m.id===goal);
      if(target)this.say("跟隨發光標記前往"+target.name+"，靠近後按 E。");
      else this.interact();
    }
    interact(wanted) {
      if(this.status!=="playing" || this.ventTime>0)return;
      const key=this.near();
      if(!key || (wanted && wanted!==key)) {this.say("再靠近一點，或點選地圖上的互動標記。");return;}
      const a=this.player; this.route=null; a.walking=false;
      if(key==="core") {this.finish();return;}
      if(key==="crane"&&this.promptShot())return;
      if(key==="vent") {a.use=null;this.ventTime=1.25;this.say("正在穿越維修風管…");return;}
      if(a.use===key){a.use=null;this.say(key==="crane"?"吊車已煞停。":"已放開門鎖。");return;}
      a.use=key; a.angle=-2.70; this.flags[key]=true; this.historyFlags[key]=true;
      this.say(key==="crane"?"吊車已接通。現在倒帶，分身會繼續操作。":"門鎖已接通。現在倒帶，分身會替你守住開關。");
    }
    requestQuiz(action,resume=action){
      if(!this.quizEnabled||this.quizPassed.has(action))return false;
      this.pendingQuiz=action;this.resumeAfterQuiz=resume;this.status="question";return true;
    }
    completeQuiz(){
      if(this.status!=="question"||!this.pendingQuiz)return;
      const action=this.resumeAfterQuiz;this.quizPassed.add(this.pendingQuiz);this.pendingQuiz=null;this.resumeAfterQuiz=null;
      this.status="playing";if(action==="rewind")this.rewind();else this.finish();
    }
    fail(title,body){
      this.failureTitle=title;this.failureBody=body;this.status="caught";this.route=null;this.catches++;
      this.say(body);
    }
    finish(){
      if(this.yard?.running||this.status!=="playing"||this.requestQuiz("rewind","finish")||this.requestQuiz("finish"))return;
      this.status="won";this.totalTime+=this.time;this.say(this.level?.won||"已取得時間核心。");
    }
    // Only an echo which ends on a hold switch can keep it engaged.
    // In later missions leaving a pad at the correct time is itself a task.
    heldBy(actor){
      if(this.level?.id===3)return ["alpha","beta"].find(id=>dist(actor,this.level.points[id])<.79);
      return actor.use;
    }
    hasOtherRole(id){return this.tapes.some(t=>this.heldBy(t.frames.at(-1))===id);}
    hasHold(id){return this.heldBy(this.player)===id||this.hasOtherRole(id);}
    describeRecording(){
      const role=this.heldBy(this.player);
      let i=this.frames.length-1;
      if(role)while(i>0&&this.heldBy(this.frames[i-1])===role)i--;
      const at=i*STEP;
      const left=role==="crane"?Math.max(0,DURATION-at-ASCENT):
        role==="lock"?Math.max(0,DURATION-at-OPEN_DELAY):null;
      const partial=this.level?.id<=3&&!role&&Object.keys(this.level.controls).some(id=>this.flags[id]);
      const previous=this.retaking?.tapes.find(t=>t.id===this.retaking.id)?.info?.role;
      const mismatch=!!previous&&this.level.id<=3&&previous!==role;
      return {role,at,left,partial,mismatch,late:role==="lock"?at>LOCK_BY:role==="crane"&&lateCrane(at)};
    }
    get lockStart(){return this.tapes.find(t=>t.info?.role==="lock")?.info.at??null;}
    get doorWait(){
      if(this.lockStart==null||this.door>=DOOR_PASS)return 0;
      return Math.max(0,this.lockStart-this.time)+(DOOR_PASS-this.door)/DOOR_SPEED;
    }
    // Fast waiting only advances normal recorded steps. Stop before the next decision.
    get waitSteps(){
      if(this.level?.id!==1||this.status!=="playing"||this.player.layer!=="lift"||
        this.route||this.player.walking||this.ventTime>0||this.yard.running)return 0;
      const until=this.liftY===H?this.lockStart:this.craneStart;
      return Math.max(0,Math.floor(((until??0)-this.time-1)/STEP));
    }
    get craneStart(){
      const t=this.tapes.find(t=>t.frames.at(-1).use==="crane");
      return t?t.info?.at??t.duration:null;
    }
    reviewRecording(info,timeout){
      this.review={...info,timeout,blocked:!!this.yard?.running};
      this.status="review";
    }
    // A slot is addressed by the tape's stable ID. Never discard one by age.
    canChoose(id){
      if(this.level?.car&&(this.tapes.length===2||this.hasOperator&&!this.flags.a&&!this.delivery))return false;
      return this.status==="review"&&!this.review.blocked&&
        (this.tapes.length<2?id===0:this.tapes.some(t=>t.id===id));
    }
    chooseRecording(id){
      if(!this.canChoose(id))return;
      this.swapId=id;this.review=null;this.status="playing";this.rewind();
    }
    cancelReview(){
      if(this.status==="review"&&!this.review.timeout){this.review=null;this.status="playing";}
    }
    canRetake(id){
      return !this.level.car&&!this.retaking&&["playing","caught","review"].includes(this.status)&&this.tapes.some(t=>t.id===id);
    }
    retake(id){
      if(!this.canRetake(id))return;
      this.retaking={id,tapes:this.tapes.slice()};
      this.tapes=this.tapes.filter(t=>t.id!==id);this.retry();
      this.say("正在重錄分身。儲存前可在暫停選單還原舊分身。");
    }
    restore(){
      if(!this.retaking)return;
      this.tapes=this.retaking.tapes;this.retaking=null;this.retry();
    }
    rewind() {
      if(this.status!=="playing")return;
      if(this.yard?.running){
        if(this.time<DURATION&&this.level.receiver?.record&&this.pendingHit){
          this.pendingRewind=true;this.say("命中後自動倒帶。");return;
        }
        // Never replace a needed echo with an incomplete encounter.
        this.stats.returns++;this.totalTime+=this.time;this.route=null;
        this.status="rewinding";this.transition=.48;return;
      }
      if(this.time<DURATION&&this.level?.receiver?.record&&this.stationReady){this.promptShot();return;}
      if(this.time<0.4) {this.say("先行動一下，再記錄這一輪。");return;}
      const info=this.describeRecording();
      if(this.swapId===undefined&&!this.level?.car&&(this.tapes.length===2||info.late||info.issue||info.partial||info.mismatch||
        this.retaking&&this.level.id<=3&&!info.role)){
        this.reviewRecording(info,false);return;
      }
      if(this.requestQuiz("rewind"))return;
      this.frames[this.frames.length-1]=frame(this.player);
      const tape={id:this.nextId++,info,frames:this.frames,flags:{...this.flags},duration:this.time,shots:this.shots.slice()};
      // Also record links earned by a reflected bubble or a replay, without inventing a shot.
      if(this.level?.receiver?.record&&this.yard.done)tape.linkAt=this.yard.clearedAt;
      if(this.tapes.length===2){
        // The depot reserves its two slots for the operator and the handoff.
        const index=this.level?.car?1:this.tapes.findIndex(t=>t.id===this.swapId);
        if(index<0)throw new Error("No echo selected for replacement");
        this.tapes.splice(index,1);
      }
      this.tapes.push(tape);this.swapId=undefined;this.retaking=null;
      this.totalTime+=this.time;this.round++;this.status="rewinding";this.transition=0.48;
      this.route=null;
    }
    retry() {this.newRun();this.say("已回到本輪起點，先前的分身會再次出發。");}
    goal() {
      if(!this.hasHold("crane"))return "crane";
      if(!this.hasHold("lock"))return "lock";
      return "core";
    }
    routeValid(x,z,height) {return this.valid(x,z,height);}
    pathTo(tx,tz) {
      const a=this.player,h=a.y,s=0.36, ox=a.x, oz=a.z;
      // During a fight, route around closed gates. Travel routes may wait at them for an echo.
      const locked=this.yard?.running;
      const traversable=(x,z,floor)=>locked?this.valid(x,z,floor):this.routeValid(x,z,floor);
      // Search the connected floor at the actor's current elevation.
      const queue=[[0,0]], parents=new Map([["0,0",null]]);
      const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
      let found=null;
      for(let i=0;i<queue.length;i++){
        const [ix,iz]=queue[i], x=ox+ix*s,z=oz+iz*s;
        // A deployed ramp changes the floor under each search node.
        const floor=(this.bridgeOpen||locked)?this.height(x,z):h;
        if(Math.hypot(tx-x,tz-z)<s*1.05 && traversable(tx,tz,floor)) {found=[ix,iz];break;}
        for(const [dx,dz] of dirs) {
          const nx=ix+dx,nz=iz+dz,k=nx+","+nz;
          if(parents.has(k) || !traversable(ox+nx*s,oz+nz*s,floor))continue;
          if(dx && dz && (!traversable(x+dx*s,z,floor)||!traversable(x,z+dz*s,floor)))continue;
          parents.set(k,[ix,iz]); queue.push([nx,nz]);
        }
      }
      if(!found)return null;
      const path=[{x:tx,z:tz}];let p=found;
      while(p && (p[0]||p[1])) {path.push({x:ox+p[0]*s,z:oz+p[1]*s});p=parents.get(p.toString());}
      return path.reverse();
    }
    navigate(x,z,action=null) {
      if(this.status!=="playing" || this.ventTime>0)return;
      if(action==="lift" && this.player.layer==="lift"){this.say("已登上貨櫃，抵達三樓後點選 B。");return;}
      if(action==="lock" || action==="core") {
        if(this.player.y<H-.29){
          this.say(this.player.layer==="lift"?"等貨櫃升至三樓，再走上月台。":"先登上貨櫃，讓吊車把你送上三樓。");return;
        }
        if(action==="core" && this.door<DOOR_PASS && this.player.z>-2.37){
          this.say("金庫尚未開啟，需要有人留在 B 門鎖台。");return;
        }
      }
      this.planRoute(x,z,action,action==="lift"?"貨櫃已離開地面，可在暫停選單重試本輪。":"這裡目前走不到。");
    }
    planRoute(x,z,action,blockedMessage) {
      if(this.yard&&!this.yard.permits(x,z)){this.yard.blocked(this);return;}
      const path=this.pathTo(x,z);
      if(!path){this.say(blockedMessage);return;}
      this.player.use=null;this.route={path,action,stuck:0};
    }
    target(name) {
      const s=(this.level?.points || spots)[name];if(!s)return;
      if(this.near()===name){this.useNearest();return;}
      this.navigate(s.x,s.z,name);
      if(name==="lock"&&this.route?.action==="lock")this.lockTripAt??=this.time;
    }
    follow(dt) {
      const r=this.route,a=this.player;
      if(!r?.path.length){a.walking=false;return;}
      let p=r.path[0], d=dist(a,p);
      while(d<.14 && r.path.length>1) {r.path.shift();p=r.path[0];d=dist(a,p);}
      if(d<.14 && r.path.length===1) {
        this.route=null;a.walking=false;
        if(r.action==="lift")this.say("已登上貨櫃。等吊車升至三樓，前往 B 或金庫。");
        else if(r.action)this.interact(r.action);
        return;
      }
      const before=dist(a,p);this.move((p.x-a.x)/d,(p.z-a.z)/d,dt);
      r.stuck=dist(a,p)>=before-.001?r.stuck+dt:0;
      if(r.stuck>.5)this.routeBlocked(r);
    }
    routeBlocked() {this.route=null;this.say("路線已改變，請重新選擇目的地。");}
    rewindHint() {return this.goal()==="core"?"搭貨櫃上樓，在綠圈等門打開再出發。":"倒帶完成。現在可以搭上貨櫃。";}
    updatePatrol(dt) {
      const p=this.player,d=patrolAt(this.time);
      let closest=null, best=2.75;
      for(const tape of this.tapes){
        const e=readTape(tape,this.time),r=dist(d,e);
        if(e.y>H-.3 && r<best){closest=e;best=r;}
      }
      this.decoy=!!closest;
      if(closest)d.angle=Math.atan2(closest.x-d.x,closest.z-d.z);
      this.drone=d;
      const r=dist(p,d),dir=Math.atan2(p.x-d.x,p.z-d.z);
      const seen=p.layer==="upper" && p.z>-1.92 && r<2.95 && r>.04 &&
        Math.cos(dir-d.angle)>Math.cos(.48) && (!closest || r<best-.25);
      this.exposure=clamp(this.exposure+(seen?dt*.80:-dt*1.25),0,1);
      if(this.exposure>=1){this.status="caught";this.route=null;this.catches++;}
    }
    stepMechanisms(dt) {
      const power=this.signal("crane");
      this.windup=power?this.windup+dt:0;
      if(this.windup>WINDUP)this.liftY=Math.min(H,this.liftY+dt*LIFT_SPEED);
      if(this.liftY===H)this.deckAt??=this.time;
      this.door=clamp(this.door+(this.signal("lock")?1:-1)*dt*DOOR_SPEED,0,1);
      if(this.player.layer==="lift")this.player.y=this.liftY;
    }
    tick(dt,dx=0,dz=0) {
      if(this.status==="rewinding"){
        this.transition-=dt;
        if(this.transition<=0){
          if(this.yard?.running)this.retry();
          else{this.newRun();this.say(this.rewindHint());}
        }
        return;
      }
      if(this.status!=="playing")return;
      this.time=Math.min(DURATION,this.time+dt);
      const a=this.player;
      for(const tape of this.tapes){
        if(tape.linkAt!=null&&tape.linkAt<=this.time+1e-7)this.lit[this.level.receiver.id]??=tape.linkAt;
      }
      if(this.shots.length||this.echoShots.length)this.advancePulses(dt);
      if(this.status!=="playing")return;
      this.stepMechanisms(dt);
      if(this.status!=="playing")return;
      if(this.ventTime>0){
        this.ventTime-=dt;
        if(this.ventTime<=0){Object.assign(a,{x:5.72,y:H,z:-4.05,layer:"upper",walking:false});this.ventUsed=true;this.say("你從風管潛進了金庫。");}
      }else if(!this.level?.car&&a.roll&&this.yard?.running){
        this.route=null;
        const angle=this.yard.rollAngle;
        this.move(Math.sin(angle),Math.cos(angle),dt*1.52);
      }else if(dx||dz){this.route=null;this.move(dx,dz,dt);}
      else this.follow(dt);
      if(this.status!=="playing")return;
      if(this.level?.receiver)this.yard.advance(this,dt);
      if(this.status==="playing")this.updatePatrol(dt);
      this.frames.push(frame(a));
      if(this.status==="playing"&&this.time>=DURATION-1e-8){this.time=DURATION;this.reviewRecording(this.describeRecording(),true);}
    }
  }
  globalThis.EchoSim={Mission,H,DURATION,STEP,WINDUP,LIFT_SPEED,ASCENT,DOOR_PASS,OPEN_DELAY,LOCK_BY,lateCrane,COUNTDOWN_MS,lift,deck,spots,readTape,patrolAt,clamp};
})();
