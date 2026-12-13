/* Depot built from the walkable slabs, car and marked cargo stations. */
(() => {
  "use strict";
  function buildTransferScene(level,kit){
    const {fixed,live,mat,obj,box,cyl,beam,group,plate,rail,label,crate,band}=kit;
    const T=THREE,crew=buildDockCrew(kit),lamps=[],towers=[];
    const {steel,deckSurface}=DepotMaterials;
    const H=level.upper,P=level.points;
    const hull=steel("#243849",36),metal=steel("#4c6069",242),grate=steel("#607484",394,true);
    const edge=mat(0x9cabad),iron=mat(0x152738),ochre=steel("#ce8937",11),blue=steel("#386474",17);
    const lamp=mat(0x81ffe1,true),amber=mat(0xffc062,true),coreMat=mat(0xffde83,true),stop=mat(0xff715d,true);
    const flood=mat(0xe1f6ff,true),red=steel("#934833",99);
    function flare(x,y,z,color,radius){
      const light={position:new T.Vector3(x,y,z),color,radius};
      lamps.push(light);return light;
    }
    function deck(r,y,index){
      const [x0,x1,z0,z1]=r,x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
      plate(x,y-.35,z,w,d,.68,.10,hull);
      plate(x,y-.073,z,w+.045,d+.045,.10,.08,edge);
      const top=obj(new T.PlaneGeometry(w,d),index===3?grate:deckSurface(r,index),x,y+.008,z);
      top.rotation.x=-Math.PI/2;top.castShadow=false;
      for(const zz of [z0+.055,z1-.055])box(x,y+.018,zz,w,.044,.089,metal);
      const depth=y+2.80;
      for(const zz of [z0+.27,z1-.27]){
        for(let xx=x0+.33;xx<x1-1.06;xx+=1.31){
          beam(xx,y-.55,zz,xx+1.31,y-1.58,zz,.113,metal);
          beam(xx,y-1.58,zz,xx+1.31,y-.55,zz,.092,iron);
        }
        box(x,y-1.55,zz,w,.19,.20,hull);
        box(x,y-.62,zz,w,.16,.22,metal);
      }
      for(let xx=x0+.57;xx<x1-.2;xx+=1.34){
        box(xx,y-.32,z1,.64,.16,.085,iron);box(xx,y-.30,z1+.048,.28,.035,.018,ochre);
      }
      for(const xx of [x0+.47,x1-.47])for(const zz of [z0+.44,z1-.44]){
        cyl(xx,y-depth/2,zz,.21,.26,depth,metal,8);
        for(const yy of [y-.81,y-1.55,-1.86])cyl(xx,yy,zz,.31,.31,.115,iron,8);
      }
    }
    level.platforms.forEach((r,i)=>deck(r,i?H:0,i));
    deck(level.bridges[1],H,3);
    for(const x of [-.06,9.56,12.32,16.0])box(x,H+.04,-.72,.075,.045,.28,ochre);
    for(const z of [-5.29,5.29])rail(-.18,z,9.81,z,H,blue);
    rail(12.10,3.54,16.18,3.54,H,blue);
    rail(-10.29,-4.72,-10.29,4.62,0,metal);
    rail(-10.18,-4.75,-3.22,-4.75,0,metal);rail(-10.18,4.74,-3.18,4.74,0,metal);
    rail(12.14,-3.51,16.23,-3.51,H,metal);rail(16.27,-3.50,16.27,3.41,H,metal);
    for(const side of [-1,1]){
      rail(-3.19,side<0?-1.34:2.86,-3.19,side*4.70,0,ochre);
      rail(9.82,side*1.02,9.82,side*5.28,H,ochre);
      rail(12.04,side*1.02,12.04,side*3.5,H,ochre);
      const z=side*.91;
      rail(9.92,z,11.96,z,H,metal);
      for(let x=10.08;x<11.96;x+=.52)box(x,H+.033,side*.77,.25,.026,.043,lamp);
    }
    const harbour=HongKong.build(kit,lamps);
    // Floodlight towers and signal repeaters. Warm local lamps contrast with the cold quay.
    function tower(x,y,z,side,cold){
      const lens=cold?flood:amber,rise=y+3.75;
      box(x,y+.23,z,.32,.46,.32,hull);
      const post=group(x,y,z,live);
      cyl(0,1.99,0,.055,.093,3.73,metal,10,post);
      box(side*.29,3.75,0,.76,.11,.106,metal,post);
      beam(0,3.09,0,side*.51,3.75,0,.065,iron,post);
      box(side*.55,3.65,0,.51,.20,.39,iron,post);
      box(side*.55,3.547,0,.43,.038,.345,lens,post);
      box(side*.55,3.61,.193,.43,.057,.02,lens,post);
      flare(x+side*.55,rise-.22,z,cold?"#9adfff":"#ffb45e",1.46).fixture=post;
      for(const yy of [.64,.86])cyl(0,yy,0,.104,.104,.095,ochre,8,post);
      towers.push(post);
    }
    // Hide a foreground post only while it is directly in the shoulder camera's sight line.
    function clearSight(player,camera){
      for(const post of towers){
        post.visible=true;
        if(!camera?.isPerspectiveCamera)continue;
        const dx=camera.position.x-player.x,dz=camera.position.z-player.z;
        const x=post.position.x-player.x,z=post.position.z-player.z;
        const t=(x*dx+z*dz)/(dx*dx+dz*dz);
        if(t<=0||t>1.1)continue;
        const low=player.y+.35+(camera.position.y-player.y-.35)*t;
        post.visible=low>post.position.y+3.9||Math.hypot(x-t*dx,z-t*dz)>.46;
      }
    }
    tower(-3.35,0,-4.65,-1,false);tower(-5.05,0,4.73,1,true);
    tower(9.6,H,-5.13,-1,true);tower(16.14,H,3.37,-1,false);
    for(const [x,y,z] of [[-9.96,.93,-4.75],[-3.21,.94,4.62],[9.83,H+.94,5.18],[12.01,H+.93,-3.42]]){
      box(x,y,z,.15,.13,.15,amber);flare(x,y,z,"#ffab4e",.39);
    }
    const sky=new T.HemisphereLight(0xc1e1ff,0x45557a,.94);
    const moon=new T.DirectionalLight(0x9fdbff,2.12);
    moon.position.set(-11,22,14);moon.castShadow=true;
    Object.assign(moon.shadow.camera,{left:-15,right:15,top:12,bottom:-12,near:.5,far:57});
    moon.shadow.camera.updateProjectionMatrix();
    moon.shadow.mapSize.set(1536,1536);moon.shadow.normalBias=.021;moon.shadow.bias=-.00021;
    const rim=new T.DirectionalLight(0xa8dafa,1.81);rim.position.set(8,7,-11);
    const key=new T.PointLight(0xffac5c,38,10,1.75);key.position.set(-4.01,3.38,-4.35);
    const dispatch=new T.PointLight(0xffb975,34,9,1.73);dispatch.position.set(15.51,H+3.37,3.14);
    const halo=new T.PointLight(0xffb539,4.4,2.63,1.6);
    live.add(sky,moon,moon.target,rim,key,dispatch,halo);
    for(const b of level.blocks){
      const [x0,x1,z0,z1]=b,y=x1>0?H:0;
      for(const z of [(3*z0+z1)/4,(z0+3*z1)/4]){
        crate((x0+x1)/2,y,z,x1-x0-.12,.78,(z1-z0)/2-.11,blue);
      }
      crate((x0+x1)/2,y+.79,(z0+z1)/2,x1-x0-.21,.63,(z1-z0)*.56,ochre);
    }
    function ring(x,y,z,r,t,m,parent=fixed){
      const o=obj(new T.TorusGeometry(r,t,6,28),m,x,y,z,parent);o.rotation.x=Math.PI/2;return o;
    }
    function dock(p,y,color){
      cyl(p.x,y+.025,p.z,.78,.88,.056,iron,12);
      cyl(p.x,y+.071,p.z,.66,.70,.04,grate,12);
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4,x=p.x+Math.sin(angle)*.716,z=p.z+Math.cos(angle)*.716;
        const bolt=box(x,y+.07,z,.10,.035,.065,edge);bolt.rotation.y=angle;
      }
      return ring(p.x,y+.103,p.z,.57,.028,color,live);
    }
    const aLight=dock(P.a,0,ochre),shelfLight=dock(P.shelf,H,amber),outLight=dock(P.goal,H,metal);
    dock(P.source,0,ochre);
    label("A",P.a.x,.11,P.a.z,.61,.46,{face:"floor",color:"#dfeeed"});
    for(const p of [P.source,P.shelf]){
      const y=p===P.shelf?H:0;
      cyl(p.x,y+.12,p.z,.305,.41,.13,iron,12);
      ring(p.x,y+.214,p.z,.271,.027,amber);
    }
    const consoleZ=P.a.z-.88;
    box(P.a.x,.30,consoleZ,.35,.60,.29,metal);
    const consoleTop=box(P.a.x,.66,consoleZ,.76,.20,.43,blue);
    consoleTop.rotation.x=.2;
    const consoleLamp=box(P.a.x,.77,consoleZ+.04,.48,.04,.20,ochre,live);
    const clamps=[];
    for(const side of [-1,1]){
      box(P.shelf.x+side*.78,H+.34,P.shelf.z,.14,.64,.46,blue);
      box(P.shelf.x+side*.78,H+.68,P.shelf.z,.14,.06,.46,amber);
      const jaw=group(P.shelf.x+side*.70,H+.46,P.shelf.z,live);
      box(0,0,0,.20,.18,.43,ochre,jaw);box(-side*.10,.06,0,.065,.25,.38,edge,jaw);
      clamps.push({jaw,side});
      band(P.shelf.x,H+.030,P.shelf.z+side*.91,1.80,.03,.12,6);
      box(P.source.x+side*.76,.28,P.source.z,.11,.53,.50,ochre);
      box(P.source.x+side*.76,.45,P.source.z-.53,.10,.90,.12,iron);
      box(P.source.x+side*.69,.54,P.source.z-.50,.20,.08,.22,ochre);
      const z=P.car.z+side*1.3;
      box(P.car.x,-.87,z,2.84,.22,.32,iron);
      for(const x of [P.car.x-.99,P.car.x+.99]){
        cyl(x,.47,z,.101,.126,3.48,edge,12);
        cyl(x,-.52,z,.177,.21,1.89,hull,10);
        for(const yy of [-.47,.18,H+.18])cyl(x,yy,z,.166,.18,.145,ochre,12);
        cyl(x,H+.283,z,.098,.098,.055,lamp,10);
      }
    }
    box(P.source.x,.83,P.source.z-.53,1.63,.10,.14,ochre);
    for(const z of [P.goal.z-.50,P.goal.z+.50])box(15.50,H+.11,z,1.53,.23,.10,blue);
    for(let i=0;i<7;i++){
      const roller=cyl(14.88+.20*i,H+.16,P.goal.z,.072,.072,.92,edge,8);
      roller.rotation.x=Math.PI/2;
    }
    const carriage=group(P.car.x,0,0,live);
    plate(0,-.13,0,2.76,2.36,.26,.13,ochre,carriage);
    box(0,.01,0,2.51,.045,2.12,grate,carriage);
    for(const z of [-.90,.90])band(0,.035,z,2.40,.026,.20,7,carriage);
    for(const x of [-.84,0,.84])box(x,.043,0,.09,.028,1.44,edge,carriage);
    for(const side of [-1,1]){
      box(0,-.19,side*1.235,2.68,.35,.18,hull,carriage);
      for(const x of [-.99,.99]){
        cyl(x,-.14,side*1.29,.188,.196,.46,ochre,12,carriage);
        box(x,.13,side*1.28,.205,.061,.205,lamp,carriage);
      }
    }
    const {x:gx,z:gz,half}=level.gates[0],shutter=group(gx,H,gz,live);
    for(const z of [gz-half-.12,gz+half+.12]){
      box(gx,H+.75,z,.38,1.50,.32,ochre);box(gx,H+1.54,z,.41,.09,.34,lamp);
    }
    for(let row=0;row<4;row++)box(0,.18+row*.29,0,.16,.26,half*1.9,row%2===0?blue:metal,shutter);
    for(const side of [-1,1])beam(-.1,.12,side*.70,-.1,1.12,-side*.70,.07,edge,shutter);
    const warning=box(0,1.24,0,.2,.065,1.72,stop,shutter);
    const cargo=group(0,0,0,live);
    const gem=obj(new T.OctahedronGeometry(.225),coreMat,0,0,0,cargo);
    gem.scale.y=1.26;
    ring(0,0,0,.253,.017,ochre,cargo);
    for(const side of [-1,1]){
      cyl(0,side*.206,0,.101,.101,.081,metal,8,cargo);
      ring(0,side*.164,0,.112,.015,amber,cargo);
    }
    const cargoGlow=flare(0,0,0,"#ffac39",.59);
    const splashes=[];
    if(!matchMedia("(prefers-reduced-motion:reduce)").matches){
      const ripple=new T.RingGeometry(.91,1,14);
      for(const [i,r] of level.platforms.entries()){
        for(const [u,v] of [[.23,.64],[.64,.22],[.82,.69]]){
          const water=new T.MeshBasicMaterial({color:0xb0d8ed,transparent:true,depthWrite:false});
          const splash=obj(ripple,water,r[0]+u*(r[1]-r[0]),(i?H:0)+.016,r[2]+v*(r[3]-r[2]),live);
          splash.rotation.x=-Math.PI/2;splash.castShadow=splash.receiveShadow=false;
          splashes.push(splash);
        }
      }
    }
    // The light bridge follows exactly the same footprint and gradient as the walkable ramp.
    const [west,east,near,far]=level.skybridge;
    const length=Math.hypot(east-west,H),width=far-near;
    const span=group(west,0,(near+far)/2,live),bank=group(west,0,(near+far)/2,live);
    span.rotation.z=Math.atan2(H,east-west);
    const neon=mat(0x56eaff,true),lilac=mat(0xcc9aff,true),indigo=mat(0x275688);
    const strips=[],arrows=[];
    box(0,.39,0,.085,.07,width,ochre,bank);
    for(const side of [-1,1]){
      box(0,.22,side*width/2,.13,.44,.09,metal,bank);
      box(length*.5,.044,side*width/2,length,.055,.068,lilac,span);
      box(length*.5,-.138,side*.47,length,.143,.125,iron,span);
    }
    for(let i=0;i<14;i++){
      const x=(i+.5)*length/14;
      box(x,-.032,0,length/14-.018,.075,width,indigo,span);
      const light=box(x,.016,0,.033,.014,width-.095,lamp,span);
      strips.push(light);
      if(i%4===2)for(const k of [-1,1]){
        const tip=box(x,.028,.14*k,.09,.018,.36,lamp,span);tip.rotation.y=-k*.58;
      }
    }
    const lane=group(0,H+.042,0,live);
    for(let i=0;i<13;i++)for(const k of [-1,1]){
      const mark=box(7.44+i*.55,0,k*.23,.092,.025,.57,neon,lane);
      mark.rotation.y=-k*.55;arrows.push(mark);
    }
    const yardDraw=buildYard(kit),relay=EchoPort.build(kit,lamps);
    let court=null;
    return {fixed,live,lamps,animate(game,time,camera,first,match,aim,orbit){
      harbour(time,camera);
      clearSight(match?.player||game.player,first?null:camera);
      splashes.forEach((splash,i)=>{
        const life=(time*(.92+i*.13)+i*.42)%1;
        splash.scale.setScalar(.016+.24*life);
        splash.material.opacity=.48*Math.max(0,1-life*1.46);
      });
      if(match&&!court)court=EchoPort.build(kit,lamps,match);
      if(court)court.root.visible=!!match;
      yardDraw(game,camera,match);
      relay.root.visible=!match;
      bank.visible=!match&&!game.bridgeOpen;
      span.visible=!match&&game.bridgeOpen;
      lane.visible=!match&&game.boost;
      if(span.visible){
        const t=game.time-game.bridgeAt;
        span.scale.x=Math.max(.01,Math.min(1,t*3.8));
        strips.forEach((o,i)=>o.material=(Math.floor(t*14)-i+14)%7<2?lamp:neon);
      }
      if(lane.visible)arrows.forEach((o,i)=>o.material=(Math.floor(game.time*10)-(i>>1)+15)%5<2?lamp:neon);
      cargo.visible=carriage.visible=shutter.visible=!match;
      if(match){
        cargoGlow.radius=0;halo.intensity=0;
        aLight.material=shelfLight.material=outLight.material=lamp;
        court.draw(match,time,camera);
        crew(match,time,false,null,first?camera:null,match.grips);
        return 0;
      }
      carriage.position.y=game.liftY;shutter.position.y=H-game.gateOpen[0]*1.32;
      aLight.material=game.active("a")?lamp:ochre;
      consoleLamp.material=game.powered?lamp:ochre;
      shelfLight.material=game.cargo==="shelf"?lamp:amber;
      for(const {jaw,side} of clamps)jaw.position.x=P.shelf.x+side*(game.cargo==="shelf" ? .40 : .70);
      outLight.material=warning.material=game.gatePowered()?lamp:stop;
      const won=game.status==="won",held=!won&&game.cargo==="carried";
      const actors=relay.draw(game,camera,first,held,aim,time,orbit);
      crew(game,time,false,cargo,first?camera:null,actors[0].grips,actors);
      if(held){
        // A compact carrier keeps both hands free when the player shoots on the move.
        const p=actors[0].player;
        if(first){
          const scale=Math.min(.19,.19*camera.aspect);
          cargo.scale.setScalar(scale);
          cargo.position.set(-.43/camera.projectionMatrix.elements[0],-.37/camera.projectionMatrix.elements[5],-.61);
          camera.localToWorld(cargo.position);
        }else{
          const back=p.angle+(p.flair?.turn||0),size=p.giant?1.32:1;
          const height=(kit.avatar==="mint"?.96:1.2)+(p.flair?.bounce||0);
          cargo.scale.setScalar(.91*size);
          cargo.position.set(p.x-size*.53*Math.sin(back),p.y+height*size+.034*Math.sin(time*8),p.z-size*.53*Math.cos(back));
        }
      }
      if(!held){
        const p=won?P.goal:game.cargo==="shelf"?P.shelf:P.source;
        cargo.position.set(p.x,(won||game.cargo==="shelf"?H:0)+.56+.032*Math.sin(time*2.9),p.z);
      }
      if(game.yard.stolen>0){
        const thief=game.yard.bots[2];
        cargo.position.set(thief.x,thief.y-.72,thief.z);cargo.scale.setScalar(.82);
      }
      halo.position.copy(cargo.position);cargoGlow.position.copy(cargo.position);
      cargoGlow.radius=held ? first ? .09 : .36 : .65;
      halo.intensity=first&&held ? .35 : 4.4;
      cargo.rotation.y=time*1.18;return game.liftY;
    }};
  }
  globalThis.buildTransferScene=buildTransferScene;
})();
