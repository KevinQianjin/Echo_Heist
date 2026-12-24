/* Avatar animation is visual only. All three outfits follow the same simulation tapes. */
(()=>{
  "use strict";
  const T=THREE;
  const names={nailong:"維港水手",mint:"校園棒球",courier:"霓虹特工"};
  const smooth=(a,b,t)=>{const v=EchoSim.clamp((t-a)/(b-a),0,1);return v*v*(3-2*v);};
  // CPU skinning keeps the same joint transforms in the WebGL and software views.
  // A support foot travels backwards relative to the pelvis while its mate swings.
  const V=T.Vector3;
  function joint(origin){
    return {origin,upper:new T.Matrix4(),lower:new T.Matrix4(),to:new V(),end:new V()};
  }
  function link(matrix,src,dst,a,b){
    const q=new T.Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
    matrix.makeRotationFromQuaternion(q);
    matrix.setPosition(dst.clone().sub(src.clone().applyQuaternion(q)));
  }
  function arm(side){
    const a=joint(new V(side*.354,1.302,-.064));
    a.elbow=new V(side*.415,1.04,-.04);
    a.hand=new V(side*.40,.77,.063);
    return a;
  }
  function reach(a,side,swing,bend,target,brace){
    const {origin:o,elbow:e,hand:h,to,end}=a;
    const ul=e.clone().sub(o),ll=h.clone().sub(e);
    if(target){
      // Two-bone reach with an outward elbow pole. The support hand can extend
      // past its rest length when the launcher is aimed far to one side.
      end.copy(target);
      const axis=end.clone().sub(o),len=axis.length();
      axis.normalize();
      const pole=new V(side*.58,-1,-.25);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      to.copy(o).lerp(end,.5).addScaledVector(pole,Math.sqrt(Math.max(.002,.084-len*len*.25)));
    }else{
      const rot=new T.Euler(swing,0,side*(.09+brace),"ZXY");
      to.copy(ul).applyEuler(rot).add(o);
      rot.x+=bend;end.copy(ll).applyEuler(rot).add(to);
    }
    link(a.upper,o,o,ul,to.clone().sub(o));
    link(a.lower,e,to,ll,end.clone().sub(to));
    // Keep fingers on the grip even when a forearm extends to a distant anchor.
    const error=h.clone().applyMatrix4(a.lower).sub(end);
    const l=a.lower.elements;
    for(let i=0;i<3;i++)l[12+i]-=error.getComponent(i);
  }
  // Damped angular response in local space. Substeps keep the scarf stable at 15 Hz.
  function spring(frequency,damping){
    let x=0,v=0;
    return (target,dt,reset)=>{
      if(reset){x=target;v=0}
      for(let left=dt;left>0;left-=1/120){
        const h=Math.min(left,1/120);
        v+=h*frequency*((target-x)*frequency-2*damping*v);
        x+=h*v;
      }
      return x;
    };
  }
  function strideController(){
    const swivel=spring(18,.81),cloth=spring(15,.53),tummy=spring(22,.51);
    let quiet=0,blend=0;

    let last,phase=0,fwd=0,side=0,effort=0,landing=0,brake=0;
    return (p,t,angle)=>{
      const dt=last?t-last.t:0,dx=p.x-(last?.x??p.x),dz=p.z-(last?.z??p.z);
      const travel=Math.hypot(dx,dz);
      if(!last||dt<0||dt>.35||travel>1.6){
        last=null;phase=effort=landing=brake=fwd=side=0;
      }
      const step=last?Math.max(0,dt):0;
      const ground=!p.roll&&!p.air;
      const moving=p.walking&&ground;
      const s=Math.sin(angle),c=Math.cos(angle);
      const f=p.forward??(travel>.00001?(dx*s+dz*c)/travel:1);
      const lateral=p.strafe??(travel>.00001?(dx*c-dz*s)/travel:0);
      const k=last?1-Math.exp(-Math.max(0,dt)*18):1;
      if(moving){
        const length=1.28-.45*Math.abs(lateral)-.26*Math.max(0,-f);
        if(last&&dt>0)phase=(phase+(p.previewSpeed?dt*p.previewSpeed:travel)/length)%1;
        fwd+=(f-fwd)*k;side+=(lateral-side)*k;
      }
      if(last?.air&&ground)landing=1;
      if(last?.moving&&!p.walking&&ground)brake=1;
      if(last&&dt>0){landing=Math.max(0,landing-dt*4.8);brake=Math.max(0,brake-dt*4)}
      effort+=((moving?1:0)-effort)*k;
      if(effort<.005)effort=0;
      const da=last?angle-last.angle:0;
      const rate=step?EchoSim.clamp(Math.atan2(Math.sin(da),Math.cos(da))/step,-6,6):0;
      const reset=!last;
      const twist=swivel(-rate*.027,step,reset);
      const flutter=cloth(effort*(.72+.28*fwd)-brake*.3+.23*landing,step,reset);
      const recoil=tummy(brake*.85+landing,step,reset);
      const free=ground&&!p.walking&&!p.wave&&!p.reflect&&!p.reversing&&(!p.use||p.use==="idle");
      quiet=free&&!reset?quiet+step:0;
      const elapsed=p.signature??(quiet%9.5-4.8);
      const envelope=smooth(0,.36,elapsed)*(1-smooth(.92,1.48,elapsed));
      blend=reset?envelope:blend+(envelope-blend)*(1-Math.exp(-step*23));
      last={x:p.x,z:p.z,t,air:p.air,moving,angle};
      return {phase,fwd,side,effort,reset,step,twist,flutter,recoil,gesture:blend,elapsed,air:Math.min(1,(p.air||0)*2),brake,landing};
    };
  }
  function dragon(kit,root,index){
    const {obj,mat}=kit,body=new T.Group(),torso=new T.Group();
    root.add(body);body.add(torso);torso.position.y=.98;
    const c=DepotArt.surface(128,128);
    const skin=c.createLinearGradient(0,0,0,128);
    skin.addColorStop(0,"#855436");skin.addColorStop(.33,"#ffca43");skin.addColorStop(1,"#ffda69");
    c.fillStyle=skin;c.fillRect(0,0,128,128);
    const patch=c.createLinearGradient(0,0,128,0);
    patch.addColorStop(.44,"#ffebca00");patch.addColorStop(.56,"#ffe5b7");
    c.fillStyle=patch;c.fillRect(0,0,128,128);
    const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;
    const colors=[new T.MeshStandardMaterial({map,roughness:.69}),mat(0x482914),mat(0xaac953),mat(0x15161a)];
    const head=new T.Group(),eyes=[],pivot=new V(0,1.58,-.045);
    head.position.copy(pivot);body.add(head);
    const arms=[arm(-1),arm(1)],parts=[[],[]],legs=[[],[]],neck=[],belly=[];
    const walk=strideController(),still=matchMedia("(prefers-reduced-motion:reduce)").matches;
    const outfit=kit.outfit?.id;
    const anchors=[null,null],groundPoint=new V(),inverse=new T.Matrix4();
    const weights=globalThis.NailongRig?.body;
    let base,positions,surface;
    for(const [n,part] of NailongMesh.entries()){
      const g=new T.BufferGeometry(),points=Float32Array.from(part.points,k=>k/10000);
      g.setAttribute("position",new T.BufferAttribute(points.slice(),3));
      g.setIndex(part.faces);g.computeVertexNormals();
      const mesh=obj(g,colors[n],0,0,0,n?head:body);
      if(n){mesh.position.copy(pivot).negate();if(n>1)eyes.push(mesh);continue}
      mesh.name="nailong-skin";mesh.frustumCulled=false;
      const hand=new Set(part.arms),uv=[];
      base=points;surface=g;positions=g.attributes.position;positions.setUsage(T.DynamicDrawUsage);
      for(let j=0;j<base.length;j+=3){
        const x=base[j],y=base[j+1],z=base[j+2],side=+(x>=0),isArm=hand.has(j/3);
        const cream=z>.10&&!isArm?1-Math.hypot(x/.26,(y-.97)/.303):-.5;
        uv.push(EchoSim.clamp(.5+cream,.01,.99),1-EchoSim.clamp((y-(isArm?.74:.07))*1.9,0,1));
        const r=j*2;
        // Blender's six quantized channels use cumulative distal weights.
        // The rig exporter can also run from a clean checkout without a bake.
        if(!weights)continue;
        if(weights[r+1]){
          parts[side].push({j,w:weights[r+1]/255,flex:weights[r+2]/weights[r+1]});
        }else if(weights[r])neck.push({j,w:weights[r]/255});
        else if(y<1.12){
          legs[side].push({j,w:weights[r+3]/255,lower:weights[r+4]/(weights[r+3]||1),
            plant:weights[r+5]/255,hip:1-smooth(.64,1.12,y),knee:Math.max(0,1-Math.abs(y-.34)/.27)});
          if(y>.63&&z>0)belly.push({j,w:Math.sin(Math.PI*(y-.63)/.49)**2*smooth(0,.33,z)});
        }
      }
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    }
    const threaded=kit.outfit&&NailongTailor.dress(kit,body,head,index);
    const a=new V(),b=new V(),v=new V(),rest=new V();
    return {root,body,torso,pose(p,t,angle,held,grips){
      root.position.set(p.x,p.y,p.z);
      const f=p.flair,st=walk(p,t,angle);
      const {phase,fwd,side,effort,air}=st;
      const bounce=still?0:st.landing,stop=still?0:st.brake;
      const run=Math.sin(phase*2*Math.PI)*effort,back=Math.max(-fwd,0);
      const twist=still||grips||p.bind?0:st.twist;
      const gesture=!index&&!held&&!grips&&!p.bind&&(!still||p.signature!=null)?st.gesture:0;
      const nod=gesture*(outfit==="mint"?.225:outfit==="courier"?.07:.13);
      const roll=still?0:Math.sin((p.roll||0)*Math.PI);
      const brace=grips&&outfit==="courier"?.024:0;
      const crouch=bounce*.08+stop*.038+Math.abs(side)*effort*.025+roll*.12+back*effort*.034+brace;
      const sway=still?0:run*.026;
      const lean=grips?0:effort*fwd*.073-stop*.079;
      const squish=(f?.squeeze||0)+crouch;
      body.rotation.set((f?.lean||0)+lean,angle+(f?.turn||0)+twist*.58,(f?.roll||0)+sway-.052*side*effort,"YXZ");
      body.scale.set(1+squish*.5,1-squish,1+squish*.5);
      body.position.y=(f?.bounce||0)+(still?0:Math.abs(run)*.027);
      const yaw=p.lookYaw||0,pitch=p.lookPitch||0;
      head.position.x=(.054-.12*pitch)*Math.sin(yaw);
      head.rotation.set(pitch-.47*lean+nod,yaw-twist,-yaw*.095-sway*.55+gesture*.08,"YXZ");
      const blink=still?0:Math.max(0,1-Math.abs((t+index*.44)%3.82-3.57)/.078);
      for(const eye of eyes){
        eye.scale.y=1-.84*Math.max(blink,f?.squint||0,bounce*.58);
        eye.position.y=1.755*(1-eye.scale.y)-pivot.y;
      }
      const out=positions.array;
      out.set(base);head.updateMatrix();body.updateMatrix();
      inverse.copy(body.matrix).invert();
      for(const {j,w} of neck){
        rest.fromArray(base,j);a.copy(rest).sub(pivot).applyMatrix4(head.matrix);
        rest.lerp(a,w).toArray(out,j);
      }
      for(let i=0;i<2;i++){
        const d=i?1:-1,arm=arms[i],u=(phase+.5*i)%1;
        const wave=i?0:p.wave||0,using=p.use&&p.use!=="idle";
        const arc=u>.5?Math.sin((u-.5)*2*Math.PI):0;
        const drive=(u<.5?1-4*u:-Math.cos(2*Math.PI*(u-.5)))*effort;
        const swing=wave?-1.42*wave:using?-.79:held?-.78:drive*fwd*.55-.08-.17*back*effort-.31*air;
        const bend=wave?-1.4*wave:held?-1.08:using?-.61:-.13-.28*effort-.56*bounce;
        let target=grips?.[i];
        if(roll>.01)target=new V(d*.219,1.579,.144);
        else if(!target&&held)target=new V(d*.205,1.057,.47);
        else if(!target&&p.reversing)target=new V(-d*.069,1.36,.39);
        else if(!target&&p.reflect)target=new V(d*.279,1.456,.408);
        else if(!target&&using&&!i)target=new V(-.193,1.215,.494);
        const ready=.24*air+.16*Math.abs(side)*effort+.28*stop+.14*wave;
        if(!target&&!i&&gesture>.001){
          reach(arm,d,swing,bend,null,ready);
          const u=st.elapsed,press=Math.sin(Math.PI*smooth(.32,.86,u));
          const point=outfit==="courier"?new V(-.278,.135,.016):
            outfit==="mint"?new V(-.147,.276-.035*press,.275):new V(-.211,.294+.027*press,.082);
          point.applyMatrix4(head.matrix);
          if(outfit==="mint")point.lerp(new V(-.55+.107*Math.sin(u*19),1.71,.166),smooth(.75,1.03,u));
          // Approach from outside the shoulder so fingers clear the jacket.
          target=arm.end.clone().lerp(point,gesture);
          target.x-=.247*Math.sin(gesture*Math.PI);
        }
        reach(arm,d,swing,bend,target,ready);
        if(p.bind){arm.upper.identity();arm.lower.identity()}
        for(const {j,w,flex} of parts[i]){
          v.fromArray(base,j);a.copy(v).applyMatrix4(arm.upper);
          if(flex)a.lerp(b.copy(v).applyMatrix4(arm.lower),flex);
          v.lerp(a,w).toArray(out,j);
        }
        const foot=i?p.pivot?.left:p.pivot?.right,hip=p.pivot?.hip||0;
        const lift=(foot?.lift||0)*.105+effort*arc*(.147-.044*back)+air*(i?.20:.117);
        let xStep=side*drive*.167+d*(stop*.032+air*.027+(p.reflect?.067:0));
        let zStep=fwd*drive*(.281-.082*back)+(i?.115:-.145)*air+(p.reflect?d*.109:0);
        // Hold touchdown in world XZ until toe-off. Release on cuts, dives,
        // time jumps, spin steps, or a direction reversal beyond leg reach.
        const planted=!p.previewSpeed&&p.walking&&!air&&!roll&&u<.5;
        if(!planted||st.reset)anchors[i]=null;
        if(planted){
          const sole=groundPoint.set(d*.21+xStep,0,zStep).applyMatrix4(body.matrix);
          if(!anchors[i])anchors[i]=new V(sole.x+p.x,0,sole.z+p.z);
          const pin=anchors[i];
          sole.set(pin.x-p.x,0,pin.z-p.z).applyMatrix4(inverse);
          if(Math.hypot(sole.x-d*.21,sole.z)<.395){
            const lock=1-smooth(.42,.5,u);
            xStep+=(sole.x-d*.21-xStep)*lock;zStep+=(sole.z-zStep)*lock;
          }else anchors[i]=null;
        }
        for(const {j,w,lower,hip:h,knee,plant} of legs[i]){
          const turn=h*(hip+((foot?.yaw||0)-hip)*lower),cos=Math.cos(turn),sin=Math.sin(turn);
          const x=base[j]+w*lower*xStep;
          const z=base[j+2]+w*(zStep*lower+knee*(.78*lift+crouch))+.086*(foot?.lift||0)*h*(1-lower);
          out[j]=x*cos+z*sin;out[j+2]=z*cos-x*sin;

          const y=base[j+1]+w*(lift*lower-.04*knee*bounce);
          // Cancel upper-body bank and gait bob at a planted sole. A cheer still jumps.
          const m=body.matrix.elements;
          out[j+1]=y+plant*((base[j+1]+lift-m[1]*out[j]-m[9]*out[j+2]-
            (p.walking?body.position.y:0))/m[5]-y);
        }
      }
      for(const {j,w} of belly){
        out[j]+=.117*w*(p.pivot?.hip||0);
        out[j+2]+=w*(.04*Math.abs(p.pivot?.hip||0)+.018*bounce+(still?0:.013*st.recoil+.007*Math.sin(3*t)));
      }
      threaded?.(arms,t,run,grips,{gesture,twist,flutter:still?0:st.flutter,recoil:still?0:st.recoil,still});
      positions.needsUpdate=true;if(!index)surface.computeVertexNormals();
    }};
  }
  function make(kit,index){
    const root=kit.group(0,0,0,kit.live);
    const model=dragon(kit,root,index);
    model.body.traverse(o=>{if(o.isMesh)o.userData.softSurface=true;});
    if(index){
      const ghost=new T.MeshStandardMaterial({color:0x8978db,emissive:0x675599,transparent:true,opacity:.61});
      model.body.traverse(o=>{if(o.isMesh){o.material=ghost;o.castShadow=false;}});
      const circle=kit.obj(new T.RingGeometry(.385,.424,28),kit.mat(0xc6a6ff,true),0,.05,0,root);
      circle.rotation.x=-Math.PI/2;
    }else{
      const groundClearance=kit.level?.id===1?.061:kit.level?.id<7?.037:.022;
      for(const [i,opacity] of [.15,.25,.33].entries()){
        const shadow=new T.MeshBasicMaterial({color:0x061326,transparent:true,opacity,depthWrite:false});
        const shade=kit.obj(new T.CircleGeometry(.49-i*.079,28),shadow,0,groundClearance+i*.002,0,root);
        shade.scale.y=.64;shade.rotation.x=-Math.PI/2;shade.castShadow=false;
      }
    }
    return model;
  }
  // A wrist-mounted loop indicator, placed below the world interaction markers.
  function wrist(kit){
    const {group,box,mat,cyl,ball,live}=kit,rig=group(0,0,0,live);
    const suit=mat(kit.colors?.cloth??0x18386b);
    const shell=mat(0x2e485b),rubber=mat(0x122032),silver=mat(0x86a4a6),teal=mat(0x80ffde,true),gold=mat(0xffb263,true);
    const glove=mat(0x996132);
    const sleeve=group(0,0,0,rig);sleeve.rotation.z=-.82;
    cyl(0,-.16,0,.086,.102,.29,suit,14,sleeve);
    for(const [y,r,m] of [[-.085,.094,silver],[-.049,.092,rubber],[.012,.091,shell],[.063,.082,rubber]])cyl(0,y,0,r,r,.033,m,14,sleeve);
    ball(0,.128,-.024,.075,.104,.083,glove,sleeve);
    for(let i=0;i<4;i++)ball((i-1.5)*.032,.201,-.036,.023,.045,.048,glove,sleeve);
    ball(.056,.132,.018,.034,.064,.035,glove,sleeve);
    const dial=group(.002,0,.077,rig);
    for(const [r,z,m] of [[.082,0,shell],[.073,.011,silver],[.067,.019,rubber]])cyl(0,0,z,r,r,.016,m,28,dial).rotation.x=Math.PI/2;
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6;
      box(.054*Math.sin(angle),.054*Math.cos(angle),.03,.004,.011,.004,i%3===0?teal:silver,dial).rotation.z=-angle;
    }
    const needle=group(0,0,.037,dial);box(0,.020,0,.005,.044,.005,gold,needle);
    ball(0,0,.04,.008,.008,.006,teal,dial);
    rig.traverse(o=>o.castShadow=false);
    return (game,t,eye,still)=>{
      rig.visible=!!eye&&!game.ventTime;
      if(!eye)return;
      const step=game.player.walking&&!still?Math.sin(t*12):0;
      const h=1.18/eye.projectionMatrix.elements[5],scale=Math.min(1,h*.97,h*eye.aspect*1.23);
      rig.position.set(-h*Math.min(.22*eye.aspect,.51),-h*.387+.009*step,-.59);
      eye.localToWorld(rig.position);rig.quaternion.copy(eye.quaternion);
      rig.rotateY(.40);rig.rotateX(-.31);rig.scale.setScalar(scale);
      needle.rotation.z=-Math.PI*2*game.time/EchoSim.DURATION;
    };
  }
  globalThis.EchoCast={names,make,wrist};
})();
