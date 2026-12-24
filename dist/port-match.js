/* A separate, fixed-step light tag round. Never mutate the transfer mission or its recordings. */
(()=>{
  "use strict";
  const T=THREE,V=T.Vector3,{clamp}=EchoSim,life=30,step=1/90,danceDuration=1.26;
  const forward=(yaw,tilt=0)=>new V(Math.sin(yaw)*Math.cos(tilt),-Math.sin(tilt),-Math.cos(yaw)*Math.cos(tilt));
  const inside=(x,z,[a,b,c,d],margin=0)=>x>=a-margin&&x<=b+margin&&z>=c-margin&&z<=d+margin;
  const boxes=[
    [-6.58,-5.35,-1.56,-.42,1.84],[-4.98,-3.76,3.26,4.32,1.46],
    [.76,1.99,1.32,2.42,1.67],[6.65,7.88,-2.06,-.95,1.84]
  ];
  class Match{
    constructor(level,sound=()=>{},avatar="courier"){
      this.level=level;this.sound=sound;this.isPort=true;this.nailong=["nailong","mint","courier"].includes(avatar);
      this.camera=new T.PerspectiveCamera(64,1,.055,105);
      this.cover=boxes.map(([a,b,c,d,h])=>[a,b,c,d,h]);
      this.solids=[...level.blocks.map(r=>[...r,1.42]),...this.cover,
        [-6.13,-4.48,1.59,1.87,.92],[7.36,9.06,-1.16,-.74,.75],[-8,-7.2,-3.51,-3.14,.78]
      ].map(([a,b,c,d,h])=>{
        const y=a>0?2:0;
        return new T.Box3(new V(a,y,c),new V(b,y+h,d));
      });
      this.cursor=new T.Vector2();this.w=1080;this.h=620;this.motion=.45;this.first=false;
      this.reset();
    }
    reset(){
      this.status="ready";this.time=0;this.round=1;this.elapsed=0;
      this.player=Object.assign(new V(-8.56,0,2.85),{walking:false,angle:0});
      this.yaw=1.08;this.tilt=-.006;this.orbit=null;this.panX=this.panY=0;this.twist=0;this.stride=0;this.zoom=0;
      this.nextStep=0;this.playerScore=0;this.botScore=0;this.trick=0;
      this.lastBall=-10;this.burst=0;this.held=false;this.heat=0;this.recharge=0;this.kick=0;this.delay=0;this.hit=0;this.shield=0;this.side=0;
      this.orbs=[];this.sparks=[];this.tip=null;
      this.bots=[[-3.69,1.55,.24],[.38,3.84,-1.1],[5.5,4.05,.75]].map(([x,y,z],i)=>({
        p:new V(x,y,z),v:new V(),tag:0,dash:0,turn:1,charge:0,i,active:i!==2
      }));
      this.nextPass=1.15;this.turn=0;this.onTarget=false;
      this.placeCamera();
    }
    play(){
      if(this.status==="over")this.reset();
      if(this.status==="playing")return;
      if(this.status==="ready"){this.trick=0;this.tip=null;}
      this.status="playing";this.placeCamera();this.sound("lock");
    }
    cheer(){
      if(!this.nailong||this.trick>0||this.status==="paused")return;
      this.trick=danceDuration;this.sound("nailong");
    }
    pause(){if(this.status==="playing")this.status="paused";}
    switchView(){
      this.first=!this.first;this.tip=null;this.placeCamera();
    }
    height(x){const [a,b]=this.level.car;return this.level.upper*clamp((x-a)/(b-a),0,1);}
    walkable(x,z){
      const lane=inside(x,z,this.level.car,.28)||inside(x,z,this.level.bridges[1],.28);
      if(!lane&&!this.level.platforms.some(r=>inside(x,z,r,-.26)))return false;
      if((x<-.16&&x> -3.4&&Math.abs(z)>.92)||(x>9.65&&x<12.22&&Math.abs(z)>.67))return false;
      return !this.solids.some(b=>x>b.min.x-.22&&x<b.max.x+.22&&z>b.min.z-.22&&z<b.max.z+.22);
    }
    // Check the segment, so a fast orb can't skip a narrow obstacle on a slow display.
    blocked(a,b,pad=0){
      const d=b.clone().sub(a),length=d.length();
      if(!length)return false;
      const ray=new T.Ray(a,d.normalize()),hit=new V();
      return this.solids.some(box=>{
        const bounds=pad?box.clone().expandByScalar(pad):box;
        return bounds.containsPoint(a)||(ray.intersectBox(bounds,hit)&&a.distanceTo(hit)<=length);
      });
    }
    placeCamera(){
      const cam=this.camera,p=this.player,first=this.first,zoom=this.zoom,aspect=this.w/this.h;
      const yaw=this.yaw+(this.orbit?.side||0),tilt=this.tilt+(this.orbit?.pitch||0);
      const dir=forward(yaw,tilt),right=forward(yaw+Math.PI/2);
      const bob=p.walking?Math.sin(this.stride*2)*.023*this.motion:0;
      const eye=p.clone();eye.y+=1.54+bob;
      const focus=eye.clone().addScaledVector(dir,6);
      cam.aspect=aspect;cam.fov=(first?70:62)+(aspect<1?12:0)-zoom*17;
      cam.updateProjectionMatrix();
      cam.position.copy(eye);
      if(!first&&this.status==="ready"){
        // Three-quarter introduction: show the chosen character and both hands before the clock starts.
        const size=aspect<1?1.31:1.28;
        cam.position.addScaledVector(right,1.50*size).addScaledVector(dir,1.39*size);
        cam.position.y=1.32;
        focus.copy(eye).addScaledVector(dir,.46);focus.y=aspect<1?.87:1.01;
      }else if(!first){
        const offset=dir.clone().multiplyScalar(-((aspect<1?3.73:3.32)-zoom*.86));
        offset.addScaledVector(right,Math.min(1.38,aspect*1.62)*(1-zoom*.20));
        offset.y+=.40;
        // Slide the lens forward rather than looking through a crate behind the avatar.
        let factor=1;
        const probe=new V();
        while(factor>.22){
          probe.copy(eye).addScaledVector(offset,factor);
          if(!this.blocked(eye,probe,.08)&&probe.y>this.height(probe.x)+.26)break;
          factor-=.09;
        }
        cam.position.addScaledVector(offset,factor);
        // The depot perimeter has two low rails. When looking up from behind
        // the player the shoulder lens must clear the top bar as well as the floor.
        const rail=cam.position.x< -10.03||cam.position.x>16.01||Math.abs(cam.position.z)>4.49;
        cam.position.y=Math.max(cam.position.y,this.height(cam.position.x)+(rail?1.09:.31));
      }
      cam.lookAt(focus);cam.updateMatrixWorld();
      this.eye=eye;this.forward=dir;this.right=right;
      this.updateAim();
    }
    aimAt(u,v){
      this.cursor.set(clamp(u,0,1)*2-1,1-clamp(v,0,1)*2);
      this.updateAim();
    }
    updateAim(){
      const {camera,player,cursor,eye}=this;
      // A camera ray goes through the free cursor even on a zoomed or offset lens.
      this.viewDirection=new V(cursor.x,cursor.y,.5).unproject(camera).sub(camera.position).normalize();
      player.angle=Math.PI-this.yaw;
      if(this.orbit)return;
      if(this.status==="playing"&&!this.first){
        const focus=camera.position.clone().addScaledVector(this.viewDirection,8).sub(eye);
        const offset=Math.atan2(focus.x,focus.z)-player.angle;
        this.twist=clamp(Math.atan2(Math.sin(offset),Math.cos(offset)),-1.18,1.18);
        this.aimTilt=-Math.atan2(focus.y,Math.hypot(focus.x,focus.z));
      }else{this.twist=0;this.aimTilt=null;}
    }
    beginOrbit(){
      this.panX=this.panY=0;
      this.orbit??={side:0,pitch:0};
      this.orbit.held=true;
    }
    endOrbit(){
      const o=this.orbit;
      if(!o?.held)return;
      if(!o.side&&!o.pitch){this.orbit=null;return;}
      Object.assign(o,{held:false,t:0,x:o.side,y:o.pitch});
    }
    steer(dt){
      const o=this.orbit;
      if(o&&!o.held){
        o.t=Math.min(1,o.t+dt/.33);
        const k=1-o.t*o.t*(3-2*o.t);
        o.side=o.x*k;o.pitch=o.y*k;
        if(o.t===1)this.orbit=null;
      }else if(!o){
        const k=1-Math.exp(-24*dt);
        this.yaw+=this.panX*k;
        this.tilt=clamp(this.tilt+this.panY*k,-.84,.92);
        this.panX*=1-k;this.panY*=1-k;
      }
    }
    look(dx,dy){
      if(this.orbit){
        if(!this.orbit.held)return;
        const side=this.orbit.side+dx;
        this.orbit.side=Math.atan2(Math.sin(side),Math.cos(side));
        this.orbit.pitch=clamp(this.orbit.pitch+dy,-.84-this.tilt,.92-this.tilt);
        this.placeCamera();return;
      }
      this.yaw+=dx*(1-this.zoom*.42);
      this.tilt=clamp(this.tilt+dy*(1-this.zoom*.42),-.84,.92);
      this.placeCamera();
    }
    move(dt,input){
      const p=this.player,dx=input.x||0,dz=input.z||0;
      const running=input.run&&!input.aim,stepSize=(running?5.45:input.aim?2.27:3.48)*dt;
      const d=forward(this.yaw).multiplyScalar(dz).addScaledVector(forward(this.yaw+Math.PI/2),dx);
      d.multiplyScalar(stepSize/Math.max(1,d.length()));
      const x=p.x,z=p.z;
      if(this.walkable(x+d.x,z))p.x+=d.x;
      if(this.walkable(p.x,z+d.z))p.z+=d.z;
      p.y=this.height(p.x);
      const amount=Math.hypot(p.x-x,p.z-z);p.walking=amount>.00001;
      if(p.walking){
        const delta=Math.atan2(p.x-x,p.z-z)-(Math.PI-this.yaw);
        p.forward=Math.cos(delta);p.strafe=Math.sin(delta);
        this.stride+=amount*3.25;this.nextStep-=amount;
        if(this.nextStep<=0){
          this.nextStep=1.14;this.sound(this.level.bridges.some(r=>inside(p.x,p.z,r))?"grateStep":"deckStep");
        }
      }
    }
    pop(p,mine){
      this.sparks.push({p:p.clone(),age:0,mine});
    }
    pick(){
      const origin=this.camera.position,axis=this.viewDirection;
      let best=null,dist=Infinity;
      const check=(item,radius)=>{
        const delta=item.p.clone().sub(origin),t=delta.dot(axis);
        if(t<.05||t>=dist)return;
        const gap=delta.addScaledVector(axis,-t).length();
        if(gap>radius+t*.018||this.blocked(origin,item.p))return;
        best=item;dist=t;
      };
      for(const b of this.bots)if(b.active&&b.tag<=0)check(b,.61);
      for(const o of this.orbs)if(!o.mine)check(o,.32);
      this.onTarget=!!best;
      return best;
    }
    pulse(){
      if(this.status!=="playing"||this.orbit||this.delay>0||this.recharge>0)return;
      const target=this.pick(),origin=this.camera.position;
      const start=this.tip?.clone()||this.eye.clone().addScaledVector(this.forward,.42);
      const end=target?target.p.clone():origin.clone().addScaledVector(this.viewDirection,27);
      if(target)end.addScaledVector(target.v,Math.min(.28,start.distanceTo(end)/26));
      const v=end.sub(start).normalize().multiplyScalar(26);
      this.burst=this.time-this.lastBall>=1-1e-7?1:this.burst+1;this.lastBall=this.time;
      this.kick=1;this.delay=.5;this.heat=this.burst/3;
      if(this.heat>=1){this.heat=1;this.recharge=1.5;}
      this.sound("portPulse");
      if(this.blocked(this.eye,start)){this.pop(this.eye,true);return;}
      this.orbs.push({p:start,v,mine:true,age:0});
    }
    pan(p){
      const d=p.clone().sub(this.eye).normalize();return clamp(d.dot(this.right),-1,1);
    }
    updateBots(dt){
      const t=this.time,p=this.player;
      if(t>12&&!this.bots[2].active){
        this.bots[2].active=true;
        this.sound("relay",this.pan(this.bots[2].p));
      }
      for(const b of this.bots){
        if(!b.active)continue;
        const i=b.i;
        b.tag=Math.max(0,b.tag-dt);b.dash=Math.max(0,b.dash-dt);
        if(!b.dash&&!b.charge&&!b.tag&&this.orbs.some(o=>o.mine&&o.p.distanceToSquared(b.p)<12)){
          b.dash=.57;b.turn*=-1;
        }
        const sign=p.x>4?-1:1;
        // Open in front of the player, then trade lanes as the team grows.
        const spread=clamp((t-1.2)/3.1,0,1),phase=t*.74+i*Math.PI*2/3;
        const lane=clamp(p.x+sign*(4.9+i*2.6+spread*1.65*Math.sin(phase)),-9,9);
        const x=lane+1.06*Math.sin(t*.87+i*2.5);
        const z=(i===0?-.31:i===1?-1.58:1.91)+1.39*Math.sin(t*1.22+i*3.8)+spread*2.5*Math.cos(phase);
        const dest=new V(x,0,z);
        if(b.dash)dest.z+=b.turn*1.65;
        dest.z=clamp(dest.z,-3.63,3.63);
        const floor=this.height(b.p.x);
        dest.y=Math.max(floor,p.y)+1.62+.44*Math.sin(t*1.75+i*2)+.17*i+spread*(.67+.52*Math.sin(phase*2));
        // Rise past stacked cargo, with short lateral bursts between scoring passes.
        if(this.blocked(b.p,this.eye)||this.blocked(b.p,dest,.33))dest.y+=1.28;
        const speed=b.charge?.65:b.dash?4.35:3.27;
        const vel=dest.sub(b.p).multiplyScalar(b.dash?4:1.63).clampLength(0,speed);
        b.v.lerp(vel,1-Math.exp(-dt*6));b.p.addScaledVector(b.v,dt);
        b.p.y=Math.max(b.p.y,this.height(b.p.x)+1.1);
        if(b.charge){
          b.charge-=dt;
          if(b.charge<=0){
            b.charge=0;
            if(b.tag>0)continue;
            const v=this.eye.clone().sub(b.p).normalize().multiplyScalar(4.25+t*.051);
            this.orbs.push({mine:false,p:b.p.clone(),v,age:0});
            this.sound("toss",this.pan(b.p));
          }
        }
      }
      if(t>=this.nextPass){
        const pool=this.bots.filter(b=>b.active&&!b.charge&&!b.tag&&!this.blocked(b.p,this.eye));
        const b=pool.length?pool[this.turn%pool.length]:null;
        if(b){b.charge=.65;this.sound("windup",this.pan(b.p));this.turn++;}
        this.nextPass=t+(b?1.62-.026*t:.24);
      }
    }
    updateOrbs(dt){
      for(const o of this.orbs){
        const prev=o.p.clone();o.age+=dt;o.p.addScaledVector(o.v,dt);
        const {x,y,z}=o.p;
        if(o.age>4||Math.abs(x)>17||Math.abs(z)>11||y>13||y< -1.5){o.gone=true;continue;}
        if(this.blocked(prev,o.p)||y<=this.height(x)+.03&&[...this.level.platforms,...this.level.bridges].some(r=>inside(x,z,r))){
          this.pop(o.p,o.mine);o.gone=true;
        }
      }
      for(const o of this.orbs){
        if(o.gone||!o.mine)continue;
        const other=this.orbs.find(a=>!a.mine&&!a.gone&&o.p.distanceToSquared(a.p)<.22);
        const bot=this.bots.find(b=>b.active&&b.p.distanceToSquared(o.p)<.49);
        if(!bot&&!other)continue;
        o.gone=true;this.pop(o.p,true);
        if(other)other.gone=true;
        else{
          if(bot.tag)continue;
          bot.tag=1.22;bot.charge=0;bot.dash=.54;bot.turn*=-1;
        }
        this.playerScore++;this.hit=.33;this.sound("sparkle",this.pan(o.p));
      }
      for(const o of this.orbs){
        if(o.gone||o.mine)continue;
        const y=clamp(o.p.y,this.player.y+.36,this.player.y+1.59);
        if(Math.hypot(o.p.x-this.player.x,o.p.y-y,o.p.z-this.player.z)>.54)continue;
        o.gone=true;this.pop(o.p,false);
        if(!this.shield){
          this.botScore++;this.shield=.87;this.side=this.pan(o.p);
          this.sound("shield",this.side);
        }
      }
      this.orbs=this.orbs.filter(o=>!o.gone);
      for(const s of this.sparks)s.age+=dt;
      this.sparks=this.sparks.filter(s=>s.age<.35);
    }
    tick(dt,input){
      this.time+=dt;
      this.trick=Math.max(0,this.trick-dt);
      this.zoom+=(Number(!!input.aim)-this.zoom)*(1-Math.exp(-dt*16));
      this.delay=this.delay<=dt+1e-7?0:this.delay-dt;this.kick=Math.max(0,this.kick-dt*6.9);
      this.hit=Math.max(0,this.hit-dt);this.shield=Math.max(0,this.shield-dt);
      if(this.recharge){
        this.recharge=this.recharge<=dt+1e-7?0:this.recharge-dt;
        this.heat=this.recharge/1.5;
        if(!this.recharge)this.sound("charge");
      }else if(this.time-this.lastBall>=1)this.heat=0;
      this.steer(dt);this.move(dt,input);this.placeCamera();this.updateBots(dt);
      if(input.fire&&!this.held)this.pulse();
      this.held=!!input.fire;
      this.updateOrbs(dt);
      if(this.time>=life-1e-7){
        this.status="over";this.time=life;this.player.walking=false;
        const won=this.playerScore>this.botScore;
        this.sound(won?"win":"lock");
        if(won&&this.nailong)this.trick=danceDuration;
      }
    }
    advance(delta,input={}){
      if(this.status==="ready"||this.status==="over")this.trick=Math.max(0,this.trick-delta);
      if(this.status!=="playing")return;
      this.elapsed+=delta;
      while(this.elapsed+1e-10>=step&&this.status==="playing"){
        this.elapsed-=step;this.tick(step,input);
      }
    }
  }
  globalThis.EchoPort={Match,life,danceDuration};
})();
