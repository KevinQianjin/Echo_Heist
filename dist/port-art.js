/* Port 07 · Luminous tag court built over the original rainy depot. */
(()=>{
  "use strict";
  const T=THREE,V=T.Vector3,TAU=2*Math.PI;
  function build(kit,lamps,match=null){
    const {group,box,cyl,ball,beam,obj,mat,live,avatar}=kit;
    const root=group(0,0,0,live),ice=mat(0xe6f1fa),dark=mat(0x102039),teal=mat(0x157580);
    const mint=mat(0x5cffe3,true),sun=mat(0xff8948,true),amber=mat(0xf1a840),black=mat(0x06182b);
    const red=mat(0xf46639),white=mat(0xfaffff,true),slate=mat(0x455772);
    const tint=avatar==="nailong"?mat(0xfcc64b):avatar==="mint"?mat(0x34bd95):mat(0xd37e34);
    const paw=avatar==="nailong"?mat(0xad713d):avatar==="mint"?mat(0xdbfff2):dark;
    const halo=(mesh,radius,color,fixture)=>{
      const light={position:new V(),radius,color,fixture,owner:root};
      lamps.push(light);return ()=>mesh.getWorldPosition(light.position);
    };
    function hoop(parent,x,y,z,r,weight,m){
      const ring=obj(new T.TorusGeometry(r,weight,6,28),m,x,y,z,parent);
      ring.castShadow=false;return ring;
    }
    // Joined walkways in the same coordinates as the match's height function.
    const [a,b]=kit.level.car||[0,0],run=b-a,rise=kit.level.upper||0,length=Math.hypot(run,rise);
    if(match){
      const ramp=group((a+b)/2,rise/2,0,root);
      ramp.rotation.z=Math.atan2(rise,run);
      box(0,-.094,0,length,.19,2.35,slate,ramp);
      for(let i=0;i<12;i++)box((i-5.5)*length/12,.008,0,.069,.024,2.3,dark,ramp);
      for(const side of [-1,1]){
        box(0,.023,side*1.08,length,.055,.12,mint,ramp);
        for(let i=0;i<3;i++)beam(-1.25+i,.04,side*.54,-1+i,.04,side*.07,.075,amber,ramp);
      }
      for(const [x1,x2,z1,z2,h] of match.cover){
        const x=(x1+x2)/2,z=(z1+z2)/2,w=x2-x1,d=z2-z1;
        const crate=group(x,match.height(x),z,root);
        box(0,h/2,0,w,h,d,teal,crate);
        for(const s of [-1,1]){
          for(const y of [.09,h-.09])box(0,y,0,w+.06,.16,d+.06,dark,crate);
          for(let i=0;i<7;i++){
            box(0,h/2,(i-3)*d*.129,w+.014,h-.32,.06,slate,crate);
            box((i-3)*w*.129,h/2,0,.06,h-.32,d+.014,slate,crate);
          }
          for(const k of [-1,1])box(s*(w/2-.05),h/2,k*(d/2-.05),.14,h,.14,dark,crate);
          for(const y of [.23,h-.23])box(0,y,0,w+.04,.08,d+.04,amber,crate);
          box(s*(w/2+.035),h-.09,0,.02,.038,d*.62,mint,crate);
          box(0,h-.09,s*(d/2+.035),w*.6,.038,.02,mint,crate);
        }
      }
    }

    // The same two-handed toy and its animated energy meter are seen through both lenses.
    function makePlayer(echo=false){
      const owner=group(0,0,0,root);
      const rig=group(0,0,0,owner),toy=group(0,0,0,rig),rings=[],meter=[];
      function drum(z,r,len,m){
        const piece=cyl(0,0,z,r,r,len,m,20,toy);piece.rotation.x=Math.PI/2;return piece;
      }
      ball(0,0,.053,.177,.154,.192,teal,toy);
      box(0,.008,.056,.316,.154,.359,ice,toy);
      box(0,-.043,.135,.315,.055,.39,dark,toy);
      drum(-.108,.141,.074,dark);drum(-.15,.117,.04,slate);
      drum(-.174,.09,.017,black);hoop(toy,0,0,-.19,.068,.009,mint);
      for(const s of [-1,1])box(s*.117,.026,-.163,.016,.065,.012,amber,toy);
      // A white droplet crest, stripe and five visible illuminated charge cells.
      ball(0,.014,-.195,.024,.034,.006,mint,toy);
      box(0,.133,.052,.19,.065,.291,dark,toy);
      for(let i=0;i<5;i++)meter.push(box(0,.169,-.06+i*.054,.126,.011,.034,mint,toy));
      for(const s of [-1,1]){
        box(.17*s,.014,.05,.034,.086,.21,teal,toy);
        box(.19*s,.013,.052,.009,.031,.157,mint,toy);
        box(.14*s,.084,.127,.035,.038,.29,amber,toy);
      }
      drum(.26,.149,.17,teal);drum(.21,.16,.043,dark);
      drum(.312,.142,.057,ice);drum(.466,.097,.24,mint);
      for(const z of [.365,.438,.511])rings.push(hoop(toy,0,0,z,.123,.024,teal));
      drum(.577,.137,.087,dark);drum(.625,.122,.042,ice);
      hoop(toy,0,0,.65,.104,.017,mint);
      const pearl=ball(0,0,.653,.081,.081,.063,white,toy);
      const muzzle=group(0,0,.701,toy),flash=halo(pearl,.17,echo?"#ad92ff":"#33ffd7",owner);
      const pulseLight=new T.PointLight(0x6effeb,0,2.75,1.8);owner.add(pulseLight);
      const anchors=[new V(-.02,-.147,.008),new V(.174,-.121,.312)];
      for(const [i,at] of anchors.entries()){
        const band=group(at.x,at.y,at.z,toy);
        box(0,0,0,.095,.176,.087,dark,band);
        if(i)box(-.084,.033,0,.218,.059,.089,teal,band);
      }
      function segment(){
        const part=cyl(0,0,0,.083,.098,1,tint,12,rig);
        return (a,b,m)=>{
          part.visible=a.distanceToSquared(b)>.00001;
          if(!part.visible)return;
          part.material=m;
          part.position.copy(a).lerp(b,.5);
          part.quaternion.setFromUnitVectors(new V(0,1,0),b.clone().sub(a).normalize());
          part.scale.y=a.distanceTo(b);
        };
      }
      const arms=anchors.map((_,i)=>{
        const upper=segment(),lower=segment(),hand=group(0,0,0,rig);
        ball(0,0,0,.093,.105,.099,paw,hand);
        for(let k=0;k<4;k++)ball((i?-.04:.04),.047-k*.031,.054,.063,.022,.043,paw,hand);
        ball(i?-.045:.045,.055,-.022,.061,.038,.062,paw,hand);
        const cuff=cyl(0,0,0,.105,.104,.083,dark,14,rig);
        cyl(0,.003,0,.107,.107,.026,mint,14,cuff);
        return {upper,lower,hand,cuff};
      });
      const clearPart=[];
      rig.traverse(o=>{if(o.isMesh){o.castShadow=false;clearPart.push(o);}});
      if(echo){
        const glow=mat(0xb791ff,true),glass=new T.MeshStandardMaterial({color:0x7766cb,transparent:true,opacity:.78});
        for(const o of clearPart)o.material=o.material===mint||o.material===white?glow:glass;
      }
      const hearts=[];
      if(avatar==="nailong"&&!echo){
        const heart=new T.Shape();
        heart.moveTo(0,-1);heart.bezierCurveTo(-2, .37,-.65,1.56,0,.53);
        heart.bezierCurveTo(.65,1.56,2,.37,0,-1);
        const shape=new T.ExtrudeGeometry(heart,{depth:.12,bevelEnabled:false,curveSegments:8});
        for(const color of [0xff7888,0xffd961,0xff96ac,0xffd961]){
          const spark=obj(shape,mat(color,true),0,0,0,owner);
          spark.castShadow=false;hearts.push(spark);
        }
      }
      function player(m,t,cam){
        const fp=m.first,zoom=m.zoom,kick=m.kick;
        const stride=m.player.walking?Math.sin(m.stride)*m.motion:0;
        const swing=.018*stride,dip=m.recharge?Math.sin(m.recharge*Math.PI/1.5):0;
        const u=1-m.trick/EchoPort.danceDuration;
        const dance=m.trick?Math.sin(u*Math.PI):0,wave=dance*Math.sin(2*TAU*u);
        const hop=dance*Math.abs(Math.sin(2*TAU*u)),joy=Math.sin(Math.PI*m.hit/.33);
        if(m.nailong){
          // The mesh and toy share this local pose. No movement of the actual player or camera.
          m.player.flair={
            phase:m.stride,roll:.097*stride+.157*wave+(m.player.pivot?.lean||0),
            lean:-.049*kick-.063*joy-.066*hop+.11*dip,
            turn:.35*wave-.08*stride-(m.status==="ready"?.18*dance:0),
            bounce:.055*Math.abs(stride)+.183*hop+.078*joy+.014*kick,
            squeeze:.044*hop+.018*joy+.014*kick,
            squint:Math.max(joy,wave*wave,dip*.6,m.player.roll?.55:0)
          };
        }
        if(fp){
          const height=2/cam.projectionMatrix.elements[5];
          const scale=Math.min(.55,height*.37,height*cam.aspect*.41);
          rig.position.copy(cam.position);rig.quaternion.copy(cam.quaternion);
          rig.rotateY(Math.PI);rig.scale.setScalar(scale);
          const side=Math.min(1,cam.aspect*1.08);
          toy.position.set((-.43+zoom*.27)*side+swing,-.39+.078*zoom+.013*Math.abs(stride)-.089*dip,1.06-.068*kick);
          toy.rotation.set(-.205-.04*zoom-kick*.068+.12*dip,.213-zoom*.1,-.16*dip,"YXZ");
          if(m.cursor){
            toy.rotation.y-=Math.atan(m.cursor.x/cam.projectionMatrix.elements[0])*.75;
            toy.rotation.x-=Math.atan(m.cursor.y/cam.projectionMatrix.elements[5])*.72;
          }
          if(m.nailong){
            toy.position.x+=.071*wave+.028*stride;
            toy.position.y+=.05*hop+.028*joy+.019*Math.abs(stride);
            toy.rotation.z+=.25*wave+.055*stride+.049*kick;
          }
        }else{
          rig.position.copy(m.player);rig.rotation.set(0,m.player.angle,(m.player.pivot?.lean||0)*.27,"YXZ");rig.scale.setScalar(1);
          const center=avatar==="mint"?1.005:1.235;
          toy.position.set(-.32,center+.04*zoom+.018*Math.abs(stride)-.092*dip,.426-.052*kick);
          toy.rotation.set((m.aimTilt??m.tilt)*.78-.055-.076*kick+.142*dip,.054+(m.twist||0),-.09*dip,"YXZ");
          if(m.nailong){
            const f=m.player.flair;
            rig.rotation.set(f.lean,m.player.angle+f.turn,f.roll,"YXZ");
            rig.position.y+=f.bounce;
            rig.scale.set(1+f.squeeze,1-f.squeeze,1+f.squeeze);
            toy.rotation.x+=(m.status==="ready"?.146:-.062)*hop-.047*kick;
            toy.rotation.z+=.133*wave;
          }
        }
        if(m.raise!=null){
          toy.position.y-=(1-m.raise)*(fp?.48:.32);
          toy.rotation.x+=(1-m.raise)*.63;
        }
        if(!fp&&m.player.giant)rig.scale.multiplyScalar(1.32);
        for(const o of clearPart){o.receiveShadow=!fp;o.frustumCulled=!fp;}
        meter.forEach((bar,i)=>bar.material=m.recharge?sun:i<(1-m.heat)*5?mint:slate);
        rings.forEach((r,i)=>{r.material=m.recharge?amber:teal;r.position.z=.365+i*.073+kick*.022*(i-1);});
        pearl.scale.setScalar(.081+.036*kick);
        const grips=anchors.map(a=>a.clone().applyQuaternion(toy.quaternion).add(toy.position));
        m.grips=grips;
        arms.forEach(({upper,lower,hand,cuff},i)=>{
          const side=i?1:-1,wrist=grips[i];
          const shoulder=fp?new V(side*.77,-.71,.17):new V(side*.253,avatar==="mint"?.9:1.35,0);
          const elbow=shoulder.clone().lerp(wrist,.48);
          elbow.y-=fp?.052:.148;elbow.z-=.066;elbow.x+=side*.08;
          const hide=!fp&&avatar==="nailong";
          const size=hide?.001:1;
          if(hide)elbow.copy(shoulder);
          upper(shoulder,elbow,tint);lower(hide?wrist:elbow,wrist,tint);
          hand.position.copy(wrist);hand.scale.setScalar(hide?.9:1);
          cuff.position.copy(wrist).lerp(elbow,.29);
          cuff.scale.setScalar(size);
          cuff.quaternion.setFromUnitVectors(new V(0,1,0),wrist.clone().sub(elbow).normalize());
        });
        rig.updateMatrixWorld(true);
        m.tip=muzzle.getWorldPosition(new V());flash();
        pulseLight.position.copy(m.tip);pulseLight.intensity=.6+kick*6.9;
        hearts.forEach((heart,i)=>{
          const a=(u-i*.085)/.74,side=i%2?1:-1;
          heart.visible=!!m.trick&&a>0&&a<1;
          if(!heart.visible)return;
          const size=Math.sin(a*Math.PI),offset=.31+a*.30+(i<2?0:.218);
          if(fp){
            const radius=.44+.16*a+(i<2?-.08:.1);
            heart.position.set(side*radius*Math.min(.96,cam.aspect)/cam.projectionMatrix.elements[5],-.25+.61*a,-1);
            cam.localToWorld(heart.position);
          }else{
            heart.position.set(0,1.57+.49*a,0);rig.localToWorld(heart.position);
            heart.position.addScaledVector(new V().setFromMatrixColumn(cam.matrixWorld,0),side*offset);
          }
          heart.scale.setScalar((fp?.039:.082)*size);
          heart.quaternion.copy(cam.quaternion);heart.rotateZ(.27*side*Math.cos(TAU*a));
        });
      }
      return {root:owner,draw:player};
    }

    // Inflate the supplied character mesh once. Rounded paws, short feet and an oversized
    // face give the floating toys a different silhouette from the playable character.
    const balloon=new T.BufferGeometry(),source=NailongMesh[0],points=[];
    for(let j=0;j<source.points.length;j+=3){
      const x=source.points[j]/1e4,y=source.points[j+1]/1e4,z=source.points[j+2]/1e4;
      let h=EchoSim.clamp((y-1.36)/.33,0,1);h=h*h*(3-2*h);
      const yy=y<.6?-.416+(y-.6)*.22:(y-1.14)*.77+Math.max(0,y-1.5)*.30;
      points.push(x*(1.03+.80*h),yy,z*(1.10+.52*h));
    }
    balloon.setAttribute("position",new T.Float32BufferAttribute(points,3));
    balloon.setIndex(source.faces);balloon.computeVertexNormals();
    const gold=new T.MeshStandardMaterial({color:0xffcf38,emissive:0x603800,emissiveIntensity:.35,roughness:.27});
    const cream=mat(0xffebbe),lime=mat(0xc4e882),blush=mat(0xff8b57,true),iris=mat(0x323224);
    const targetPaint=match?[gold,gold,gold]:[];
    const balloons=targetPaint.map((paint,i)=>{
      const floating=group(0,0,0,root),body=group(0,0,0,floating);
      const ribbon=[red,teal,mat(0x9878e0)][i];
      obj(balloon,paint,0,0,0,body);
      ball(0,-.123,.264,.262,.249,.177,cream,body);
      const eyes=[],happy=[];
      for(const s of [-1,1]){
        const eye=group(s*.169,.477,.22,body);
        ball(0,0,0,.099,.105,.078,lime,eye);
        ball(0,0,.037,.074,.087,.069,iris,eye);
        ball(-.018,.037,.101,.023,.026,.017,white,eye);
        eyes.push(eye);
        const lid=obj(new T.TorusGeometry(.049,.015,5,10,Math.PI),iris,s*.169,.45,.28,body);
        happy.push(lid);
        ball(s*.201,.382,.185,.055,.028,.037,blush,body);
        const bow=ball(s*.091,-.535,.034,.095,.059,.065,ribbon,body);
        bow.rotation.z=s*.28;
      }
      const smile=obj(new T.TorusGeometry(.071,.014,6,14,Math.PI*.84),iris,0,.423,.306,body);
      smile.rotation.z=Math.PI*1.08;
      ball(0,-.544,.074,.057,.061,.051,ribbon,body);
      const tail=group(0,-.55,0,body);
      beam(0,0,0,.04,-.13,0,.012,cream,tail,true);
      beam(.04,-.13,0,-.025,-.25,0,.012,cream,tail,true);
      ball(-.025,-.25,0,.034,.048,.035,ribbon,tail);
      const orbit=hoop(floating,0,0,-.03,.645,.012,sun);
      const tabs=[];
      for(let j=0;j<3;j++){
        tabs.push(obj(new T.TorusGeometry(.675,.023,6,9,.59),sun,0,0,0,floating));
      }
      const shadow=obj(new T.CircleGeometry(.43,18),new T.MeshBasicMaterial({color:0x062032,transparent:true,opacity:.39,depthWrite:false}),0,0,0,root);
      shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;
      return (m,t,camera)=>{
        const b=m.bots[i],intro=match&&m.status==="ready"&&!m.first;
        floating.visible=intro?i===0:b.active;shadow.visible=false;
        if(!floating.visible)return;
        if(intro){
          const portrait=camera.aspect<1,d=4.25,h=2*d/camera.projectionMatrix.elements[5];
          floating.position.set(Math.min(h*camera.aspect*.284,h*.53),(portrait?.248:.143)*h,-d);
          camera.localToWorld(floating.position);
          floating.scale.setScalar(portrait?.62:1.02);
        }else{
          floating.position.copy(b.p);floating.scale.setScalar(b.size??.96);
        }
        floating.lookAt(camera.position);
        const pop=EchoSim.clamp((1.22-b.tag)/.76,0,1);
        const bounce=Math.sin(Math.PI*pop);
        const squeezed=.19*Math.sin(2*Math.PI*pop)*bounce;
        body.rotation.y=pop*TAU;
        body.rotation.z=Math.sin(4*t+i)*.098+b.v.z*.078;
        body.position.y=.25*bounce;
        body.scale.set(1+squeezed,1-squeezed,1+squeezed);
        tail.rotation.z=.45*Math.sin(5*t+i);
        const joyful=b.tag>.12;
        for(const e of eyes)e.visible=!joyful;
        for(const e of happy)e.visible=joyful;
        const color=b.tag||b.locked?mint:b.charge?white:b.trim||sun;
        orbit.visible=!intro;orbit.material=color;
        for(const [j,s] of tabs.entries()){
          s.visible=!intro;s.material=color;s.rotation.z=j*TAU/3+t*(b.charge?3:1.15);
        }
        orbit.scale.setScalar(1+(b.charge?.15*Math.sin(t*21):0));
        if(!match)return;
        shadow.visible=!intro&&m.walkable(b.p.x,b.p.z);
        shadow.position.set(b.p.x,m.height(b.p.x)+.037,b.p.z);
        shadow.rotation.y=b.p.x>a&&b.p.x<kit.level.car[1]?Math.atan2(rise,run):0;
      };
    });
    const lights=[mint,sun].map((material,i)=>{
      const o=new T.PointLight(i?0xff6e32:0x49ffe5,0,3.3,1.8);root.add(o);return o;
    });
    const violet=mat(0xc4a4ff,true);
    const balls=Array.from({length:match?20:4},()=>{
      const node=group(0,0,0,root);
      const shell=ball(0,0,0,.134,.134,.134,mint,node);
      ball(.028,.033,0,.102,.102,.102,white,node);
      const trail=cyl(0,0,-.209,.073,.015,.39,mint,8,node);
      trail.rotation.x=Math.PI/2;
      const lamp={position:node.position,color:"#61ffeb",radius:.54,fixture:node,arena:!!match,owner:root};
      lamps.push(lamp);
      return o=>{
        node.visible=!!o;
        if(!o)return;
        node.position.copy(o.p);node.lookAt(o.p.clone().add(o.v));
        node.scale.setScalar(o.mine?.83:1.27);
        lamp.color=o.echo?"#ae85ff":o.mine?"#54ffe4":"#ff913d";shell.material=trail.material=o.echo?violet:o.mine?mint:sun;
      };
    });
    const sparkles=Array.from({length:6},()=>{
      const burst=group(0,0,0,root),wave=hoop(burst,0,0,0,1,.031,mint);
      const dots=Array.from({length:9},()=>ball(0,0,0,.034,.034,.034,white,burst));
      return (s,camera)=>{
        burst.visible=!!s;if(!s)return;
        const progress=s.age/.35;
        burst.position.copy(s.p);burst.quaternion.copy(camera.quaternion);
        wave.material=s.mine?mint:sun;wave.scale.setScalar(.13+.56*progress);
        dots.forEach((o,j)=>{
          const r=progress*(.52+.28*Math.sin(j*2.15))+.12;
          o.position.set(r*Math.cos(j*TAU/9),r*Math.sin(j*TAU/9)-.24*progress**2,0);
          o.scale.setScalar(.046*(1-progress));
        });
      };
    });
    function effects(m,time,camera){
      for(const draw of balloons)draw(m,time,camera);
      balls.forEach((draw,i)=>draw(m.orbs[i]));
      sparkles.forEach((draw,i)=>draw(m.sparks[i],camera));
      lights.forEach((o,i)=>{
        const orb=m.orbs.find(v=>v.mine===!i);
        o.intensity=orb?6.4:0;if(orb)o.position.copy(orb.p);
      });
    }
    if(!match)return EchoPort.relay(kit,root,makePlayer,effects);
    const player=makePlayer(),steps=new EchoPort.TurnSteps();
    let last=null;
    return {root,draw(m,t,cam){
      m.player.pivot=null;
      if(!m.motion||last===null||t<last)steps.reset(m.player.angle);
      else steps.update(m.player,Math.min(.1,t-last));
      last=t;player.draw(m,t,cam);effects(m,t,cam);
    }};
  }
  EchoPort.build=build;
})();
