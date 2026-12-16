/* Avatar animation is visual only. All three bodies follow the same simulation tapes. */
(()=>{
  "use strict";
  const T=THREE;
  const names={courier:"港口特工",nailong:"奶龍",mint:"薄荷翼龍"};
  const smooth=(a,b,t)=>{const v=EchoSim.clamp((t-a)/(b-a),0,1);return v*v*(3-2*v);};
  function dragon(kit,root,index){
    const {obj,mat}=kit,body=new T.Group(),torso=new T.Group();
    root.add(body);body.add(torso);torso.position.y=.98;
    const c=DepotArt.surface(128,128);
    c.fillStyle="#ffcb42";c.fillRect(0,0,128,128);
    // The Blender file uses procedural colours. Bake the gradients in rest-pose coordinates.
    const skin=c.createLinearGradient(0,0,0,128);
    skin.addColorStop(0,"#855436");skin.addColorStop(.33,"#ffca43");skin.addColorStop(1,"#ffda69");
    c.fillStyle=skin;c.fillRect(0,0,128,128);
    const patch=c.createLinearGradient(0,0,128,0);
    patch.addColorStop(0,"#ffebca00");patch.addColorStop(.44,"#ffebca00");
    patch.addColorStop(.56,"#ffe5b7");patch.addColorStop(1,"#ffebca");
    c.fillStyle=patch;c.fillRect(0,0,128,128);
    const map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;
    const colors=[new T.MeshStandardMaterial({map,roughness:.69}),mat(0x482914),mat(0xaac953),mat(0x15161a)];
    let deform;
    // This mesh has a continuous neck. Blend its upper vertices into the
    // same local joint that carries the mouth, eyes and pupils.
    const eyes=[],neck=[],head=new T.Group();
    const pivot=new T.Vector3(0,1.58,-.045),point=new T.Vector3();
    head.position.copy(pivot);body.add(head);
    for(const [n,part] of NailongMesh.entries()){
      const g=new T.BufferGeometry(),base=Float32Array.from(part.points,k=>k/10000);
      const positions=new T.BufferAttribute(base.slice(),3);
      g.setAttribute("position",positions);g.setIndex(part.faces);g.computeVertexNormals();
      const mesh=obj(g,colors[n],0,0,0,n?head:body);
      if(n)mesh.position.copy(pivot).negate();
      if(n>1)eyes.push(mesh);
      if(n)continue;
      const arm=new Set(part.arms),uv=[],joints=[],hips=[],tummy=[];
      for(let j=0;j<base.length;j+=3){
        const x=base[j],y=base[j+1],z=base[j+2],side=x<0?-1:1;
        const hand=arm.has(j/3);
        if(!hand&&y<1.12)hips.push({j,side,weight:1-smooth(.64,1.12,y),ankle:1-smooth(.18,.65,y)});
        const belly=z>.10&&!hand?1-Math.hypot(x/.26,(y-.97)/.303):-.5;
        if(!hand&&y>.62&&y<1.30)tummy.push({j,w:Math.sin(Math.PI*(y-.62)/.68)**2*smooth(-.18,.25,z)});
        uv.push(EchoSim.clamp(.5+belly,.01,.99),1-EchoSim.clamp((y-(hand?.74:.07))*1.9,0,1));
        if(hand||y>1.20&&y<1.43&&Math.abs(x)>.29){
          const weight=hand?1:smooth(.285,.38,Math.abs(x))*(1-smooth(1.21,1.40,y));
          joints.push({j,side,hand:true,weight,flex:1-smooth(.92,1.14,y)});
        }else if(y>1.30){
          neck.push({j,weight:smooth(1.30,1.61,y)});
        }else if(y<.72){
          joints.push({j,side,hand:false,weight:(1-smooth(.52,.72,y))*smooth(.01,.08,Math.abs(x)),flex:1-smooth(.26,.43,y)});
        }
      }
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      positions.setUsage(T.DynamicDrawUsage);
      let restingPose=null,turned=false,stepping=false;
      deform=(gait,knee,held,using,grips,sideStep,looking,stepPose,wave)=>{
        const pose=gait||knee||grips||looking||stepPose||wave?null:held?"hold":using?"press":"idle";
        if(pose&&pose===restingPose)return;
        restingPose=pose;
        const out=positions.array;
        if(stepping){
          for(const {j} of tummy){out[j]=base[j];out[j+2]=base[j+2];}
          for(const {j} of hips){out[j]=base[j];out[j+1]=base[j+1];out[j+2]=base[j+2];}
        }
        for(const b of joints){
          const {j,side,hand,weight,flex}=b,x=base[j],y=base[j+1],z=base[j+2];
          const step=side*gait;
          const upper=hand&&side<0&&wave?-1.42*wave:hand?(held?-.68:using?-.81:step*.42-.05):-.47*step;
          const bend=hand&&side<0&&wave?-1.4*wave:hand?(held?-1.05:using?-.52:-.08):Math.max(0,knee*side)*.71;
          const pivot=hand?1.31:.67,elbow=hand?1.04:.34;
          const a=upper*weight,f=bend*flex*weight;
          const dy=Math.cos(f)*(y-elbow)-Math.sin(f)*z+elbow-pivot;
          const dz=Math.sin(f)*(y-elbow)+Math.cos(f)*z;
          out[j]=x-(hand&&held?side*.135*flex:0)+(hand?0:sideStep*side*weight*flex*.16);
          out[j+1]=pivot+dy*Math.cos(a)-dz*Math.sin(a);
          out[j+2]=dy*Math.sin(a)+dz*Math.cos(a);
          if(grips&&hand){
            const at=grips[side<0?0:1],w=flex*weight;
            out[j]+=(at.x-side*.242)*w;
            out[j+1]+=(at.y-1.19)*w;
            out[j+2]+=(at.z-.43)*w;
          }
        }
        // Blend the waist into each planted foot, bending the raised knee.
        if(stepPose)for(const {j,side,weight,ankle} of hips){
          const foot=side>0?stepPose.left:stepPose.right;
          const yaw=weight*(stepPose.hip+(foot.yaw-stepPose.hip)*ankle);
          const c=Math.cos(yaw),s=Math.sin(yaw);
          const x=out[j],z=out[j+2]+.086*foot.lift*weight*(1-ankle);
          out[j]=x*c+z*s;out[j+2]=z*c-x*s;
          out[j+1]+=.105*foot.lift*ankle;
        }
        stepping=!!stepPose;
        // The belly lags behind a turn, then settles with the hips.
        if(stepPose)for(const {j,w} of tummy){
          out[j]+=.117*w*stepPose.hip;out[j+2]+=.042*w*Math.abs(stepPose.hip);
        }
        if(looking||turned){
          head.updateMatrix();
          for(const {j,weight} of neck){
            point.fromArray(base,j).sub(pivot).applyMatrix4(head.matrix);
            out[j]=base[j]+(point.x-base[j])*weight;
            out[j+1]=base[j+1]+(point.y-base[j+1])*weight;
            out[j+2]=base[j+2]+(point.z-base[j+2])*weight;
          }
          turned=looking;
        }
        positions.needsUpdate=true;
        if(!index)g.computeVertexNormals();
      };
      mesh.frustumCulled=false;
    }
    return {root,body,torso,pose(p,t,angle,held,grips){
      root.position.set(p.x,p.y,p.z);
      const f=p.flair,phase=f?f.phase:t*11;
      const stride=p.walking?Math.sin(phase):0,squeeze=f?.squeeze||0;
      body.rotation.set(f?.lean||0,angle+(f?.turn||0),f?f.roll:.064*stride,"YXZ");
      body.position.y=f?f.bounce:.033*Math.abs(stride);
      body.scale.set(1+squeeze,1-squeeze,1+squeeze);
      const yaw=p.lookYaw||0,pitch=p.lookPitch||0;
      // Keep the base of the neck over the shoulders when looking down and sideways.
      head.position.x=(.054-.12*pitch)*Math.sin(yaw);
      head.rotation.set(pitch,yaw,-yaw*.095,"YXZ");
      for(const eye of eyes){
        eye.scale.y=1-.74*(f?.squint||0);
        eye.position.y=1.755*(1-eye.scale.y)-pivot.y;
      }
      deform(stride*(p.forward??1),p.walking?Math.cos(phase):0,held||!!grips,p.use==="crane"||p.use==="lock",grips,stride*(p.strafe||0),!!(yaw||pitch),p.pivot,p.wave);
    }};
  }
  function mint(kit,root){
    const {group,ball,cyl,box,obj,mat}=kit;
    const body=group(0,0,0,root),torso=group(0,.97,0,body),head=group(0,.34,.043,torso);
    const jade=mat(0x2fc79e),aqua=mat(0x79f9e2,true),dark=mat(0x16405a),ice=mat(0xd7ffed),coral=mat(0xff8960);
    const limbs=[];
    ball(0,-.21,0,.336,.468,.319,jade,torso);ball(0,-.237,.178,.28,.384,.194,ice,torso);
    ball(0,0,0,.427,.359,.39,jade,head);ball(0,-.111,.29,.328,.161,.219,ice,head);
    cyl(0,.053,0,.333,.339,.101,coral,16,torso);
    for(const s of [-1,1]){
      const horn=cyl(.245*s,.35,-.065,.016,.098,.278,coral,10,head);horn.rotation.z=-s*.48;
      ball(.197*s,.066,.323,.084,.112,.069,dark,head);
      ball(.181*s,.103,.379,.026,.032,.019,ice,head);
      ball(.084*s,-.078,.494,.021,.017,.012,dark,head);
      const foot=group(.146*s,.535,.018,body),arm=group(.305*s,.895,0,body),wing=group(.12*s,1.005,-.23,body);
      ball(0,-.193,0,.143,.24,.155,jade,foot);ball(0,-.431,.063,.149,.105,.216,dark,foot);
      ball(0,-.178,0,.112,.205,.13,jade,arm);ball(0,-.335,.085,.106,.102,.114,ice,arm);
      const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(s*.44,.42);shape.lineTo(s*.57,.05);
      shape.quadraticCurveTo(s*.31,.14,s*.33,-.16);shape.quadraticCurveTo(s*.15,-.04,0,-.23);shape.closePath();
      obj(new T.ExtrudeGeometry(shape,{depth:.041,bevelEnabled:false}),dark,0,0,0,wing);
      kit.beam(0,0,.03,s*.44,.42,.03,.035,aqua,wing,true);
      kit.beam(0,0,-.005,s*.44,.42,-.005,.035,aqua,wing,true);
      limbs.push({s,foot,arm,wing});
    }
    const tail=group(0,.50,-.19,body);
    for(let i=0;i<6;i++){
      const r=.16-i*.019;ball(0,i*i*.007,-.11*i,r,r,r+.04,i===5?coral:jade,tail);
    }
    return {root,body,torso,pose(p,t,angle,held,grips){
      root.position.set(p.x,p.y,p.z);body.rotation.y=angle;
      const g=p.walking?Math.sin(t*12):0,hip=p.pivot?.hip||0;
      torso.rotation.z=p.pivot?.lean||0;
      head.rotation.set(p.lookPitch||0,p.lookYaw||0,.042*Math.sin(t*2.6),"YXZ");
      tail.rotation.y=.3*Math.sin(t*4)+hip;
      for(const {s,foot,arm,wing} of limbs){
        arm.visible=!grips;
        const step=s>0?p.pivot?.left:p.pivot?.right;
        const lift=step?.lift||0,yaw=step?.yaw||0;
        foot.position.set(.146*s*Math.cos(hip),.535+.094*lift,.018-.146*s*Math.sin(hip));
        foot.rotation.set(.56*s*g*(p.forward??1)+s*(yaw-hip)*.24-lift*.18,yaw,.32*s*g*(p.strafe||0),"YXZ");
        arm.rotation.x=held?-1.65:-.19-.47*s*g;
        wing.rotation.y=s*(.55+.27*Math.sin(t*5)+g*.12);
      }
    }};
  }
  function make(kit,index){
    const root=kit.group(0,0,0,kit.live);
    const model=kit.avatar==="nailong"?dragon(kit,root,index):mint(kit,root);
    if(index){
      const ghost=new T.MeshStandardMaterial({color:0x8978db,emissive:0x675599,transparent:true,opacity:.61});
      model.body.traverse(o=>{if(o.isMesh){o.material=ghost;o.castShadow=false;}});
      const circle=kit.obj(new T.RingGeometry(.385,.424,28),kit.mat(0xc6a6ff,true),0,.05,0,root);
      circle.rotation.x=-Math.PI/2;
    }else{
      for(const [i,opacity] of [.15,.25,.33].entries()){
        const shadow=new T.MeshBasicMaterial({color:0x061326,transparent:true,opacity,depthWrite:false});
        const shade=kit.obj(new T.CircleGeometry(.49-i*.079,28),shadow,0,.022+i*.002,0,root);
        shade.scale.y=.64;shade.rotation.x=-Math.PI/2;shade.castShadow=false;
      }
    }
    return model;
  }
  // A wrist-mounted loop indicator, placed below the world interaction markers.
  function wrist(kit){
    const {group,box,mat,cyl,ball,avatar,live}=kit,rig=group(0,0,0,live);
    const suit=mat(avatar==="nailong"?0xf5bc4d:avatar==="mint"?0x44c99b:0xd18035);
    const shell=mat(0x2e485b),rubber=mat(0x122032),silver=mat(0x86a4a6),teal=mat(0x80ffde,true),gold=mat(0xffb263,true);
    const glove=avatar==="nailong"?mat(0x916238):avatar==="mint"?mat(0xc7f8ef):rubber;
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
