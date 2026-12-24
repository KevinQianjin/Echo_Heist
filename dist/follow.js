/* The operative and the chase lens share one filtered heading. A held orbit offsets only the lens. */
(() => {
  "use strict";
  const {clamp}=EchoSim;
  const T=THREE;
  const bearings=[0,-.13,.90,.89,1.02,.84,1.33,.89,1.28,1.44,1.43,1.47,1.45];
  const portrait=[0,-.58,.46,.36,1.06,.39,.74,.46,1.22,1.22,1.22,1.22,1.22];
  const home=.89,chaseTilt=.185;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const course=(g,first)=>g.released?1.38:g.hasOperator?1.47:first?.48:.32;
  class FollowCamera {
    static objective(game){
      const {level:l,phase,player}=game;
      if(game.returnStation)return game.returnStation;
      if(l.id===1){
        if(game.ventUsed)return "core";
        if(game.goal()!=="crane"&&player.layer==="ground")return "lift";
        if(game.lockStart!=null&&game.doorWait>0&&player.layer==="upper")return "lift";
      }
      if(l.id===4)return !game.hasOtherRole("c")?"c":!game.hasOtherRole("b")?(phase?"b":"a"):"goal";
      if(l.id===5||l.id===6)return game.nextStation;
      return game.goal();
    }
    static heading(id){return bearings[id]??home;}
    constructor(){
      this.camera=new T.PerspectiveCamera(56,1,.10,105);
      this.anchor=new T.Vector3();
      this.target=new T.Vector3();
      this.probe=new T.Vector3();
      this.sight=new T.Ray();this.hit=new T.Vector3();
      this.bounds=[];
      this.reduced=globalThis.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
      this.reset();
    }
    setWalls(fixed,level=0){
      this.bounds=[];
      this.cutouts=[];
      fixed.updateMatrixWorld(true);
      fixed.traverse(o=>{
        if(!o.isMesh||o.userData.foliage)return;
        const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
        const b=g.boundingBox.clone().applyMatrix4(o.matrixWorld);
        // The longest campus boom is 5.5 m. Distant trees and the bay
        // cannot reach it, so keep their materials batched with the scenery.
        if(level>=8&&(b.min.x>17||b.max.x< -17||b.min.z>12||b.max.z< -12))return;
        const gantry=level===1&&b.min.y>4.31&&b.min.x<1.8&&b.max.x>-3.5&&b.max.z>-.92&&b.min.z<2.3;
        if(!gantry&&(b.max.y<=1.1||b.max.y-b.min.y<=.13))return;
        // Give each large foreground piece its own material before static batching.
        const broad=b.max.y-b.min.y>.45&&b.max.x-b.min.x+b.max.z-b.min.z>.86;
        if(level&&(gantry||broad)&&o.material&&!o.material.transparent&&!Array.isArray(o.material)){
          o.material=o.material.clone();b.piece=o;b.gantry=gantry;
          this.cutouts.push(b);
        }
        this.bounds.push(b.expandByScalar(.14));
      });
    }
    fade(box,on){
      const o=box.piece;
      if(!o||!!o.userData.faded===on)return;
      o.userData.faded=on;
      Object.assign(o.material,{transparent:on,opacity:on?(box.gantry?.061:.17):1,depthWrite:!on});
      o.material.needsUpdate=true;
    }
    restoreWalls(){for(const b of this.cutouts||[])this.fade(b,false);}
    // The end of the crane sits directly above the player's head at deck height.
    // Keep it translucent through the handoff, even if the ray starts inside it.
    cutGantry(game){
      const p=game.player;
      return game.level.id===1&&p.y>1.25&&p.x<2.6&&p.x>-2.6&&p.z>-1.4&&p.z<2.7;
    }
    reset(first=this.first||false,yaw=null){
      this.nextYaw=yaw;
      this.first=first;
      this.run=null;
      this.yaw=home;
      this.tilt=first ? .22 : .31;
      this.drag=null;
      this.orbit=null;this.manualRoute=null;
      this.relayTarget=null;this.frameRelay=false;this.awaitStop=null;this.entryFocus=null;
      this.clearance=0;
      this.route=null;this.centering=null;
      this.shoulder=0;this.extra=0;this.rise=0;this.escort=0;
      this.radius=Infinity;this.liftBlend=0;this.manualLift=false;this.onLift=false;
      this.restoreWalls();
      this.panX=this.panY=this.pace=0;
    }
    resize(w,h,compact){
      const camera=this.camera;
      this.w=w;this.h=h;this.compact=compact;
      this.narrow=w<=680&&!compact;
      this.centerX=w*.5;
      this.centerY=h*(this.first ? .5 : this.narrow ? .535 : .55);
      camera.aspect=w/h;
      camera.fov=this.first?(this.narrow?85:68):this.narrow?67:56;
      camera.updateProjectionMatrix();
      // Shift the optical centre away from the mission text, keeping rays and projections in sync.
      camera.projectionMatrix.elements[8]=1-2*this.centerX/w;
      camera.projectionMatrix.elements[9]=2*this.centerY/h-1;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    get travelYaw(){return this.orbit?.yaw??this.yaw;}
    cancelLook(){
      if(this.orbit){this.yaw=this.orbit.yaw;this.tilt=this.orbit.tilt;}
      this.orbit=null;this.drag=null;this.panX=this.panY=0;
    }
    begin(e,relative=false){
      const orbit=e.pointerType!=="touch"&&e.button===2;
      if(this.orbit&&!orbit&&!this.orbit.held)this.cancelLook();
      if(this.drag||e.button!==(orbit?2:0))return;
      if(orbit){
        if(this.onLift)this.manualLift=true;
        this.panX=this.panY=0;this.centering=null;this.frameRelay=false;this.manualRoute=this.route;
        // A second press during the return picks up the lens without moving home.
        this.orbit??={yaw:this.yaw,tilt:this.tilt};
        this.orbit.held=true;
      }
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:this.yaw,tilt:this.tilt,
        moved:false,orbit,since:e.timeStamp??performance.now()};
      if(!relative)e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    relative(dx,dy,gain){
      if(this.orbit?.held){
        this.drag.moved=true;
        this.yaw+=dx*4.6/this.w;
        this.pitchBy(dy*2.1/this.h);
      }else if(!this.orbit)this.pan(dx,dy,gain);
    }
    turn(e){
      const d=this.drag;
      if(!d||d.id!==e.pointerId)return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(!d.moved&&Math.hypot(dx,dy)<6)return;
      d.moved=true;
      if(d.orbit){
        this.yaw=d.yaw+dx*6.8/this.w;
        this.tilt=clamp(d.tilt+dy*1.66/this.h,this.first?-.58:-.15,this.first?1.30:.86);
      }else{
        this.pan(e.clientX-(d.lastX??d.x),e.clientY-(d.lastY??d.y),1);
        d.lastX=e.clientX;d.lastY=e.clientY;
      }
    }
    // Integrate displacement once. An unmoving pointer can never spin the view.
    pan(dx,dy,gain=1){
      if(this.orbit||!this.w||(!dx&&!dy))return;
      if(this.onLift)this.manualLift=true;
      this.awaitStop=null;
      this.frameRelay=false;this.centering=null;this.manualRoute=this.route;
      this.panX=clamp(this.panX+dx*gain*(this.narrow?3.4:4.6)/this.w,-Math.PI,Math.PI);
      this.panY=clamp(this.panY+dy*gain*1.35/this.h,-1.4,1.4);
    }
    pitchBy(a){
      this.tilt=clamp(this.tilt+a,this.centered?(this.first?-1.24:-.48):this.first?-.58:-.15,this.first?1.3:.86);
    }
    look(horizontal,vertical,dt){
      if(this.drag||(!horizontal&&!vertical))return;
      if(this.onLift)this.manualLift=true;
      this.awaitStop=null;
      if(this.orbit)this.cancelLook();
      this.frameRelay=false;this.centering=null;this.manualRoute=this.route;
      this.yaw+=horizontal*dt*1.95;
      this.pitchBy(vertical*dt*1.3);
    }
    end(e){
      if(!this.drag)return false;
      if(this.drag.id!==e.pointerId)return true;
      const d=this.drag;
      this.drag=null;
      if(d.orbit){
        const o=this.orbit,held=(e.timeStamp??performance.now())-d.since>=230;
        const yaw=wrap(this.yaw-o.yaw),tilt=this.tilt-o.tilt;
        if(Math.abs(yaw)+Math.abs(tilt)<.001)this.cancelLook();
        else Object.assign(o,{held:false,elapsed:0,offset:yaw,pitch:tilt,duration:.22+.18*Math.abs(yaw)/Math.PI});
        // A hold or drag never counts as a destination click.
        return d.moved||held||e.type==="pointercancel";
      }
      return d.moved;
    }
    // Sample the sight line back to the camera, lifting it over the upper deck and cargo.
    avoid(game,dx,dz){
      const p=this.anchor,l=game.level;
      let slope=0;
      for(let i=1;i<=20;i++){
        const d=i*.22,x=p.x+dx*d,z=p.z+dz*d;
        const inRect=r=>x>=r[0]-.06&&x<=r[1]+.06&&z>=r[2]-.06&&z<=r[3]+.06;
        let height=-2;
        if(l.id===1){
          height=game.height(x,z);
          if(Math.abs(z+2.14)<.39&&Math.abs(x-7.33-game.door*2.22)<1.36)height=EchoSim.H+2.38;
        }else{
          if(l.platforms.some(inRect)||l.bridges.some(inRect))height=game.height(x,z);
          if(l.blocks.some(inRect))height+=1.55;
          for(const [i,gate] of l.gates.entries()){
            if(Math.abs(x-gate.x)<.25&&Math.abs(z-gate.z)<gate.half+.14&&game.gateOpen[i]<.77)
              height=game.height(x,z)+(l.expert?1.44:2.4);
          }
        }
        slope=Math.max(slope,(height+.24-p.y)/d);
      }
      return Math.min(1.08,Math.atan(slope));
    }
    // Recenter toward the next objective without moving the simulation.
    recenter(game){
      const p=game.player;
      const next=game.route?.path.at(-1)||game.level.points[FollowCamera.objective(game)];
      const yaw=next&&Math.hypot(next.x-p.x,next.z-p.z)>.6?
        Math.atan2(next.x-p.x,p.z-next.z):game.yard.running?Math.PI/2:course(game,this.first);
      this.cancelLook();this.frameRelay=false;this.manualRoute=game.route;this.centering={yaw,tilt:this.first?.025:chaseTilt};
    }
    steer(g,dt){
      const p=g.player;
      if(g.status==="rewinding"){
        this.cancelLook();
        this.centering={yaw:this.depot?course(g,this.first):FollowCamera.heading(g.level.id),tilt:this.first?.025:chaseTilt};
      }else if(this.orbit){
        const o=this.orbit;
        this.route=g.route;
        if(!o.held){
          const t=clamp((o.elapsed+=dt)/o.duration,0,1);
          const remaining=1-t*t*(3-2*t);
          this.yaw=o.yaw+o.offset*remaining;this.tilt=o.tilt+o.pitch*remaining;
          if(t===1)this.cancelLook();
        }
        return;
      }else if(this.route!==g.route){
        this.route=g.route;
        if(this.centering?.auto)this.centering=null;
        // A newly clicked destination may be behind us. Face it once, never chase
        // intermediate path nodes or override a chosen view during the encounter.
        const q=g.route?.path.at(-1);
        if(q&&!this.drag&&!g.yard.running&&(!this.first||this.depot)&&g.route!==this.manualRoute){
          const yaw=Math.atan2(q.x-p.x,p.z-q.z);
          if(Math.abs(wrap(yaw-this.yaw))>(this.depot?.63:.12))this.centering={yaw,tilt:chaseTilt,auto:true};
        }
      }
      if(this.panX||this.panY){
        const k=this.reduced?1:1-Math.exp(-dt*24);
        const step=clamp(this.panX*k,-dt*10,dt*10);
        this.yaw+=step;this.pitchBy(this.panY*k);
        this.panX-=step;this.panY*=1-k;
        if(Math.abs(this.panX)+Math.abs(this.panY)<.0001)this.panX=this.panY=0;
      }
      const goal=this.centering;
      if(!goal||this.drag)return;
      if(goal.auto&&g.yard.running){this.centering=null;return;}
      const diff=wrap(goal.yaw-this.yaw),pitch=goal.tilt-this.tilt;
      const k=1-Math.exp(-dt*(goal.auto?6:11));
      this.yaw+=clamp(diff*k,-dt*6.8,dt*6.8);
      this.tilt+=pitch*k;
      if(Math.abs(diff)+Math.abs(pitch)<.001)this.centering=null;
    }
    warning(g){
      // Only warn for an opponent targeting the player, or an approaching ball.
      const p=g.player,c=Math.cos(this.yaw),s=Math.sin(this.yaw);
      let nearest=Infinity,angle=null;
      const check=o=>{
        const x=o.x-p.x,z=o.z-p.z,dist=x*x+z*z;
        const ahead=s*x-c*z;
        if(ahead>=0||dist>=nearest)return;
        nearest=dist;angle=Math.atan2(c*x+s*z,ahead);
      };
      for(const b of g.yard.enemies)if(b.tele>0&&!b.echo)check(b);
      for(const o of g.yard.orbs){
        if(!o.echo&&!o.reflected&&(p.x-o.x)*o.dx+(p.z-o.z)*o.dz>0)check(o);
      }
      return angle;
    }
    // Estimate a safe boom angle over the deck, pillars, shutter and cover. The
    // widening margin eases the camera up before a turn reaches a thin post.
    depotClearance(g,dx,dz,radius){
      const p=this.anchor,range=radius+1,upper=g.level.upper;
      let needed=0;
      const consider=(l,r,n,s,top)=>{
        const rise=top+.16-p.y;
        if(rise<=0||l>p.x+range||r<p.x-range||n>p.z+range||s<p.z-range)return;
        for(let d=.1;d<=radius;d+=.1){
          const x=p.x+dx*d,z=p.z+dz*d;
          const gap=Math.hypot(x-clamp(x,l,r),z-clamp(z,n,s));
          const margin=Math.min(.95,.22+.29*d);
          if(gap>=margin)continue;
          const weight=clamp((margin-gap)/(margin-.07),0,1);
          const angle=Math.min(1.14,Math.atan2(rise,d+.02));
          needed=Math.max(needed,angle*weight*weight*(3-2*weight));
          if(weight===1)break;
        }
      };
      for(const {min,max} of this.bounds)consider(min.x,max.x,min.z,max.z,max.y);
      // Foreground cargo fades out in the scene instead of pitching the lens over it.
      const {x,z,half}=g.level.gates[0];
      consider(x-.12,x+.12,z-half,z+half,upper+1.3-g.gateOpen[0]*1.32);
      return needed;
    }
    chase(g,dt,snap){
      const p=g.player,camera=this.camera,yard=g.yard.running;
      const ease=snap?1:1-Math.exp(-dt*7.5);
      const running=p.walking&&(g.sprint||g.boost&&p.x>7.7);
      const grow=p.giant?1:0;
      this.escort+=((yard?1:0)-this.escort)*ease;
      const panorama=!this.reduced&&g.yard.victory!=null?Math.max(0,1-(g.time-g.yard.victory)/1.6):0;
      this.extra+=((running?.46:0)+grow*1.17+panorama*2.35-this.extra)*ease;
      this.shoulder+=((yard?(this.narrow?.57:.84)*(1+.32*grow):this.centered?.62:0)-this.shoulder)*ease;
      this.rise+=(grow*.36-this.rise)*ease;
      // Filter jumps and lift movement separately from the heading. The feet stay
      // directly under the actor even when reversing or changing strafe direction.
      const height=p.y+this.bob+1.18+this.rise+(p.air||0)*.52+this.escort*.26;
      const reset=snap||Math.hypot(p.x-this.anchor.x,p.z-this.anchor.z)>3;
      this.anchor.set(p.x,reset?height:this.anchor.y+(height-this.anchor.y)*(1-Math.exp(-dt*14)),p.z);
      const dx=-Math.sin(this.yaw),dz=Math.cos(this.yaw);
      const radius=(this.narrow?4.04:3.57)+this.extra+this.escort*.32;
      const sx=dz*this.shoulder/radius,sz=-dx*this.shoulder/radius;
      const needed=this.depotClearance(g,dx+sx,dz+sz,radius);
      this.clearance=Math.max(needed,this.clearance-1.35*dt);
      const boom=this.centered?clamp(.18+(this.tilt-.18)*.32,.07,.53):this.tilt+.075*this.escort;
      const pitch=Math.max(boom,this.clearance>0?this.clearance:-.15);
      const cos=Math.cos(pitch);
      this.sight.origin.copy(this.anchor);
      this.sight.direction.set(dx*cos+sx,Math.sin(pitch),dz*cos+sz);
      let reach=this.sight.direction.length()*radius;
      if(this.clearance>chaseTilt)reach-=Math.min(.62,(this.clearance-chaseTilt)*1.25);
      this.sight.direction.normalize();
      for(const box of this.bounds){
        if(!box.containsPoint(this.anchor)&&this.sight.intersectBox(box,this.hit))
          reach=Math.min(reach,Math.max(.46,this.hit.distanceTo(this.anchor)-.15));
      }
      this.radius=reset?reach:Math.min(reach,this.radius+dt*5);
      this.sight.at(this.radius,camera.position);
      // Keep aiming independent from the boom, even when an obstacle lifts the camera.
      const lens=this.centered?this.tilt+(pitch-boom)*.56:pitch;
      camera.rotation.set(-lens,-this.yaw,0,"YXZ");
      camera.updateMatrixWorld();
    }
    eyeView(game,dt){
      const {player:p,route}=game,camera=this.camera;
      this.route=route;
      // Only point-and-walk routes steer the view. A drag takes over until the next route.
      if(!game.level.car&&!this.orbit&&route?.path.length&&route!==this.manualRoute&&!this.drag?.moved){
        const target=route.path.find(q=>Math.hypot(q.x-p.x,q.z-p.z)>1.2)||route.path.at(-1);
        const dx=target.x-p.x,dz=target.z-p.z,distance=Math.hypot(dx,dz);
        const diff=Math.atan2(dx,-dz)-this.yaw;
        if(distance>.28)this.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*8));
        const climb=game.height(target.x,target.z)-p.y;
        const pitch=["car","lift","vent"].includes(route.action) ? .12 : clamp((.64-climb)/Math.max(1,distance),-.12,.48);
        this.tilt+=(pitch-this.tilt)*(1-Math.exp(-dt*5));
      }
      camera.position.set(p.x,p.y+this.bob+1.62+(p.air||0)+(p.giant ? .37:0),p.z);
      camera.rotation.set(-this.tilt,-this.yaw,0,"YXZ");
      camera.updateMatrixWorld();
    }
    // While riding, gently frame the landing. Any manual turn wins immediately.
    ride(game,dt){
      const p=game.player,aboard=game.level.id===1&&p.layer==="lift";
      if(!aboard)this.manualLift=false;
      this.onLift=aboard;
      if(aboard&&(this.drag||this.orbit||Math.abs(this.panX)+Math.abs(this.panY)>.007))this.manualLift=true;
      const easing=1-Math.exp(-dt*4.8);
      const framing=aboard&&!this.first&&!this.manualLift&&!this.reduced;
      this.liftBlend+=((framing&&game.liftY<EchoSim.H?1:0)-this.liftBlend)*easing;
      if(!framing||p.walking||game.liftY<.025||game.liftY>=EchoSim.H)return;
      const to=game.level.points[game.goal()==="core"?"core":"lock"];
      this.yaw+=wrap(Math.atan2(to.x-p.x,p.z-to.z)-this.yaw)*easing;
      this.tilt+=(.24-this.tilt)*easing;
    }
    // One short framing move. Resolve the shoulder offset and the lens's shifted
    // optical centre against a single visible guard, then leave the view alone.
    frameEntry(g,dt,snap){
      const y=g.yard,p=g.player;
      if(!this.centered||!g.shotTarget||y.elapsed>1.25)return;
      if(this.entryFocus!==y){
        this.entryFocus=y;
        this.frameRelay=!this.drag&&!this.orbit&&!this.panX&&!this.panY;
        this.centering=null;this.subject=null;
      }
      if(!this.frameRelay||this.orbit||this.drag||g.shots.length)return;
      if(p.walking&&!g.route&&!this.subject)return;
      if(!this.subject){
        this.subject=y.pick(g);this.focusAt=y.elapsed;
        if(!this.subject)return;
      }
      const b=this.subject;
      if(!b.hp||y.elapsed-this.focusAt>.72||y.wave){this.frameRelay=false;return;}
      const dx=b.x-p.x,dz=b.z-p.z,dist=Math.hypot(dx,dz);
      const side=this.first?0:this.depot&&this.narrow?.57:.84;
      const yaw=Math.atan2(dx,-dz)-Math.asin(clamp(side/Math.max(.1,dist),0,.74));
      const k=snap||this.reduced?1:1-Math.exp(-dt*10);
      this.yaw+=wrap(yaw-this.yaw)*k;
      const eye=this.camera.position;
      const offset=Math.atan((2*this.centerY/this.h-1)*Math.tan(this.camera.fov*Math.PI/360));
      const pitch=this.first?Math.atan2(p.y+1.62-b.y,dist):
        Math.atan2(eye.y-b.y,Math.hypot(eye.x-b.x,eye.z-b.z))+offset;
      // Detector gates and overhead structures can raise the boom independently
      // of the input tilt. Correct the actual lens angle, including that lift.
      this.pitchBy((pitch+(snap?-this.tilt:this.camera.rotation.x))*k);
    }
    update(game,clock){
      const p=game.player,camera=this.camera;
      const snap=this.run!==game.frames||this.ventUsed!==game.ventUsed;
      if(snap){
        const nextYaw=this.nextYaw;
        this.reset();this.run=game.frames;this.ventUsed=game.ventUsed;
        if(this.depot!==!!game.level.car){
          this.depot=!!game.level.car;
          if(this.w)this.resize(this.w,this.h,this.compact);
        }
        this.yaw=this.narrow&&!this.first&&game.level.id===12?1.50:FollowCamera.heading(game.level.id);
        if(nextYaw!=null){this.yaw=nextYaw;this.manualRoute=game.route;this.route=game.route;}
        if(this.depot){
          this.yaw=nextYaw??course(game,this.first);
          this.tilt=this.first ? .025 : chaseTilt;
          if(nextYaw!=null)this.route=game.route;
        }else if(this.first&&nextYaw==null){
          const target=game.level.points[FollowCamera.objective(game)],start=game.frames[0];
          if(game.round===1&&Math.hypot(p.x-start.x,p.z-start.z)<.1){
            if(this.narrow)this.yaw=portrait[game.level.id];
          }else if(target&&Math.hypot(target.x-p.x,target.z-p.z)>.4)this.yaw=Math.atan2(target.x-p.x,p.z-target.z);
          else this.yaw=Math.PI-p.angle;
        }
        if(!this.first&&!this.depot)this.tilt=game.level.campus?.163:.218;
        this.anchor.set(p.x,p.y+(this.depot?1.18:1.33),p.z);
      }
      const dt=snap?0:clamp(clock-this.clock,0,.15);
      this.clock=clock;
      {
        const run=p.walking&&!this.reduced&&!game.yard.running&&(!this.depot||game.sprint||game.boost);
        this.pace+=((run?1:0)-this.pace)*(1-Math.exp(-dt*8));
        this.bob=this.pace*.019*Math.sin(12.5*clock);
        // Keep the two wings of CityU's facade in view on tall phones.
        // Use the normal combat lens and leave the first-person view alone.
        let base=this.first?(this.narrow?85:68):this.narrow?67:game.level.campus?62:56;
        if(this.narrow&&!this.first&&game.level.id===12)
          base=clamp(2*Math.atan(.43/camera.aspect)*180/Math.PI,67,90);
        const goal=this.narrow&&game.yard.running?(this.first?102:81):base+this.pace*3.2;
        if(Math.abs(goal-camera.fov)>.005){
          camera.fov+=snap?goal-camera.fov:(goal-camera.fov)*(1-Math.exp(-dt*7.5));
          camera.updateProjectionMatrix();
          camera.projectionMatrix.elements[8]=1-2*this.centerX/this.w;
          camera.projectionMatrix.elements[9]=2*this.centerY/this.h-1;
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        }
      }
      if(this.depot){
        this.steer(game,dt);
        this.frameEntry(game,dt,snap);
        if(this.first)this.eyeView(game,dt);
        else this.chase(game,dt,snap);
        return;
      }
      this.steer(game,dt);
      // Frame the receiver once on arrival. Any camera input returns control to the player.
      this.frameEntry(game,dt,snap);
      const id=this.centered?null:game.shotTarget;
      if(id!==this.relayTarget){
        this.relayTarget=id;this.frameRelay=!!id&&!this.drag&&!this.orbit&&!this.panX&&!this.panY;
        if(id)this.centering=null;
      }
      // Arriving on foot often sets walking for the first frame of the fight.
      // Give the camera one short chance to settle after the player stops.
      if(id&&this.frameRelay&&(p.walking||game.route)){
        this.frameRelay=false;
        if(game.yard.elapsed<.3)this.awaitStop=game.yard;
      }
      if(this.awaitStop){
        if(!id||game.yard!==this.awaitStop||game.yard.elapsed>1.2||this.drag||this.orbit)this.awaitStop=null;
        else if(!p.walking&&!game.route){this.frameRelay=true;this.awaitStop=null;}
      }
      if(!this.centered&&this.frameRelay&&!this.orbit){
        const focus=game.yard.center,dx=focus.x-p.x,dz=focus.z-p.z;
        // The reactor gate stands immediately to the right of its firing station.
        const offset=this.first?0:this.centered?-Math.asin(Math.min(.6,.84/Math.hypot(dx,dz))):(game.level.receiver?.yawOffset??-.28);
        const yaw=Math.atan2(dx,-dz)+offset,diff=yaw-this.yaw;
        const factor=snap?1:1-Math.exp(-dt*8.5);
        this.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*factor;
        const pitch=this.first?Math.atan2(p.y+1.62-focus.y,Math.hypot(dx,dz)):this.centered?.06:.23;
        this.tilt+=(pitch-this.tilt)*factor;
      }
      this.ride(game,dt);
      if(this.first){
        for(const b of this.cutouts||[])this.fade(b,b.gantry&&this.cutGantry(game));
        this.eyeView(game,dt);return;
      }
      this.target.set(p.x,p.y+this.bob+1.33+this.liftBlend*.28+(p.air||0)*.68+(p.giant ? .28 : 0),p.z);
      if(this.anchor.distanceToSquared(this.target)<.0001)this.anchor.copy(this.target);
      else this.anchor.lerp(this.target,1-Math.exp(-dt*15));
      const dx=-Math.sin(this.yaw),dz=Math.cos(this.yaw);
      const required=this.avoid(game,dx,dz);
      this.clearance=Math.max(required,this.clearance-dt*1.24);
      const boom=this.centered?clamp(.22+(this.tilt-.22)*.32,.08,.56):this.tilt;
      const angle=Math.max(boom+.12*this.liftBlend,this.clearance||-.15),radius=(game.level.campus?5.34:this.narrow?5.1:4.46)+.16*this.pace-1.32*this.liftBlend;
      // Move the lens over the shoulder without turning the character away from the centre ray.
      const side=this.centered?(game.yard.running?.84:.64):0;
      this.shoulder+=(side-this.shoulder)*(snap?1:1-Math.exp(-dt*9));
      const shift=this.shoulder/radius;
      this.sight.origin.copy(this.anchor);
      this.sight.direction.set(dx*Math.cos(angle)+dz*shift,Math.sin(angle),dz*Math.cos(angle)-dx*shift);
      let reach=radius*this.sight.direction.length();
      this.sight.direction.normalize();
      const gantry=this.cutGantry(game),desired=reach;
      for(const box of this.bounds){
        const inside=box.containsPoint(this.anchor);
        const distance=inside?0:this.sight.intersectBox(box,this.hit)?this.hit.distanceTo(this.anchor):Infinity;
        const fade=!!box.piece&&((box.gantry&&gantry)||distance<Math.min(desired+.18,this.onLift?desired+.18:1.65));
        this.fade(box,fade);
        if(!inside&&!fade&&distance<=desired+.14)reach=Math.min(reach,Math.max(.38,distance-.18));
      }
      this.radius=Math.min(reach,this.radius+dt*6);
      this.sight.at(this.radius,camera.position);
      if(this.centered)camera.rotation.set(-this.tilt-(angle-boom)*.56,-this.yaw,0,"YXZ");
      else camera.lookAt(this.anchor);
      camera.updateMatrixWorld();
    }
    ventVisible(game,unlocked){
      if(game.level.id!==1||game.near()!=="vent"||game.ventTime>0)return false;
      if(unlocked)return true;
      // A deliberately aimed look can reveal the shortcut before the first normal clear.
      if(!this.manualLift)return false;
      const p=game.player;
      return Math.abs(wrap(Math.atan2(1.4-p.x,p.z-.67)-this.yaw))<.26&&Math.abs(this.tilt-.27)<.40;
    }
    // Touch labels use the same centred hit box on all four cameras. Test the
    // edges of nearby obstacles so an aligned group moves only as far as needed.
    static touchPoint(x,y,w,h,panels,placed){
      const dx=w<=680&&h<520?24:48,dy=25;
      const left=dx+4,right=w-left,top=dy+4,bottom=h-top;
      x=clamp(x,left,right);y=clamp(y,top,bottom);
      const blocks=[...panels,...placed];
      const free=(a,b)=>!blocks.some(r=>a+dx>r.left&&a-dx<r.right&&b+dy>r.top&&b-dy<r.bottom);
      let bestX=x,bestY=y;
      if(!free(x,y)){
        const xs=[x,left,right],ys=[y,top,bottom];
        for(const box of blocks){
          xs.push(box.left-dx,box.right+dx);ys.push(box.top-dy,box.bottom+dy);
        }
        let distance=Infinity;
        for(const a of xs)for(const b of ys){
          if(a<left||a>right||b<top||b>bottom)continue;
          const d=(a-x)**2+(b-y)**2;
          if(d<distance&&free(a,b)){distance=d;bestX=a;bestY=b;}
        }
      }
      placed.push({left:bestX-dx,right:bestX+dx,top:bestY-dy,bottom:bestY+dy});
      return {x:bestX,y:bestY};
    }
    markers(game,buttons,panels=[],ventUnlocked=true,touch=false){
      const compact=this.h<350&&!this.narrow;
      const left=this.narrow?8:Math.min(this.w*.29,285);
      const right=this.w-8,top=this.narrow?Math.min(138,this.h*.34):10;
      const bottom=this.h-(this.narrow?Math.min(142,this.h*.31):compact?62:94);
      const width=this.w<=680?69:84,height=this.w<=680?29:32;
      const occupied=[],placed=[];
      if(touch&&this.first&&game.cargo==="carried"){
        const radius=this.h*.15;
        panels=panels.concat({left:this.centerX-radius,right:this.centerX+radius,top:this.h*.6,bottom:this.h});
      }
      const camera=this.camera,goal=FollowCamera.objective(game);
      const markers=game.level.marks.map((mark,i)=>({mark,el:buttons[i]}));
      markers.sort((a,b)=>Number(b.mark.id===goal)-Number(a.mark.id===goal));
      for(const {mark,el} of markers){
        if(game.level.campus&&!game.showMarker(mark.id)||
           mark.id==="vent"&&!this.ventVisible(game,ventUnlocked)||
           game.level.id===1&&(mark.id==="lift"&&game.player.layer==="lift"||mark.id===game.player.use)){
          el.hidden=true;continue;
        }
        const p=game.level.points[mark.id];
        const v=this.probe.set(p.x,game.height(p.x,p.z)+(mark.id==="car" ? .57 : this.first ? .93 : 1.39),p.z);
        v.applyMatrix4(camera.matrixWorldInverse);
        const behind=v.z>=-.1,side=v.x<0?-1:1;
        v.applyMatrix4(camera.projectionMatrix);
        const desiredX=behind?(side>0?right:left):(1+v.x)*this.w/2;
        const desiredY=behind?bottom:(1-v.y)*this.h/2-18;
        let x=clamp(desiredX,left+width/2,right-width/2);
        let y=clamp(desiredY,top+height/2,bottom-height/2);
        const blocked=(x,y)=>panels.some(box=>x+width*.55>box.left&&x-width*.55<box.right&&y+height*.64>box.top&&y-height*.64<box.bottom)
          ||occupied.some(box=>Math.abs(box.x-x)<width&&Math.abs(box.y-y)<height)
          ||this.first&&game.cargo==="carried"&&Math.abs(x-this.centerX)<this.h*.15+width/2&&y>this.h*.60;
        // The silhouette and other controls stay clear, even when several stations line up.
        if(Math.abs(x-this.centerX)<width*.83&&y>this.centerY-18&&(!this.first||y<this.centerY+20))y=Math.max(top+height/2,this.centerY-height-18);
        if(touch){
          ({x,y}=FollowCamera.touchPoint(x,y,this.w,this.h,panels,placed));
        }else if(blocked(x,y)){
          let distance=Infinity,bestX=x,bestY=y;
          for(let cy=top+height/2;cy<=bottom-height/2;cy+=height){
            for(let cx=left+width/2;cx<=right-width/2;cx+=width){
              if(blocked(cx,cy))continue;
              const delta=Math.hypot(cx-x,cy-y);
              if(delta<distance){distance=delta;bestX=cx;bestY=cy;}
            }
          }
          x=bestX;y=bestY;
        }
        occupied.push({x,y});el.hidden=false;
        el.style.left=x.toFixed(1)+"px";el.style.top=y.toFixed(1)+"px";
        el.classList.toggle("offscreen",behind||desiredX<left||desiredX>right||desiredY>bottom||desiredY<top);
      }
    }
  }
  globalThis.FollowCamera=FollowCamera;
})();
