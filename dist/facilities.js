/* Cutaway pumpworks and reactor. Their decks and interlocks follow the simulation floor plans. */
(() => {
  "use strict";
  const T=THREE;
  function buildFacility(level,kit){
    if(level.expert)return buildExpertScene(level,kit);
    const {fixed,live,mat,obj,box,cyl,ball,beam,group,plate,rail,label,crate,band}=kit;
    const reactor=level.id===3;
    const ink=mat(0x1c2935),steel=mat(0x546974),edge=mat(0x93a4a7),dark=mat(0x314351),pale=mat(0xb8c8c4);
    const green=mat(0x4a9c97),sea=mat(0x286f78),brass=mat(0xb88f49),gold=mat(0xeabc60),wine=mat(0x774052);
    const hot=mat(0xff666d,true),cold=mat(0x80f3e0,true),amber=mat(0xffc96e,true),violet=mat(0xd1b2ff,true);
    const ground=reactor?EchoCampaign.rampHeight:()=>0;
    const water=mat(0x266370),ceramic=mat(0xc3c3ba),mauve=mat(0x80758e);
    function torus(x,y,z,r,t,m,parent=fixed,axis="y",segments=24){
      const o=obj(new T.TorusGeometry(r,t,6,segments),m,x,y,z,parent);
      if(axis==="y")o.rotation.x=Math.PI/2;
      if(axis==="x")o.rotation.y=Math.PI/2;
      return o;
    }
    function lamp(x,y,z,r,m,parent=fixed){cyl(x,y,z,r,r,.085,m,12,parent);}
    function conduit(a,b,r,m,parent=fixed){return beam(...a,...b,r,m,parent,true);}
    function deck(rect,floorMat){
      const [x0,x1,z0,z1]=rect,w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2,y=ground(x);
      plate(x,y-.35,z,w,d,.64,.24,dark);plate(x,y-.072,z,w+.04,d+.04,.105,.21,edge);
      plate(x,y-.017,z,w,d,.065,.18,floorMat);
      const nx=Math.max(1,Math.floor(w/1.30)),nz=Math.max(1,Math.floor(d/1.4));
      for(let i=1;i<nx;i++)box(x0+i*w/nx,y+.019,z,.031,.013,d-.26,dark);
      for(let i=1;i<nz;i++)box(x,y+.019,z0+i*d/nz,w-.28,.013,.028,dark);
      for(let i=0;i<nx;i++){
        const xx=x0+(i+.5)*w/nx;
        box(xx,y-.31,z1+.015,Math.min(.84,w/nx-.16),.18,.04,ink);
        box(xx,y-.30,z1+.043,.25,.048,.018,reactor?violet:cold);
        for(const zz of [z0+.24,z1-.24])cyl(xx,y+.032,zz,.045,.045,.018,steel,6);
      }
    }
    // Sloped deck strips keep feet, floor markings and laser emitters on the same plane.
    function span(x0,x1,z,width,thickness,m,dy=0,parent=fixed){
      const y0=ground(x0),y1=ground(x1),length=Math.hypot(x1-x0,y1-y0);
      const o=box((x0+x1)/2,(y0+y1)/2+dy-thickness/2,z,length,thickness,width,m,parent);
      o.rotation.z=Math.atan2(y1-y0,x1-x0);return o;
    }
    function bridge(rect,safetyRails){
      const [x0,x1,z0,z1]=rect,z=(z0+z1)/2,width=z1-z0;
      span(x0,x1,z,width,.20,steel);
      for(let x=x0+.10;x<x1-.04;x+=.20)box(x,ground(x)+.018,z,.105,.025,width-.13,reactor?mauve:edge);
      for(const zz of [z0+.04,z1-.04]){
        span(x0,x1,zz,.105,.29,dark,-.05);
        span(x0,x1,zz,.055,.03,reactor?violet:brass,.035);
        if(!safetyRails)continue;
        for(const x of [x0+.12,x1-.12])box(x,ground(x)+.36,zz,.06,.70,.06,gold);
        conduit([x0+.1,ground(x0+.1)+.70,zz],[x1-.1,ground(x1-.1)+.70,zz],.047,brass);
      }
    }
    function tank(x,z,r,h){
      cyl(x,.10,z,r*1.13,r*1.18,.20,steel,20);cyl(x,.31,z,r*.91,r*1.06,.23,dark,20);
      cyl(x,.40+h*.50,z,r,r,h,green,24);
      for(const y of [.48,.40+h*.48,.30+h]){cyl(x,y,z,r*1.045,r*1.045,.11,pale,24);torus(x,y+.085,z,r*1.01,.037,steel);}
      ball(x,h+.42,z,r,.38,r,sea);
      cyl(x,h+.78,z,r*.36,r*.48,.14,edge,16);torus(x,h+.86,z,r*.29,.045,brass);
      box(x,h*.55+.4,z+r+.012,.17,h*.62,.065,ink);box(x,h*.58+.4,z+r+.06,.07,h*.41,.027,cold);
      for(let y=.52;y<h+.10;y+=.26)box(x+.17,y,z+r+.022,.11,.028,.03,pale);
      // Brass-rimmed dial, feed pipe and fasteners on the inspection flange.
      const cy=h*.72+.4;
      const face=cyl(x,cy,z+r+.14,.191,.19,.084,ceramic,24);
      face.rotation.x=Math.PI/2;
      torus(x,cy,z+r+.182,.186,.026,brass,fixed,"z");
      for(let i=-4;i<=4;i++){
        const a=i*Math.PI/6;
        box(x+.144*Math.sin(a),cy+.144*Math.cos(a),z+r+.185,.015,.045,.012,i>2?wine:ink).rotation.z=-a;
      }
      beam(x,cy,z+r+.20,x+.081,cy+.072,z+r+.20,.018,wine);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        cyl(x+.42*r*Math.cos(a),h+.86,z+.42*r*Math.sin(a),.039,.039,.062,dark,6);
      }
      conduit([x-.65*r,.22,z+.90*r],[x-.65*r,h+.55,z+.90*r],.10,brass);
    }
    function pumpMotor(x,z){
      plate(x,.14,z,1.91,1.57,.28,.16,dark);
      const motor=cyl(x,.78,z,.49,.49,1.42,green,16);motor.rotation.z=Math.PI/2;
      for(let i=0;i<8;i++){
        const o=cyl(x-.60+i*.17,.78,z,.51,.51,.043,sea,16);o.rotation.z=Math.PI/2;
      }
      const cap=cyl(x+.75,.78,z,.35,.45,.17,brass,16);cap.rotation.z=Math.PI/2;
      // Inlet guard on the pump's exposed end.
      cyl(x-.72,.78,z,.435,.435,.048,ink,24).rotation.z=Math.PI/2;
      torus(x-.753,.78,z,.413,.045,edge,fixed,"x");
      torus(x-.768,.78,z,.275,.015,steel,fixed,"x");
      for(let j=0;j<6;j++)box(x-.773,.78,z,.021,.79,.023,edge).rotation.x=j*Math.PI/6;
      cyl(x-.797,.78,z,.107,.121,.087,brass,12).rotation.z=Math.PI/2;
      box(x,.89,z+.40,.57,.22,.10,pale);box(x,.88,z+.46,.31,.07,.016,ink);
      for(const dx of [-.59,.59])box(x+dx,.32,z,.26,.32,1.0,steel);
    }
    function handwheel(p,letter){
      const x=p.x,z=p.z-.66;
      plate(x,.11,z,1.38,1.05,.19,.14,dark);box(x,.61,z,.62,.94,.49,green);
      box(x,.72,z+.26,.47,.32,.06,steel);const pivot=group(x,1.22,z+.29,live);
      torus(0,0,0,.43,.065,brass,pivot,"z");torus(0,0,0,.37,.032,gold,pivot,"z");
      for(let i=0;i<3;i++){const a=i*Math.PI/3;beam(-Math.cos(a)*.37,-Math.sin(a)*.37,0,Math.cos(a)*.37,Math.sin(a)*.37,0,.048,brass,pivot);}
      ball(0,0,.03,.12,.12,.09,edge,pivot);ball(.30,.22,.085,.065,.064,.12,ink,pivot);
      label(letter,x,.67,z+.301,.28,.27,{color:"#f3dfaa"});
      return pivot;
    }
    function portal(gate,isIris){
      const {x,z,half}=gate,y=ground(x),height=isIris?2.48:2.13;
      for(const sign of [-1,1]){
        const zz=z+sign*(half+.04);
        box(x,y+.12,zz,.65,.24,.46,dark);
        box(x,y+height*.53,zz,.34,height,.31,isIris?mauve:green);
        box(x+.185,y+height*.55,zz,.067,height*.8,.17,steel);
        box(x-.18,y+height*.86,zz,.055,.27,.17,isIris?violet:cold);
      }
      box(x,y+height+.10,z,.40,.23,half*2+.48,isIris?ceramic:brass);
      const moving=group(x,y,z,live);
      if(isIris){
        for(let n=0;n<5;n++)box(0,.25+n*.44,0,.22,.36,half*1.88,mauve,moving);
        box(.14,1.04,0,.055,1.42,.11,violet,moving);
      }else{
        box(0,.98,0,.23,1.93,half*1.90,sea,moving);
        for(let n=0;n<5;n++)box(.135,.24+n*.36,0,.07,.105,half*1.85,edge,moving);
        for(const sign of [-1,1])box(.15,1.02,sign*half*.77,.095,1.8,.13,brass,moving);
        label(gate.id==="alpha"?"W":"E",.173,1.14,0,.42,.48,{face:"side",parent:moving});
      }
      for(const side of [-1,1]){
        box(-.143,1.05,side*half*.78,.072,1.9,.087,isIris?steel:brass,moving);
        for(const y of [.23,1.84])box(-.174,y,side*half*.78,.037,.24,.158,edge,moving);
      }
      for(let i=0;i<5;i++){
        const cy=isIris?.25+i*.44:.24+i*.36;
        box(-.127,cy,0,.046,.146,half*1.43,isIris?wine:dark,moving);
        box(-.154,cy+.056,0,.036,.029,half*1.42,edge,moving);
      }
      box(-.158,1.1,0,.067,.087,half*.79,isIris?violet:cold,moving);
      return {moving,base:y,travel:height+.04};
    }
    function plinth(x,y,z,accent){
      cyl(x,y+.12,z,.75,.90,.24,dark,8);cyl(x,y+.32,z,.60,.71,.18,edge,8);
      cyl(x,y+.56,z,.46,.53,.36,steel,8);cyl(x,y+.79,z,.46,.49,.09,accent,8);
    }
    const gates=level.gates.map(g=>portal(g,reactor)),rotors=[],pads=[],emitters=[],feeds=[];
    let prize,rotorA,rotorB,signalNeedle,energyLevel;
    if(!reactor){
      plate(0,-1.33,0,21.42,12.06,.44,.48,ink);
      plate(0,-1.04,0,21.28,11.95,.17,.45,sea);
      for(const [left,right] of [[-4.03,-1.79],[2.48,5.06]]){
        const mid=(left+right)/2,w=right-left;
        box(mid,-.57,0,w,.12,11.62,water);
        // These two local cooling channels are separate from the city horizon.
        const bed=DepotArt.surface(192,768),rand=DepotArt.seeded(Math.floor(8700+mid*10));
        const shade=bed.createLinearGradient(0,0,192,0);
        shade.addColorStop(0,"#123045");shade.addColorStop(.45,"#287982");shade.addColorStop(1,"#173146");
        bed.fillStyle=shade;bed.fillRect(0,0,192,768);
        for(let j=0;j<2100;j++){
          bed.fillStyle=j%2?"#96dacd4a":"#12324c4d";bed.fillRect(rand()*192,rand()*768,rand()*11,1);
        }
        const map=new T.CanvasTexture(bed.canvas);map.colorSpace=T.SRGBColorSpace;map.userData.prefilter=true;
        const channel=obj(new T.PlaneGeometry(w,11.62),new T.MeshBasicMaterial({map}),mid,-.497,0);
        channel.name="cooling-channel";channel.rotation.x=-Math.PI/2;channel.castShadow=false;
        for(const z of [-5.15,4.86])conduit([left+.12,-.35,z],[right-.12,-.35,z],.16,steel);
        for(const x of [left+.10,right-.10])conduit([x,-.33,-5.32],[x,-.33,5.29],.06,sea);
      }
      level.platforms.forEach(r=>deck(r,mat(0x829c99)));
      level.bridges.forEach(r=>bridge(r,true));
      // Service ladders descend beside the crossings into the two water channels.
      for(const [x,z] of [[-3.90,.50],[5.00,.28]]){
        for(const zz of [z-.24,z+.24])conduit([x,.44,zz],[x,-.55,zz],.044,edge);
        for(let yy=-.42;yy<.42;yy+=.24)conduit([x,yy,z-.25],[x,yy,z+.25],.035,brass);
      }
      tank(-8.68,-4.20,1.09,3.64);tank(.05,-4.19,.91,2.84);tank(7.36,4.06,.79,1.74);
      pumpMotor(8.60,-4.20);pumpMotor(-8.78,1.56);
      // A continuous intake header and pressure instruments run along the rear quay.
      conduit([-9.62,2.22,-5.48],[8.92,2.22,-5.48],.24,green);
      conduit([-9.62,2.64,-5.48],[8.92,2.64,-5.48],.092,brass);
      for(let x=-9.5;x<9.3;x+=1.31){
        conduit([x,2.22,-5.48],[x+.10,2.22,-5.48],.28,edge);
        if(x>-1.3&&x<1.4||x< -4.1||x>5.1){box(x,1.0,-5.53,.13,2.05,.18,dark);box(x,.11,-5.53,.36,.18,.39,steel);}
      }
      for(const x of [-8.65,.05,7.34])conduit([x,2.2,-5.48],[x,2.2,-4.28],.18,sea);
      rotors.push(handwheel(level.points.alpha,"A"),handwheel(level.points.beta,"B"));
      for(const [r,tag] of [[level.platforms[0],"P / 02"],[level.platforms[1],"MID"],[level.platforms[2],"TIDE"]]){
        label(tag,(r[0]+r[1])/2,.039,4.76,1.73,.44,{face:"floor",color:"#d6dcbf",italic:true});
      }
      for(const [x,z1,z2] of [[-3.99,-5.44,1.27],[-3.99,3.89,5.39],[-1.83,-5.44,1.27],[2.51,-.90,5.39],[5.04,-.90,5.39]])rail(x,z1,x,z2,.04,brass);
      rail(-9.76,5.51,-5.03,5.51,.04,steel);rail(5.40,5.51,9.93,5.51,.04,steel);
      const p=level.points.goal,z=p.z-.48;plinth(p.x,0,z,cold);
      const chassis=group(p.x,0,z);
      for(const side of [-1,1]){beam(side*.62,.29,0,side*.57,1.71,0,.10,brass,chassis);box(side*.57,1.62,0,.14,.09,.15,cold,chassis);}
      prize=group(p.x,1.43,z,live);
      torus(-.17,0,0,.214,.067,amber,prize,"z",12);box(.20,0,0,.52,.102,.10,gold,prize);
      box(.36,-.10,0,.092,.18,.10,amber,prize);box(.47,-.08,0,.067,.13,.10,brass,prize);
      // The large dial reads the same equalisation value as the HUD.
      const dialX=6.48,dialY=1.72,dialZ=-4.84;
      const face=cyl(dialX,dialY,dialZ,.72,.72,.24,edge,24);face.rotation.x=Math.PI/2;
      const darkFace=cyl(dialX,dialY,dialZ+.15,.59,.59,.055,ink,24);darkFace.rotation.x=Math.PI/2;
      for(let n=0;n<9;n++){const a=.50+n*.27;box(dialX+Math.cos(a)*.47,dialY+Math.sin(a)*.47,dialZ+.19,.045,.072,.02,pale);}
      box(dialX,.69,dialZ,.20,1.36,.23,steel);
      signalNeedle=group(dialX,dialY,dialZ+.215,live);box(.218,0,0,.435,.056,.025,amber,signalNeedle);
    }else{
      // A dark service trench below the ascending gantry makes its elevation readable.
      plate(0,-1.48,0,21.5,11.64,.38,.63,ink);plate(0,-1.18,0,21.26,11.40,.20,.56,dark);
      for(let x=-.96;x<6.32;x+=.61){
        box(x,-.97,0,.25,.15,8.56,ink);box(x,-.876,-2.57,.08,.036,1.98,mat(0x79505c));
      }
      for(const z of [-3.39,3.39])conduit([-1.9,-.72,z],[7.07,-.72,z],.13,mauve);
      for(const r of level.platforms)deck(r,mat(r[0]>0?0x9b98a0:0x8b8c99));
      // Tie the raised containment deck into the trench foundations.
      for(const x of [6.71,9.94])for(const z of [-2.88,2.86]){
        box(x,.03,z,.31,2.04,.36,steel);box(x,-.90,z,.62,.22,.64,dark);
        box(x,.94,z,.65,.21,.63,edge);box(x,-.43,z+.19,.30,.15,.045,wine);
      }
      for(const z of [-2.88,2.86]){
        beam(6.74,-.75,z,9.88,.88,z,.13,steel);
        beam(6.74,.88,z,9.88,-.75,z,.11,mauve);
      }
      level.bridges.forEach(r=>bridge(r,false));
      for(const x of [-.62,2.80,5.78]){
        for(const z of [-.78,.78]){
          box(x,(ground(x)-1.04)/2,z,.17,ground(x)+1.04,.20,steel);
          box(x,-.94,z,.39,.15,.38,edge);
        }
      }
      for(const z of [-.93,.93]){conduit([-.89,ground(-.89)-.21,z],[6.18,ground(6.18)-.21,z],.08,pale);}
      rail(-9.95,5.40,-3.09,5.40,.04,steel);rail(-10.11,-3.30,-10.11,4.36,.04,steel);
      rail(6.63,3.19,10.06,3.19,1.70,mauve);
      for(const x of [-9.17,-3.93]){
        const z=-4.36;
        plate(x,.16,z,1.73,1.46,.31,.17,dark);
        for(const xx of [x-.40,x+.40]){
          cyl(xx,1.55,z,.29,.36,2.65,ceramic,12);
          for(let j=0;j<5;j++)cyl(xx,.68+j*.43,z,.334,.334,.10,mauve,12);
          cyl(xx,2.94,z,.20,.31,.17,violet,12);
        }
      }
      for(const [i,id] of ["alpha","beta"].entries()){
        const p=level.points[id];
        cyl(p.x,.053,p.z,1.04,1.09,.14,dark,8);
        torus(p.x,.135,p.z,.91,.047,pale,fixed,"y",8);
        const unit=group(p.x,0,p.z,live);
        cyl(0,.165,0,.80,.88,.15,mauve,8,unit);
        const indicator=torus(0,.25,0,.63,.052,amber,unit,"y",8);
        label(i?"B":"A",0,.258,0,.39,.46,{face:"floor",parent:unit,color:"#f8f4dc"});
        pads.push({unit,indicator});
        const side=i?1:-1;
        const path=[[p.x,.052,p.z+side*.84],[p.x,.052,p.z+side*1.26],[-2.23,.052,p.z+side*1.26],[-2.23,.052,side*.51],[-1.68,.052,side*.51]];
        const lights=[];
        for(let k=0;k<path.length-1;k++){
          const a=path[k],b=path[k+1];conduit(a,b,.063,steel);
          lights.push(conduit([a[0],.114,a[2]],[b[0],.114,b[2]],.022,mauve,live));
        }
        feeds.push(lights);
        for(let k=0;k<4;k++)lamp(p.x+(k-1.5)*.31,.059,p.z+1.19,.048,violet);
      }
      label("PHASE  03",-7.08,.04,4.71,2.82,.47,{face:"floor",color:"#d9d3d0",italic:true});
      for(const [i,b] of level.beams.entries()){
        const x=b.x,y=ground(x);const light=mat(i?0xfc6169:0xff6667,true);
        const groupBeams=group(0,0,0,live),indicators=[];
        for(const sign of [-1,1]){
          const z=sign*1.035;
          plate(x,y+.075,z,.55,.50,.15,.10,steel);
          box(x,y+.82,z,.30,1.51,.25,ceramic);box(x,y+.94,z+sign*.13,.21,.70,.05,wine);
          const lens=ball(x,y+1.32,z-sign*.075,.132,.13,.15,hot,live);indicators.push(lens);
          cyl(x,y+1.68,z,.16,.21,.11,steel,10);
        }
        for(const dy of [.36,.77,1.17]){box(x,y+dy,0,.055,.042,1.97,light,groupBeams);}
        const strip=box(x,y+.047,0,.39,.025,1.90,hot,live);
        emitters.push({group:groupBeams,strip,indicators});
      }
      const safe=level.points.shelter;
      for(const z of [-1.53,1.53]){span(2.10,3.49,z,.062,.035,cold,.044);conduit([2.12,ground(2.12)+.42,z],[3.49,ground(3.49)+.42,z],.041,edge);}
      const refugeLabel=label("SAFE",safe.x,ground(safe.x)+.065,1.08,.83,.29,{face:"floor",color:"#c1ffec"});
      refugeLabel.rotateOnWorldAxis(new T.Vector3(0,0,1),Math.atan(1.66/7.94));
      const gx=8.29,gz=-.78,gy=ground(gx),accent=mat(0xff996e,true);
      cyl(gx,gy+.15,gz,1.37,1.53,.30,dark,12);cyl(gx,gy+.36,gz,1.18,1.38,.15,ceramic,12);
      torus(gx,gy+.46,gz,1.06,.072,amber);plinth(gx,gy+.42,gz,accent);
      for(const side of [-1,1]){
        beam(gx+side*1.18,gy+.36,gz,gx+side*1.40,gy+2.55,gz,.19,ceramic);
        beam(gx+side*1.40,gy+2.55,gz,gx+side*.91,gy+3.12,gz,.18,ceramic);
        ball(gx+side*.91,gy+3.12,gz,.12,.12,.12,violet);
      }
      rotorA=torus(gx,gy+2.16,gz,1.04,.082,ceramic,live,"z",32);
      rotorB=torus(gx,gy+2.16,gz,.80,.055,violet,live,"x",32);
      prize=group(gx,gy+2.14,gz,live);const crystal=obj(new T.OctahedronGeometry(.57),mat(0xff9e75),0,0,0,prize);crystal.scale.y=1.25;
      energyLevel=box(gx,gy+.57,gz+1.24,1.53,.12,.05,violet,live);
      crate(9.13,gy+.03,-2.32,1.15,1.02,.98,steel);
    }
    function animate(game,clock){
      const idle=game.status==="ready",t=idle?clock:game.time;
      gates.forEach((gate,i)=>gate.moving.position.y=gate.base+game.gateOpen[i]*gate.travel);
      if(!reactor){
        rotors.forEach((o,i)=>{o.rotation.z=game.active(i?"beta":"alpha")?Math.sin(t*4.2)*.55:.10;});
        signalNeedle.rotation.z=2.64-game.charge*2.13;
        prize.visible=game.status!=="won";prize.rotation.y=t*.66;prize.position.y=1.45+.09*Math.sin(t*2.22);
      }else{
        pads.forEach((pad,i)=>{const active=game.active(i?"beta":"alpha");pad.unit.position.y=active?-.105:0;pad.indicator.material=active?cold:amber;for(const segment of feeds[i])segment.material=active?cold:mauve;});
        emitters.forEach((e,i)=>{const p=EchoCampaign.pulse(idle?0:t,level.beams[i].offset);
          e.group.visible=p.live;const material=p.live?hot:p.warning?amber:cold;e.strip.material=material;
          e.indicators.forEach(lens=>lens.material=material);
        });
        prize.rotation.y=t*.79;rotorA.rotation.set(.24+Math.sin(t*.61)*.34,t*.58,.25);
        rotorB.rotation.set(t*.53,1.08,.61);energyLevel.material=game.charge>=.98?cold:violet;
      }
      return 0;
    }
    return {fixed,live,animate};
  }
  globalThis.buildFacility=buildFacility;
})();
