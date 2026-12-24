/* Render the relay from the simulation clock. No frame writes to a recorded pose. */
(()=>{
  "use strict";
  const T=THREE,V=T.Vector3,{clamp}=EchoSim;
  const vector=p=>new V(p.x,p.y,p.z);
  const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
  // Keep the supporting foot planted while the other foot catches up to the torso.
  // Yaws are relative to the shoulders so the pose never affects the collision hull.
  class TurnSteps {
    reset(yaw){
      this.yaw=yaw;this.hip=0;this.active=null;
      this.left={yaw:0,lift:0};this.right={yaw:0,lift:0};
    }
    update(p,dt){
      if(this.yaw==null||p.roll||p.air>.01){this.reset(p.angle);return;}
      const change=wrap(p.angle-this.yaw);
      this.yaw=p.angle;
      this.hip=clamp((this.hip-change)*Math.exp(-dt*7),-.46,.46);
      const a=this.left,b=this.right;
      if(p.walking){
        this.active=null;
        a.yaw=b.yaw=this.hip;a.lift=b.lift=0;
      }else{
        a.yaw=clamp(a.yaw-change,-.96,.96);
        b.yaw=clamp(b.yaw-change,-.96,.96);
        if(!this.active){
          const range=Math.max(Math.abs(a.yaw),Math.abs(b.yaw));
          if(range>.24){
            this.active=Math.abs(a.yaw)===Math.abs(b.yaw)?(change>0?a:b):Math.abs(a.yaw)>Math.abs(b.yaw)?a:b;
            this.progress=0;
            this.height=clamp(range*1.8,.54,1);
          }else{
            a.yaw*=Math.exp(-dt*10);b.yaw*=Math.exp(-dt*10);
          }
        }
        if(this.active){
          const foot=this.active,t=this.progress,u=Math.min(1,t+dt/.155);
          const remaining=v=>(1-v)*(1-v)*(1+2*v);
          foot.yaw*=remaining(u)/remaining(t);
          foot.lift=this.height*Math.sin(Math.PI*u);
          this.progress=u;
          if(u===1){foot.lift=0;this.active=null;}
        }
      }
      if(this.active||Math.abs(this.hip)+Math.abs(a.yaw)+Math.abs(b.yaw)>.002){
        p.pivot={hip:this.hip,left:{...a},right:{...b},lean:.059*(a.lift-b.lift)-.042*this.hip};
      }
    }
  }
  EchoPort.TurnSteps=TurnSteps;
  EchoPort.relay=(kit,root,makePlayer,effects)=>{
    const {mat,obj,box,beam}=kit,rigs=[makePlayer()],cores=[];
    const mint=mat(0x65ffe4,true),violet=mat(0xd1a1ff,true),unlit=mat(0x264662);
    const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
    const cables=[];
    // Two physical runs of lamps connect the receiver sockets to the lift and exit.
    function link(key,start,end){
      beam(...start,...end,.038,unlit,root,true);
      const from=new V(...start),to=new V(...end);
      for(let i=0;i<8;i++){
        const pos=from.clone().lerp(to,(i+.5)/8);
        const bulb=obj(new T.OctahedronGeometry(.064),unlit,pos.x,pos.y,pos.z,root);
        bulb.castShadow=false;cables.push({key,bulb,delay:i*.045});
      }
    }
    if(kit.level.car)link("gold",[-5.68,1.27,-3.17],[-2.75,.18,-1.30]);
    if(kit.level.car)link("violet",[-3.52,1.40,1.08],[-3.12,.14,2.16]);
    if(kit.level.car)link("blue",[8.2,2.21,.42],[10.87,3.59,1.02]);
    function ghosts(g,actor,i,tape,visible){
      if(!tape?.pickedAt&&!cores[i])return;
      const gem=cores[i]??=obj(new T.OctahedronGeometry(.207),violet,0,0,0,root);
      gem.visible=visible&&actor.held;
      if(gem.visible){
        const p=actor.player;
        gem.position.set(p.x-.49*Math.sin(p.angle),p.y+1.15,p.z-.49*Math.cos(p.angle));
        gem.rotation.y=g.time*2;gem.scale.y=1.28;
      }
    }
    const steps=new TurnSteps();
    let run=null,lastClock=0,headPitch=0,wrist=0,aimPitch=.06;
    function draw(g,camera,first,held,aim,clock=g.time,orbit=null){
      const now=g.time,actors=[],orbs=[],sparks=[];
      const fighting=g.yard.running&&g.status==="playing";
      const behind=!first&&camera.isPerspectiveCamera;
      const dt=clamp(clock-lastClock,0,.1);
      if(run!==g.frames||clock<lastClock||!behind&&steps.yaw!=null){
        headPitch=wrist=0;aimPitch=.06;steps.reset(null);
      }
      run=g.frames;lastClock=clock;
      for(const {key,bulb,delay} of cables){
        const age=now-g.lit[key]-delay;
        bulb.material=age>=0?mint:unlit;
        bulb.scale.setScalar(age>=0&&age<.24?1.7:1);
      }
      for(let i=0;i<3;i++){
        const tape=g.tapes[i-1];
        if(i&&!tape){
          if(rigs[i])rigs[i].root.visible=false;
          if(cores[i])cores[i].visible=false;
          continue;
        }
        const p={...(i?EchoSim.readTape(tape,now):g.player)};
        p.y+=p.air||0;
        const shots=i?tape.shots:g.shots,echo=i>0;
        const carrying=echo?tape.pickedAt!=null&&now>=tape.pickedAt&&now<(tape.dockAt??Infinity)&&!g.gatePowered():held;
        const visible=!echo||!first||Math.hypot(p.x-g.player.x,p.y-g.player.y,p.z-g.player.z)>.64;
        const last=shots?.findLast(s=>s.at<=now+1e-7),age=last?now-last.at:Infinity;
        const focus=!fighting?null:age<.14?last.end:!echo?(aim?.point||g.yard.pick(g)):null;
        let tilt=.06;
        if(focus){
          const dx=focus.x-p.x,dz=focus.z-p.z;
          p.angle=Math.atan2(dx,dz);
          tilt=-Math.atan2(focus.y-p.y-1.39,Math.max(1,Math.hypot(dx,dz)));
        }else if(p.x===g.frames[0].x&&p.z===g.frames[0].z&&!p.walking)p.angle=Math.PI-FollowCamera.heading(g.level.id);
        // The same heading drives the camera, walking basis and planted turn.
        // Fine aiming only bends the wrists. Never feed a projected cursor back into yaw.
        let twist=0;
        if(!echo&&behind){
          const m=camera.matrixWorld.elements;
          const facing=orbit?wrap(Math.PI-orbit.yaw):Math.atan2(-m[8],-m[10]);
          if(!orbit){
            wrist=focus?clamp(wrap(p.angle-facing),-1.2,1.2):0;
            aimPitch=tilt;
            const pitch=fighting&&aim?.cursor?-.31*aim.cursor.y:clamp(Math.asin(clamp(m[9],-1,1))-.22,-.32,.42);
            headPitch+=(pitch-headPitch)*(1-Math.exp(-dt*16));
          }
          twist=wrist;tilt=aimPitch;
          p.angle=facing;p.lookYaw=0;p.lookPitch=headPitch;
          p.rollAngle=g.yard.rollAngle;
          if(!still)steps.update(p,dt);
          const prev=g.frames.at(-2);
          if(p.walking&&prev){
            const delta=Math.atan2(p.x-prev.x,p.z-prev.z)-facing;
            p.forward=Math.cos(delta);p.strafe=Math.sin(delta);
          }
        }
        const ready=still?1:clamp(g.yard.elapsed/.29,0,1);
        if(!echo){
          p.reversing=g.status==="rewinding";
          p.reflect=fighting&&g.yard.until?.reflect>now;
          const sinceClear=now-g.yard.clearedAt;
          if(g.yard.done&&sinceClear>=0&&sinceClear<1.58&&!p.walking)p.signature=sinceClear;
        }
        const state={player:p,twist,raise:ready*ready*(3-2*ready),cursor:echo?null:aim?.cursor,first:first&&!echo,held:carrying,nailong:true,
          kick:Math.max(0,1-age*7),tilt,zoom:0,heat:echo?0:g.burst/3,
          recharge:!echo&&g.hot?g.recovery:0,rechargeTime:last?.cooldown,motion:still?0:.64,stride:now*11.5,
          hit:last?.hit&&now>last.land?Math.max(0,.33-now+last.land):0,
          trick:echo?0:Math.max(0,g.cheerUntil-now||0)};
        if(!still&&!fighting&&!state.trick){
          const u=g.yard.done?clamp((now-g.yard.clearedAt)/.82,0,1):0;
          const cheer=Math.sin(u*Math.PI);
          p.flair={phase:state.stride,roll:(p.pivot?.lean||0)+.13*cheer,turn:.17*Math.sin(2*u*Math.PI),
            lean:0,bounce:.17*cheer,squeeze:.055*cheer,squint:cheer};
        }
        actors[i]=state;
        if(echo)ghosts(g,state,i,tape,visible);
        if(fighting&&visible&&(!echo||shots?.length)&&!rigs[i])rigs[i]=makePlayer(true);
        const rig=rigs[i];
        if(rig){
          rig.root.visible=visible&&(fighting||!!state.trick)&&(echo||!g.ventTime)&&(!echo||shots?.length>0);
          if(rig.root.visible){
            rig.draw(state,now,camera);
            if(!state.first&&p.roll)rig.root.visible=false;
          }
        }
        if(!fighting)continue;
        for(const s of shots||[]){
          if(now<s.at||now>=s.land+.35)continue;
          const end=vector(s.end);
          if(s.id==="yard"&&!echo&&s.hit&&s.wave===g.yard.wave&&g.yard.bots[s.foe]&&now<s.land)end.copy(g.yard.bots[s.foe]);
          if(now>=s.land){sparks.push({p:end,age:now-s.land,mine:s.hit});continue;}
          const phase=(now-s.at)/(s.land-s.at);
          const origin=vector(s.from);origin.y+=1.39;
          const from=origin.clone().lerp(end,.14);
          if(state.tip&&phase<.34)from.lerp(state.tip,1-phase/.34);
          const pos=from.clone().lerp(end,phase);
          pos.y+=.115*Math.sin(Math.PI*phase);
          orbs.push({p:pos,v:end.sub(from),mine:true,echo});
        }
      }
      effects({orbs,sparks},now,camera);
      return actors;
    }
    return {root,draw};
  };
})();
