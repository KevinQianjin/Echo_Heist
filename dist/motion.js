/* Local body controls. Times are capture timestamps in ms, lengths are in
   calibrated torsos. No camera, DOM, game state or network in this module. */
(()=>{
  "use strict";
  const clamp=(x,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,x));
  const axis=(v,dead,range)=>Math.sign(v)*clamp((Math.abs(v)-dead)/(range-dead),0,1);
  const idle=()=>({right:0,forward:0,turn:0,tilt:0,run:false,orbit:false,event:"",note:""});
  const phases=["自然坐好或站好，雙手放低","向左傾一點","向右傾一點","回到中間，右手抬至胸前","雙手放低，準備出發"];
  const hold=[2000,280,280,580,600];
  const actions={fire:"發球",use:"互動",rewind:"倒帶",roll:"翻滾",reflect:"反彈",jump:"跳躍",power:"能量技能"};
  function body(points,aspect,full){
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
    if(full&&(!lk||!rk||!la||!ra))return null;
    return {x,y,hx,hy,span,height,lean:(x-hx)/height+.7*(b.y-a.y)/span,
      left:joint(15,.35),right:joint(16,.35),rs:b,ls:a,
      stride:full?(.66*(lk.y-rk.y)+.34*(la.y-ra.y))/height:0};
  }
  class Tracker {
    constructor(mode="upper"){
      this.full=mode==="full";this.step=0;this.base=null;
      this.last=-Infinity;this.clearHold();this.reset();
    }
    get ready(){return this.step===phases.length;}
    clearHold(){this.since=null;this.anchor=null;this.count=0;}
    reset(){
      this.phase="";this.filter={};this.holds={};this.fired={};this.armed=false;
      this.stepSide=0;this.walkUntil=0;this.prevStep=-Infinity;this.sprint=false;
      this.aiming=false;this.waitRelease=false;this.releaseLeft=false;this.forwardSince=null;this.wideUntil=0;this.previousRise=0;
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
        const v={...b,rx,ry};
        if(this.anchor&&((!s&&(Math.abs(v.x-this.anchor.x)>.12*h||Math.abs(lean-this.anchor.lean)>.1))||
          (s===3&&Math.hypot(rx-this.anchor.rx,ry-this.anchor.ry)>.18)))this.clearHold();
        if(this.since===null){this.since=t;this.anchor=v;this.sum={};}
        this.count++;
        for(const k of ["x","hx","y","hy","height","lean","stride","rx","ry"])
          this.sum[k]=(this.sum[k]||0)+v[k];
        if(t-this.since>=hold[s]&&this.count>=3){
          const avg=k=>this.sum[k]/this.count;
          if(s===0)this.base=Object.fromEntries(Object.keys(this.sum).map(k=>[k,avg(k)]));
          if(s===1||s===2)this.base[s===1?"left":"right"]=clamp(Math.abs(avg("lean")-this.base.lean),.22,.52);
          if(s===3){this.base.rx=avg("rx");this.base.ry=avg("ry");}
          this.step++;this.clearHold();
        }
      }
      return {step:this.step,text:phases[this.step]||"校準完成",progress:this.ready?1:
        (this.step+(this.since===null?0:(t-this.since)/hold[this.step]))/phases.length};
    }
    sample(points,aspect,t,phase="idle"){
      if(t-this.last>320){this.clearHold();this.reset();}
      const dt=clamp(t-this.last,1,110);this.last=t;
      const b=body(points,aspect,this.full);
      if(!b){
        this.clearHold();this.reset();
        return {seen:false,controls:idle(),text:this.full?"請正對鏡頭，讓肩膀至腳踝入鏡":"請正對鏡頭，讓兩肩和腰部入鏡",progress:this.step/phases.length};
      }
      if(!this.ready)return {seen:true,controls:idle(),...this.calibrate(b,t)};
      if(phase!==this.phase){
        const leavingFight=this.phase==="fight"||this.phase==="defence";
        this.reset();this.phase=phase;this.releaseLeft=leavingFight;
      }
      if(phase==="idle")return {seen:true,controls:idle()};
      return {seen:true,controls:this.controls(b,t,dt,phase)};
    }
    controls(b,t,dt,phase){
      const a=this.base,h=a.height,out=idle(),fight=phase==="fight"||phase==="defence";
      const smooth=(id,v)=>{
        const prev=this.filter[id]??v;
        return this.filter[id]=prev+(v-prev)*(1-Math.exp(-dt/(Math.abs(v-prev)>.12?35:85)));
      };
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
      const lean=smooth("lean",b.lean-a.lean+(this.full?.49*(b.hx-a.hx)/h:0));
      out.right=axis(lean,.086,lean<0?a.left:a.right);
      const lift=(a.hy-b.hy)/h;
      const rising=lift-this.previousRise;this.previousRise=lift;
      // A high hand at the end of a countdown or after a tracking gap
      // must never fire. Require a visible release before arming again.
      if(l&&ly>.68)this.armed=true;
      if(ly>.68)this.releaseLeft=false;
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
          out.right=0;this.waitRelease=true;this.forwardSince=null;this.aiming=false;this.walkUntil=0;
          return out;
        }
        if(this.waitRelease){
          if(ly>.67&&ry>.67)this.waitRelease=false;
          else{out.note="放低雙手";out.right=0;return out;}
        }
        if(leftOut){this.forwardSince=null;this.releaseLeft=true;}
        if(phase==="training"&&leftOut){out.orbit=true;out.turn=.9;}
        else if(once("use",leftOut,135))out.event="use";
      }
      if(this.full){
        const stride=b.stride-a.stride;
        const side=Math.abs(stride)>.127?Math.sign(stride):0;
        if(side&&side!==this.stepSide&&t-this.prevStep>138){
          const interval=t-this.prevStep;this.sprint=interval<353;
          this.walkUntil=t+clamp(interval*1.16,290,495);this.prevStep=t;this.stepSide=side;
        }
        if(!side&&t-this.prevStep>740)this.stepSide=0;
        if(t<this.walkUntil&&!out.event&&!out.orbit&&!crossed){out.forward=1;out.run=this.sprint;}
      }else if(!fight&&!this.releaseLeft&&!leftOut&&!out.orbit&&ly<.58&&ly>-.21&&ry>-.22){
        this.forwardSince??=t;
        if(t-this.forwardSince>=125){out.forward=1;out.run=ly<.18;}
      }else this.forwardSince=null;
      if(!r||crossed||wide||overhead||out.orbit||ry>.78){
        this.aiming=false;delete this.filter.rx;delete this.filter.ry;
      }else{
        if(ry<=a.ry+.13)this.aiming=true;
        if(this.aiming){
          const gain=fight?.7:1;
          out.turn=gain*axis(smooth("rx",rx-a.rx),.085,.59);
          out.tilt=gain*axis(smooth("ry",ry-a.ry),.089,.47);
        }
      }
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
