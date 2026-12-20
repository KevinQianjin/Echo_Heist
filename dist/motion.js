/* Local body controls. Times are capture timestamps in ms, lengths are in
   calibrated torsos. No camera, DOM, game state or network in this module. */
(()=>{
  "use strict";
  const clamp=(x,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,x));
  const axis=(v,dead,range)=>Math.abs(v)<=dead?0:Math.sign(v)*clamp((Math.abs(v)-dead)/(range-dead),0,1);
  const rad=Math.PI/180;
  // Minimum rise as a fraction of the user's calibrated torso. The measured
  // noise floor can raise these values for a shaky camera.
  const thresholds={very:[.066,.033],light:[.10,.048],steady:[.17,.080]};
  const idle=()=>({right:0,forward:0,turn:0,tilt:0,yawStep:0,pitchStep:0,bodyAngle:0,
    run:false,orbit:false,event:"",note:""});
  const phases=["正對鏡頭，雙手自然放低，保持兩秒","向左傾一點","向右傾一點","回到中間，右手抬至胸前","雙手放低，準備出發"];
  const hold=[2000,280,280,580,600];
  const actions={fire:"發球",use:"互動",rewind:"倒帶",roll:"翻滾",reflect:"反彈",jump:"跳躍",power:"能量技能"};
  // MediaPipe depth increases away from the lens. Facing the camera, a
  // right turn brings the left shoulder closer. The raw X axis is unmirrored.
  function torsoYaw(points,world,full){
    function pair(i,width){
      const a=world?.[i],b=world?.[i+1];
      const metric=Number.isFinite(a?.z)&&Number.isFinite(b?.z);
      const l=metric?a:points[i],r=metric?b:points[i+1];
      if(!Number.isFinite(l?.z)||!Number.isFinite(r?.z))return null;
      const span=l.x-r.x;
      if(!(span>(metric?width:0)))return null;
      const yaw=Math.atan2(r.z-l.z,span);
      return Math.abs(yaw)<78*rad?yaw:null;
    }
    const shoulders=pair(11,.075),hips=pair(23,.038);
    if(shoulders==null)return null;
    if(hips==null)return shoulders;
    // In a chair the pelvis may stay completely still. In that case follow
    // the chest rather than requiring a hip rotation to turn the camera.
    const agree=clamp(1-Math.abs(shoulders-hips)/.56,0,1);
    return shoulders+(hips-shoulders)*agree*(full?.35:.18);
  }
  function body(points,aspect,full,world=null,playing=false){
    if(!points||!Number.isFinite(aspect)||aspect<=0)return null;
    function joint(i,min=.5){
      const p=points[i];
      if(!p||!(p.x>=-.02&&p.x<=1.02&&p.y>=-.02&&p.y<=1.02)||
          (p.visibility??1)<min||(p.presence??1)<.35)return null;
      // Landmarks are anatomical. Mirror X exactly once, as in the preview.
      return {x:(1-p.x)*aspect,y:p.y};
    }
    const a=joint(11),b=joint(12),c=joint(23),d=joint(24);
    if(!a||!b||!c||!d)return null;
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2,hx=(c.x+d.x)/2,hy=(c.y+d.y)/2;
    const span=b.x-a.x,height=hy-y;
    if(height<.104||span<height*.29||span>height*2)return null;
    const lk=joint(25),rk=joint(26),la=joint(27,.38),ra=joint(28,.38);
    if(full&&(!lk||!rk||!la||!ra)&&!playing)return null;
    // Compare each foot with its own hip to avoid interpreting a lateral
    // lean or perspective foreshortening as a step.
    const gap=(u,v,i)=>{
      if(!u||!v)return null;
      const projected=((u.y-c.y)-(v.y-d.y))/height;
      const h=world?.[23]?.y+world?.[24]?.y-world?.[11]?.y-world?.[12]?.y;
      if(!(h>.35)||!world[i]||!world[i+1])return projected;
      // The nearer foot appears lower during an in-place turn. Prefer
      // metric joint heights when available to reject that false step.
      const metric=2*((world[i].y-world[23].y)-(world[i+1].y-world[24].y))/h;
      return Number.isFinite(metric)?.8*metric+.2*projected:projected;
    };
    return {x,y,hx,hy,span,height,lean:(x-hx)/height+.7*(b.y-a.y)/span,
      left:joint(15,.35),right:joint(16,.35),rs:b,ls:a,
      yaw:torsoYaw(points,world,full),knee:gap(lk,rk,25),ankle:gap(la,ra,27)};
  }
  class Tracker {
    constructor(mode="upper",turnMode="immersive",sensitivity="light"){
      this.full=mode==="full";this.step=0;this.base=null;
      this.turnMode=turnMode;this.setSensitivity(sensitivity);
      this.last=-Infinity;this.clearHold();this.reset();
    }
    setSensitivity(sensitivity){
      this.sensitivity=sensitivity;
      const [hand,foot]=thresholds[sensitivity]||thresholds.light;
      const a=this.base;if(!a)return;
      a.handStart=clamp(a.handNoise,hand,.22);
      for(const k of ["knee","ankle"])a[k+"Start"]=clamp(a[k+"Noise"],foot,.105);
    }
    get ready(){return this.step===phases.length;}
    clearHold(){this.since=null;this.anchor=null;this.count=0;}
    reset(clearYaw=true){
      if(clearYaw)this.steering={ready:false,heading:0,side:0,angle:0,pending:0};
      this.phase="";this.lean=null;this.holds={};this.fired={};this.armed=false;
      this.stepSide=0;this.walkUntil=0;this.prevStep=-Infinity;this.sprint=false;
      this.neutralAt=null;this.candidate=0;this.walking=false;
      this.aimPoint=null;this.footSpeed=0;
      this.waitRelease=false;this.releaseLeft=false;this.forwardSince=null;this.wideUntil=0;this.previousRise=0;
    }
    calibrate(b,t){
      const s=this.step,h=this.base?.height||b.height;
      const l=b.left,r=b.right;
      const rest=(!l||l.y>b.y+h*.65)&&(!r||r.y>b.y+h*.65);
      const lean=b.lean-(this.base?.lean||0);
      const rx=r?(r.x-b.rs.x)/h:0,ry=r?(r.y-b.rs.y)/h:0;
      const accept=[
        rest&&Math.abs(lean)<.28,
        lean<-.14,lean>.14,
        Math.abs(lean)<.17&&r&&ry>-.08&&ry<.64&&Math.abs(rx)<.98,
        rest&&Math.abs(lean)<.19
      ][s];
      if(!accept)this.clearHold();
      else{
        const v={...b,rx,ry,restLeft:l?(l.y-b.ls.y)/h:null};
        if(this.anchor&&((!s&&(Math.abs(v.x-this.anchor.x)>.12*h||Math.abs(lean-this.anchor.lean)>.1||
          Math.abs(v.yaw-this.anchor.yaw)>12*rad))||
          (s===3&&Math.hypot(rx-this.anchor.rx,ry-this.anchor.ry)>.18)))this.clearHold();
        if(this.since===null){this.since=t;this.anchor=v;this.sum={};this.squares={};this.samples={};}
        this.count++;
        for(const k of ["x","hx","y","hy","height","lean","knee","ankle","restLeft","yaw","rx","ry"]){
          if(!Number.isFinite(v[k]))continue;
          this.sum[k]=(this.sum[k]||0)+v[k];
          this.squares[k]=(this.squares[k]||0)+v[k]**2;
          this.samples[k]=(this.samples[k]||0)+1;
        }
        if(t-this.since>=hold[s]&&this.count>=3){
          const avg=k=>this.sum[k]/this.samples[k];
          const noise=k=>this.samples[k]?Math.sqrt(Math.max(0,this.squares[k]/this.samples[k]-avg(k)**2)):0;
          if(s===0){
            const base=this.base=Object.fromEntries(Object.keys(this.sum).map(k=>[k,avg(k)]));
            base.yaw??=0;
            base.turnStart=clamp(3*noise("yaw")+2*rad,5*rad,10*rad);
            if(!(this.samples.restLeft>this.count*.45))base.restLeft=1;
            base.handNoise=3.4*noise("restLeft")+.02;
            for(const key of ["knee","ankle"])base[key+"Noise"]=3.5*noise(key)+.012;
            this.setSensitivity(this.sensitivity);
          }
          if(s===1||s===2)this.base[s===1?"left":"right"]=clamp(Math.abs(avg("lean")-this.base.lean),.22,.52);
          if(s===3){this.base.rx=avg("rx");this.base.ry=avg("ry");}
          this.step++;this.clearHold();
        }
      }
      return {step:this.step,text:phases[this.step]||"校準完成",progress:this.ready?1:
        (this.step+(this.since===null?0:(t-this.since)/hold[this.step]))/phases.length};
    }
    sample(points,aspect,t,phase="idle",world=null){
      if(t-this.last>320){this.clearHold();this.reset();}
      const dt=clamp(t-this.last,1,110);this.last=t;
      const b=body(points,aspect,this.full,world,this.ready);
      if(!b){
        this.clearHold();this.reset();
        return {seen:false,controls:idle(),text:this.full?"請正對鏡頭，讓肩膀至腳踝入鏡":"請正對鏡頭，讓兩肩和腰部入鏡",progress:this.step/phases.length};
      }
      if(!this.ready){
        const result=this.calibrate(b,t);
        if(this.ready)this.steering.ready=true;
        return {seen:true,controls:idle(),...result};
      }
      if(phase!==this.phase){
        const leavingFight=this.phase==="fight"||this.phase==="defence";
        this.reset(phase==="idle");this.phase=phase;this.releaseLeft=leavingFight;
      }
      if(phase==="idle"){
        if(b.yaw!=null&&Math.abs(b.yaw-this.base.yaw)<this.base.turnStart)this.steering.ready=true;
        return {seen:true,controls:idle()};
      }
      return {seen:true,controls:this.controls(b,t,dt,phase)};
    }
    // Return angular increments, never an angular velocity. At a held pose
    // the accumulated angle is finite and independent of the game's FPS.
    steer(b,dt,out){
      const a=this.base,s=this.steering;
      if(b.yaw==null)return;
      const raw=clamp(b.yaw-a.yaw,-60*rad,60*rad);
      if(!s.ready){
        if(Math.abs(raw)>a.turnStart){out.note="請正面回位";return;}
        s.ready=true;
      }
      const tau=Math.abs(raw-s.angle)>.1?40:72;
      s.angle+=(raw-s.angle)*(1-Math.exp(-dt/tau));
      const angle=s.angle,side=Math.sign(angle);
      const atRest=Math.abs(angle)<a.turnStart*.52;
      out.bodyAngle=atRest?0:angle;
      const direct=this.turnMode==="direct";
      if(atRest||s.side&&side!==s.side){
        if(direct)out.yawStep=-s.heading;
        s.side=0;s.heading=0;s.pending=0;
      }
      if(!s.side){
        if(Math.abs(angle)<a.turnStart||raw*side<a.turnStart){s.pending=0;return;}
        // Reject a single depth spike before it can change the bearing.
        if(s.pending!==side){s.pending=side;return;}
        s.side=side;
      }
      // Immersive mode only counts an outward sweep once. Return to the
      // centre without undoing it, then turn again for another sweep.
      const target=angle*(direct?1:2);
      const diff=target-s.heading;
      if(!direct&&diff*side<0)return;
      if(Math.abs(diff)<.85*rad)return;
      out.yawStep+=diff;s.heading=target;
    }
    steps(b,t,out,blocked){
      const a=this.base;
      const level=k=>b[k]==null?0:(b[k]-a[k])/a[k+"Start"];
      const knee=level("knee"),ankle=level("ankle");
      const step=Math.abs(knee)>Math.abs(ankle)?knee:ankle;
      const size=Math.abs(step),side=size>=1?Math.sign(step):0;
      const missing=b.knee==null&&b.ankle==null;
      if(missing)out.note="請讓雙腿入鏡";
      if(blocked||missing){
        this.walkUntil=0;this.footSpeed=0;this.candidate=0;return;
      }
      // A small lift must persist across camera frames. A clear lift starts
      // immediately. A held knee is one step, never a stream of steps.
      if(this.candidate!==side){this.candidate=side;this.sinceSide=t;}
      if(side&&side!==this.stepSide&&t-this.prevStep>135&&
          (size>=2.35||t-this.sinceSide>=30)){
        const interval=t-this.prevStep;
        this.sprint=interval<355;
        this.walkUntil=t+clamp(interval*1.24,310,505);
        this.prevStep=t;this.stepSide=side;
        this.footSpeed=this.sprint||size>2.35?1:clamp(.74+.09*size,.78,1);
      }
      if(size<.66){
        this.neutralAt??=t;
        if(t-this.neutralAt>105)this.walkUntil=Math.min(this.walkUntil,this.neutralAt+185);
        if(t-this.neutralAt>285)this.stepSide=0;
      }else this.neutralAt=null;
      if(t<this.walkUntil){
        out.forward=this.footSpeed*clamp((this.walkUntil-t)/86,0,1);
        out.run=this.sprint;
      }
    }
    handWalk(b,t,out,blocked){
      const a=this.base;
      const rise=b.left?a.restLeft-(b.left.y-b.ls.y)/b.height:0;
      if(blocked||rise<a.handStart*(this.walking?.50:1)){
        this.forwardSince=null;this.walking=false;return;
      }
      this.forwardSince??=t;
      if(t-this.forwardSince<55)return;
      this.walking=true;
      out.forward=clamp(.62+(rise-a.handStart)*2.55,.52,1);
      out.run=b.left.y<b.ls.y+a.height*.18;
    }
    // Aiming is a relative wrist motion. Dropping the hand releases the
    // sight; bringing it back starts at the current bearing, without a snap.
    aim(rx,ry,enabled,dt,out){
      if(!enabled){this.aimPoint=null;return;}
      if(!this.aimPoint){this.aimPoint={x:rx,y:ry,sx:rx,sy:ry};return;}
      const a=this.aimPoint,k=1-Math.exp(-dt/39);
      a.sx+=(rx-a.sx)*k;a.sy+=(ry-a.sy)*k;
      const dx=a.sx-a.x,dy=a.sy-a.y;
      if(Math.abs(dx)>.024){out.yawStep+=dx*1.65;a.x=a.sx;}
      if(Math.abs(dy)>.026){out.pitchStep+=dy*.91;a.y=a.sy;}
    }
    controls(b,t,dt,phase){
      const a=this.base,h=a.height,out=idle(),fight=phase==="fight"||phase==="defence";
      const once=(id,on,duration=0)=>{
        if(!on){delete this.holds[id];delete this.fired[id];return false;}
        this.holds[id]??=t;
        if(t-this.holds[id]<duration||this.fired[id])return false;
        return this.fired[id]=true;
      };
      const l=b.left,r=b.right;
      const ly=l?(l.y-b.y)/h:Infinity,ry=r?(r.y-b.y)/h:Infinity;
      const lx=l?(b.ls.x-l.x)/h:0,rx=r?(r.x-b.rs.x)/h:0;
      const leftOut=lx>.61&&ly<.61,wide=leftOut&&rx>.61&&ry<.61;
      const overhead=ly<-.22&&ry<-.22;
      const crossed=l&&r&&ly<.77&&ry<.77&&l.x>b.x+.03*h&&r.x<b.x-.03*h;
      const lean=b.lean-a.lean+(this.full?.49*(b.hx-a.hx)/h:0);
      this.lean??=lean;
      this.lean+=(lean-this.lean)*(1-Math.exp(-dt/(Math.abs(lean-this.lean)>.12?35:85)));
      out.right=axis(this.lean,.086,this.lean<0?a.left:a.right);
      const lift=(a.hy-b.hy)/h;
      const rising=lift-this.previousRise;this.previousRise=lift;
      // A high hand at the end of a countdown or after a tracking gap
      // must never fire. Require a visible release before arming again.
      if(l&&ly>.68)this.armed=true;
      if(!l||(l.y-b.ls.y)/b.height>a.restLeft-a.handStart*.55)this.releaseLeft=false;
      if(fight){
        if(once("block",!!crossed,35)){out.event="reflect";this.wideUntil=0;}
        if(wide)this.wideUntil=t+800;
        if(this.wideUntil>t&&!crossed&&!wide&&l&&r&&Math.abs(l.x-r.x)<h*.72&&ly<.68&&ry<.68){
          out.event="power";this.wideUntil=0;
        }
        const dip=(a.y-b.y)/h;
        if(this.full&&once("jump",lift>.14&&dip>.09)&&rising>0)out.event||="jump";
        if(once("duck",dip<-.18&&(!this.full||lift<-.12),35))out.event||="roll";
        // Seated dodge is also available without moving the chair.
        if(once("dodge",leftOut&&!wide&&rx<.5,105))out.event||="roll";
        if(!l||crossed||overhead||leftOut||lx<-.44||out.event)this.armed=false;
        if(once("shot",this.armed&&ly<.41&&ly>-.31&&lx>=-.44&&lx<.43,48)){
          this.armed=false;
          if(phase!=="defence")out.event||="fire";
        }
      }else{
        const high=overhead&&!crossed;
        if(once("rewind",high,1000))out.event="rewind";
        if(high){
          out.note="倒帶 "+Math.min(100,Math.round((t-this.holds.rewind)/10))+"%";
          out.right=0;this.waitRelease=true;this.forwardSince=null;this.walking=false;this.aimPoint=null;this.walkUntil=0;
          return out;
        }
        if(this.waitRelease){
          if(ly>.64&&ry>.64){this.waitRelease=false;this.releaseLeft=true;}
          else{out.note="放低雙手";out.right=0;return out;}
        }
        if(leftOut){this.forwardSince=null;this.releaseLeft=true;}
        if(phase==="training"&&leftOut){out.orbit=true;out.turn=.9;}
        else if(once("use",leftOut,135))out.event="use";
      }
      if(!out.orbit)this.steer(b,dt,out);
      if(this.full){
        this.steps(b,t,out,!!(out.event||out.orbit||crossed||wide||leftOut||overhead));
      }else{
        // Reserve a lateral reach for interaction and a two-arm lift for
        // rewinding. Do not walk off a switch as these gestures begin.
        const blocked=fight||this.releaseLeft||leftOut||out.orbit||crossed||lx>.42||
          ly<-.21||ry<-.08||ly<.66&&ry<.56;
        this.handWalk(b,t,out,blocked);
      }
      this.aim(rx,ry,phase==="fight"&&r&&!crossed&&!wide&&!overhead&&ry<clamp(a.ry+.28,.53,.70),dt,out);
      if(crossed||wide){out.forward=0;out.note=crossed?"護罩":"收回雙手放技能";}
      if(out.orbit){out.forward=out.right=0;out.note="環顧 · 放低左手回位";}
      return out;
    }
  }
  // Reuse the destination already published on the game map. Leave actual
  // interaction and any optional vent permissions to the normal use action.
  function destination(game,top){
    if(game.near()||game.returnStation||(game.player.layer==="lift"&&game.liftY<top))return null;
    return game.player.layer==="ground"&&game.hasHold("crane")?"lift":game.goal();
  }
  globalThis.EchoMotion={Tracker,body,idle,actions,destination};
})();
