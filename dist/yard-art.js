/* The robots, bubbles, supply pods and charge path are drawn in place at each station. */
(()=>{
  "use strict";
  const T=THREE,TAU=2*Math.PI;
  // Limit apparent size at the lens, including when a guard crosses the
  // shoulder camera boom. Use the same scale for the model, bar and reticle.
  function lensScale(camera,b){
    if(!camera.isPerspectiveCamera)return 1;
    const m=camera.matrixWorldInverse.elements;
    const depth=-(m[2]*b.x+m[6]*b.y+m[10]*b.z+m[14]);
    const height=2*depth/camera.projectionMatrix.elements[5];
    return Math.min(1,Math.max(.001,height*(b.role===5?.137:.18)));
  }
  function buildFence(kit,base,still){
    const {box,cyl,group,obj,mat}=kit;
    const [west,east,north,south]=EchoYard.bounds[kit.level.id];
    const root=group(0,0,0,base),walls=[];
    root.name="district-lockdown";
    const tint=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide});
    const film=tint(0xffbc28,.08),gold=tint(0xffcb41,.86),scan=tint(0xffdc79,.37);
    const beacon=mat(0xff4535,true),dark=mat(0x25323d),panel=new T.PlaneGeometry(1,1);
    const width=east-west,depth=south-north;
    // Each rail is drawn across the actual movement limit, including the two bridge mouths.
    function side(x,z,angle,length){
      const frame=group(x,0,z,root),wall=group(0,0,0,frame);
      frame.rotation.y=angle;
      const floor=box(0,.033,0,length,.033,.105,gold,frame);
      const layer=(y,h,m)=>{
        const o=obj(panel,m,0,y,0,wall);
        o.scale.set(length,h,1);return o;
      };
      layer(1.1,2.2,film);layer(.17,.038,gold);layer(2.19,.018,gold);
      const sweep=layer(.8,.045,scan);
      // Diagonal hazard tape along the base, batched into one mesh per side.
      const positions=[],n=Math.ceil(length/.36);
      for(let i=0;i<n;i++){
        const a=length*(i/n-.5),b=a+length/n*.46;
        positions.push(a,.22,0,b,.22,0,b+.09,.36,0,a,.22,0,b+.09,.36,0,a+.09,.36,0);
      }
      const tape=new T.BufferGeometry();
      tape.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      obj(tape,gold,0,0,0,wall);
      walls.push({wall,sweep,floor,x,z,nx:Math.sin(angle),nz:Math.cos(angle)});
    }
    side((west+east)/2,north,0,width);side((west+east)/2,south,Math.PI,width);
    side(west,(north+south)/2,Math.PI/2,depth);side(east,(north+south)/2,-Math.PI/2,depth);
    const lights=[];
    for(const x of [west,east])for(const z of [north,south]){
      const post=group(x,0,z,root);
      cyl(0,.13,0,.086,.12,.26,dark,8,post);
      cyl(0,1.16,0,.018,.022,1.96,gold,6,post);
      cyl(0,2.15,0,.087,.075,.095,dark,8,post);
      lights.push(cyl(0,2.26,0,.063,.084,.14,beacon,8,post));
    }
    root.traverse(o=>{o.castShadow=o.receiveShadow=false;});
    return (g,camera)=>{
      const y=g.yard,t=y.elapsed,opening=y.done;
      const k=opening?1-(g.time-y.clearedAt)/.35:Math.min(1,t/.32);
      root.visible=(g.status==="playing"||g.status==="paused")&&y.active&&(y.running||opening&&!still&&k>0);
      if(!root.visible)return;
      root.position.y=y.floor+.012;
      const rise=still?1:1-(1-k)**3,blocked=g.time<y.until.blocked;
      const pulse=still?1:.5+.5*Math.cos(t*6);
      film.opacity=blocked?.18:.072;gold.opacity=.76+.21*pulse;
      for(const {wall,sweep,floor,x,z,nx,nz} of walls){
        // Cut away the camera-facing panel but keep its floor line visible.
        const eye=camera.position;
        wall.visible=(eye.x-x)*nx+(eye.z-z)*nz>.32;
        floor.scale.y=.033+(blocked?.056:0);
        sweep.position.y=still?.47:.24+1.91*((t*.57)%1);
      }
      root.scale.y=rise;
      for(const lamp of lights)lamp.scale.setScalar(.85+.36*pulse);
    };
  }
  function build(kit){
    const {group,box,ball,beam,cyl,obj,mat,live}=kit;
    const base=group(0,0,0,live);
    const white=mat(0xf3fbff,true),shell=mat(0xe4eff8),dark=mat(0x10263c),black=mat(0x050e1b);
    const coral=mat(0xff6551,true),sun=mat(0xffcc54,true),aqua=mat(0x52fff0,true);
    const paints=[mat(0x38c789),mat(0x3082f5),mat(0x9762ec),mat(0xffb138),mat(0xf24867),mat(0xff824a)];
    const lamps=[mat(0x79ffaf,true),mat(0x55ccff,true),mat(0xe6a0ff,true),sun,coral,sun];
    const ring=(parent,x,y,z,r,m,flat=false)=>{
      const o=obj(new T.TorusGeometry(r,.024,5,28),m,x,y,z,parent);if(flat)o.rotation.x=Math.PI/2;
      o.castShadow=false;return o;
    };
    const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
    const fence=buildFence(kit,base,still);
    const road=[],cargo=[];
    if(kit.level.car)for(const [i,[l,r,a,b,h]] of EchoYard.cover.entries()){
      const w=r-l,d=b-a,node=group((l+r)/2,2,(a+b)/2,base);
      cargo.push({node,l,r,a,b,h});
      const paint=i%2?mat(0x9e4a2e):mat(0x235e74);
      box(0,h*.5,0,w,h,d,paint,node);
      for(const side of [-1,1]){
        for(let k=-3;k<=3;k++){
          box(k*w*.123,h/2,side*d*.5,.045,h-.14,.051,dark,node);
          box(side*w*.5,h/2,k*d*.123,.051,h-.14,.045,dark,node);
        }
        for(const s of [-1,1]){
          box(s*w*.5,h/2,side*d*.5,.11,h,.11,dark,node);
          box(s*w*.5,h-.08,side*d*.5,.12,.085,.12,i%2?sun:aqua,node);
        }
        for(const y of [.055,h-.04])box(0,y,side*d*.5,w+.08,.09,.09,dark,node);
        box(side*w*.51,h*.51,0,.06,h*.14,d*.58,shell,node);
        for(let k=-1;k<2;k++){const f=box(side*w*.536,h*.51,k*d*.147,.028,h*.145,.066,dark,node);f.rotation.x=.43;}
      }
    }
    if(kit.level.car)for(let k=0;k<18;k++)for(const side of [-1,1]){
      const strip=box(.03+k*.46,2.04,side*1.28,.33,.025,.046,dark,base);
      road.push(strip);
    }
    const robots=paints.slice(0,3).map((paint,i)=>{
      const light=lamps[i],pivot=group(0,0,0,base),node=group(0,0,0,pivot),hud=group(0,0,0,pivot);
      const hull=ball(0,0,0,.545,.486,.467,paint,node);
      ball(0,-.025,.102,.516,.402,.444,shell,node);
      ball(0,.002,.254,.458,.31,.354,black,node);
      const eyes=[],fins=[];
      for(const side of [-1,1]){
        eyes.push(ball(side*.173,.038,.58,.050,.092,.043,light,node));
        const hinge=group(side*.46,.016,0,node);fins.push(hinge);
        cyl(0,0,0,.159,.112,.445,dark,12,hinge);
        cyl(0,.126,0,.165,.154,.161,paint,12,hinge);
        cyl(0,-.15,0,.115,.081,.068,light,12,hinge);
        if(i===1){
          const wing=box(side*.17,.08,0,.435,.09,.23,shell,hinge);wing.rotation.z=side*.39;
          box(side*.36,.167,0,.094,.071,.24,light,hinge);
        }
        if(i===2){
          beam(side*.23,.33,.075,side*.39,.652,.026,.11,paint,node);
          ball(side*.39,.653,.03,.086,.085,.085,light,node);
        }
      }
      if(i===0){
        cyl(0,.507,0,.037,.046,.21,dark,9,node);
        ball(0,.64,0,.096,.093,.096,light,node);
      }
      const mouth=ball(0,-.126,.576,.064,.021,.024,light,node);
      const nozzle=cyl(0,-.438,0,.224,.145,.135,dark,12,node);
      const jet=cyl(0,-.566,0,.116,.04,.16,light,9,node);
      const halo=ring(hud,0,0,0,.695,coral);
      const crest=group(0,.49,0,node),aegis=group(0,0,0,pivot);
      cyl(0,.03,0,.42,.397,.114,sun,12,crest);
      for(let k=-2;k<=2;k++){
        const a=k*Math.PI*.4;
        const peak=cyl(.329*Math.sin(a),.173,.33*Math.cos(a),.016,.157,k?.29:.46,sun,5,crest);
        peak.rotation.z=-Math.sin(a)*.19;
      }
      ball(0,.13,.39,.075,.088,.048,coral,crest);
      for(let k=0;k<3;k++)ring(aegis,0,0,0,.845,sun).rotation.y=k*Math.PI/3;
      const core=ball(0,-.245,.531,.097,.097,.072,light,node),coreSize=core.scale.clone();
      const shadow=ring(base,0,2.043,0,.365,light,true);
      const landing=ring(base,0,2.059,0,.46,coral,true);
      return (g,cam,t)=>{
        const b=g.yard.bots[i],floor=kit.level.car?2:g.yard.floor;
        const light=lamps[b?.role||0],paint=paints[b?.role||0];
        pivot.visible=shadow.visible=!!b?.hp&&g.yard.running&&(g.status==="playing"||g.status==="paused");
        landing.visible=pivot.visible&&!!b?.tele;
        if(!pivot.visible)return;
        const boss=b.role===5;
        pivot.position.set(b.x,b.y,b.z);shadow.position.set(b.x,floor+.043,b.z);
        pivot.scale.setScalar((boss?1.57:1)*(kit.level.campus?lensScale(cam,b):1));
        crest.visible=boss;aegis.visible=!!b.guard;aegis.rotation.y=t*2;
        const weak=boss&&g.yard.weakUntil>t;
        core.material=weak?white:g.yard.allows(g,b)?light:sun;
        core.scale.copy(coreSize).multiplyScalar(weak?1.8:1);
        if(boss)crest.scale.setScalar(1+(g.yard.phase-1)*.16);
        hud.quaternion.copy(cam.quaternion);
        shadow.material=jet.material=light;
        node.lookAt(cam.position);node.rotateZ(b.sleep ? .32*Math.sin(t*6):b.dodge ? .22*b.turn:.067*Math.sin(t*3+i));
        hull.material=b.flash?white:boss&&g.yard.phase===3?coral:paint;
        const hit=still?0:b.flash;
        node.scale.set(1+hit,1-hit,1+hit);
        halo.visible=b.tele>0||b.sleep>0||!!b.guard||weak;
        halo.material=weak?aqua:b.sleep||b.guard?sun:b.echo?lamps[2]:coral;
        halo.scale.setScalar(b.sleep ? .82:1+b.tele*.64);
        jet.scale.y=.085+.05*Math.abs(Math.sin(t*14));
        nozzle.material=b.tele?coral:dark;
        mouth.scale.y=b.tele ? .067:.021;
        eyes.forEach(e=>{e.scale.y=b.sleep ? .014:b.tele ? .045:.09;e.material=b.tele?coral:light;});
        fins.forEach((f,j)=>f.rotation.z=(j?1:-1)*(.18+.14*Math.sin(t*6+i)));
        if(landing.visible){
          landing.position.set(b.aim.x,b.aim.y-.96,b.aim.z);landing.scale.setScalar(.78+b.tele);
          landing.material=b.echo?lamps[2]:coral;
        }
      };
    });
    const area=[ring(base,0,0,0,1,coral,true),ring(base,0,0,0,1,sun,true)];
    const shock=ring(base,0,0,0,1,aqua,true);
    const orbs=Array.from({length:20},()=>{
      const node=group(0,0,0,base);
      const core=ball(0,0,0,.157,.157,.157,coral,node);
      ball(.042,.057,.104,.06,.06,.06,white,node);
      const band=ring(node,0,0,0,.223,sun);
      const tail=cyl(0,0,-.21,.104,.01,.37,coral,9,node);tail.rotation.x=Math.PI*.5;
      return o=>{
        node.visible=!!o;if(!o)return;
        node.position.set(o.x,o.y,o.z);node.lookAt(o.x+o.dx,o.y+o.dy,o.z+o.dz);
        core.material=tail.material=o.reflected?aqua:o.slow?lamps[2]:o.seeking>0?sun:coral;band.material=o.reflected?white:o.seeking>0?coral:sun;
      };
    });
    const bursts=Array.from({length:8},()=>{
      const root=group(0,0,0,base);
      const star=new T.Shape();
      for(let k=0;k<10;k++){
        const a=k*Math.PI/5,r=k%2?.43:1;
        star[k?"lineTo":"moveTo"](r*Math.sin(a),r*Math.cos(a));
      }
      const shape=new T.ShapeGeometry(star);
      const bits=Array.from({length:12},(_,i)=>i%3===0?obj(shape,sun,0,0,0,root):
        i%2?ball(0,0,0,1,1,1,white,root):ring(root,0,0,0,1,sun));
      return (f,camera)=>{
        root.visible=!!f;if(!f)return;
        const u=f.age/.54;
        root.position.set(f.x,f.y,f.z);root.quaternion.copy(camera.quaternion);
        bits.forEach((b,i)=>{
          const phi=i*TAU/12,r=.23+u*(.8+(i%4)*.22);
          b.position.set(Math.cos(phi)*r,Math.sin(phi)*r+.43*u-.56*u*u,.28*Math.sin(i*3));
          b.rotation.z=u*5+i;b.material=i%3===0?sun:[lamps[f.color],white,sun,aqua][i%4];b.scale.setScalar((i%2 ? .094:.173)*(1-u));
        });
      };
    });
    const pods=Array.from({length:3},()=>{
      const node=group(0,0,0,base),face=group(0,.61,0,node);
      const pad=ring(node,0,.05,0,.38,aqua,true);
      ball(0,0,0,.31,.31,.07,dark,face);
      const edge=ring(face,0,0,.06,.31,aqua);
      const icons=[group(0,0,.08,face),group(0,0,.08,face),group(0,0,.08,face)];
      for(const k of [-1,1]){
        const heart=ball(.071*k,0,0,.103,.175,.033,coral,icons[0]);heart.rotation.z=-k*.64;
      }
      box(0,.05,0,.26,.19,.056,lamps[1],icons[1]);
      const shield=box(0,-.048,0,.185,.185,.049,lamps[1],icons[1]);shield.rotation.z=Math.PI*.25;
      for(const k of [-1,1])beam(.066*k,.19*k,0,-.087*k,-.022*k,0,.067,sun,icons[2]);
      return (o,cam,t)=>{
        node.visible=!!o;if(!o)return;
        node.position.set(o.x,2.014,o.z);face.quaternion.copy(cam.quaternion);face.position.y=.56+.075*Math.sin(t*4);
        edge.material=pad.material=[coral,lamps[1],sun][o.kind];
        icons.forEach((v,i)=>v.visible=i===o.kind);
      };
    });
    const waves=[0,1].map(()=>ring(base,0,0,0,1,aqua,true));
    return (g,cam,practice)=>{
      base.visible=!practice&&(!!kit.level.car||g.yard.running||g.yard.fx.length>0);if(!base.visible)return;
      const y=g.yard,p=g.player,t=g.time;
      fence(g,cam);
      // Only cut away crates in the foreground. They retain their collisions.
      for(const {node,l,r,a,b,h} of cargo){
        node.visible=true;
        if(!cam.isPerspectiveCamera)continue;
        for(let j=1;j<=16;j++){
          const f=j/16,x=p.x+(cam.position.x-p.x)*f,z=p.z+(cam.position.z-p.z)*f;
          if(x<l-.42||x>r+.42||z<a-.42||z>b+.42)continue;
          const y=p.y+.42+(cam.position.y-p.y-.42)*f;
          if(y<2+h+.18){node.visible=false;break;}
        }
      }
      road.forEach((o,i)=>o.material=(i>>1)<18*y.ratio?aqua:y.running&&(i>>1)===Math.floor(t*8)%18?sun:dark);
      const zone=y.dangerZone;
      area.forEach((ring,i)=>{
        ring.visible=y.running&&!!zone;
        if(!ring.visible)return;
        ring.position.set(zone.x,zone.y+.049+i*.01,zone.z);
        ring.scale.setScalar(zone.radius*(i?Math.max(.07,(zone.at-t)/1.12):1));
      });
      shock.visible=y.running&&y.until.shock>t;
      if(shock.visible){
        shock.position.set(p.x,p.y+.6,p.z);
        shock.scale.setScalar(.65+3.55*(1-(y.until.shock-t)/.55));
      }
      robots.forEach(update=>update(g,cam,t));
      orbs.forEach((update,i)=>update(y.orbs[i]));
      bursts.forEach((update,i)=>update(y.fx[i],cam));
      pods.forEach((update,i)=>update(y.items[i],cam,t));
      waves.forEach((o,i)=>{
        const roar=y.until.roar>t;
        o.visible=y.running&&(roar||y.until.reflect>t||p.giant||y.grace>t);
        o.position.set(p.x,p.y+(p.air||0)+.12+i*.63,p.z);
        o.scale.setScalar(roar ? .95+(t+.65-y.until.roar)*9:p.giant?1.15:.83);
        o.material=roar?sun:y.until.reflect>t?aqua:lamps[1];
      });
    };
  }
  build.lensScale=lensScale;
  globalThis.buildYard=build;
})();
