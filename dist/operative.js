/* A jointed, human-scale dock suit. All motion is visual and reads from recorded poses. */
(() => {
  "use strict";
  const T=THREE;
  function buildDockCrew(kit){
    const {live,obj,box,cyl,group,beam,ball,mat}=kit;
    const jacket=mat(0xd58739),seam=mat(0x82502e),shell=mat(0x344957),suit=mat(0x253342);
    const rubber=mat(0x121e29),webbing=mat(0x4d5b5e),plate=mat(0x768687),stripe=mat(0xe4e2bf);
    const light=mat(0x65fff1,true),status=mat(0xffc66a,true);
    const glass=new T.MeshStandardMaterial({color:0x183e50,roughness:.13,metalness:.45});
    const grip=new T.MeshStandardMaterial({color:0x182332,roughness:.92});
    const cloth=new T.MeshStandardMaterial({color:0x314351,roughness:.94});
    const shadeMaterials=[.16,.26,.38].map(opacity=>new T.MeshBasicMaterial({color:0x030b0f,transparent:true,opacity,depthWrite:false}));
    function mould(parent,m,rings,segments=12){
      const verts=[],triangles=[];
      for(const [y,rx,rz,z=0] of rings){
        for(let i=0;i<segments;i++){
          const a=i/segments*Math.PI*2;
          verts.push(Math.sin(a)*rx,y,z+Math.cos(a)*rz);
        }
      }
      for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){
        const a=j*segments+i,b=j*segments+(i+1)%segments;
        triangles.push(a,b,b+segments,a,b+segments,a+segments);
      }
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(verts,3));g.setIndex(triangles);g.computeVertexNormals();
      return obj(g,m,0,0,0,parent);
    }
    function makeAgent(index){
      if(kit.avatar&&kit.avatar!=="courier")return EchoCast.make(kit,index);
      const root=group(0,0,0,live),body=group(0,0,0,root);
      const torso=group(0,.94,0,body),head=group(0,.565,.025,torso);
      const limbs=[];
      shadeMaterials.forEach((shadow,i)=>{
        const shade=obj(new T.CircleGeometry(.48-i*.096,20),shadow,0,.031+i*.001,0,root);
        shade.rotation.x=-Math.PI/2;shade.scale.y=.65;shade.castShadow=false;
      });
      // Padded torso and load-bearing vest, with a weatherproof roll collar.
      mould(torso,jacket,[[-.09,.13,.10],[0,.189,.143],[.06,.184,.133],[.18,.177,.128],[.37,.237,.152],[.466,.223,.126],[.511,.098,.096],[.52,0,0]]);
      mould(torso,suit,[[.095,.197,.15],[.19,.21,.16],[.38,.233,.172],[.44,.203,.15],[.465,.109,.103]]);
      cyl(0,.509,0,.142,.157,.074,shell,12,torso);
      cyl(0,.56,.01,.089,.093,.078,rubber,12,torso);
      box(0,.32,.171,.293,.167,.035,shell,torso);
      for(let n=0;n<3;n++)box(0,.274+n*.04,.194,.275,.018,.012,webbing,torso);
      box(-.047,.394,.20,.177,.024,.023,stripe,torso);
      box(.083,.396,.203,.041,.026,.024,light,torso);
      cyl(0,.07,0,.209,.204,.085,rubber,12,torso).scale.z=.84;
      ball(0,-.014,0,.206,.101,.148,cloth,torso);
      box(0,.07,.17,.084,.057,.022,plate,torso);
      // A rigid pack, twin insulated straps and a luminous charge gauge identify the player from behind.
      box(0,.283,-.183,.349,.404,.157,rubber,torso);
      box(0,.294,-.257,.289,.352,.091,shell,torso);
      box(0,.315,-.305,.204,.202,.038,grip,torso);
      box(0,.326,-.328,.088,.172,.019,webbing,torso);
      for(let i=0;i<4;i++)box(0,.26+i*.041,-.34,.063,.023,.012,i===3?status:light,torso);
      box(0,.135,-.286,.256,.062,.05,cloth,torso);
      box(0,.148,-.314,.155,.012,.008,stripe,torso);
      beam(.16,.395,-.196,.17,.67,-.219,.009,rubber,torso,true);
      for(const side of [-1,1]){
        box(side*.121,.306,-.309,.025,.34,.020,webbing,torso);
        box(side*.122,.423,-.32,.034,.051,.022,plate,torso);
        box(side*.19,.233,-.203,.052,.21,.109,cloth,torso);
        box(side*.19,.252,-.265,.032,.094,.014,seam,torso);
        const shoulder=box(side*.139,.442,.057,.061,.054,.253,suit,torso);
        shoulder.rotation.x=.31;
        box(side*.179,.07,.092,.094,.123,.087,webbing,torso);
        box(side*.179,.104,.145,.082,.041,.025,cloth,torso);
        // Each leg has a separate knee, a boot cuff and a reinforced toe.
        const thigh=group(side*.116,.934,0,body),calf=group(0,-.434,0,thigh);
        mould(thigh,cloth,[[-.467,.053,.069],[-.399,.083,.086],[-.346,.093,.086],[-.30,.087,.096],[-.185,.106,.11],[-.028,.106,.127],[.072,.088,.09]]);
        cyl(0,-.253,0,.102,.103,.035,webbing,12,thigh);
        box(side*.089,-.195,-.012,.049,.148,.148,suit,thigh);
        box(side*.109,-.142,-.012,.028,.04,.166,webbing,thigh);
        ball(0,0,0,.087,.104,.093,suit,calf);
        mould(calf,suit,[[-.39,.074,.075],[-.288,.068,.065],[-.20,.083,.085,-.02],[-.123,.087,.087,-.016],[-.035,.079,.083]]);
        ball(0,.002,.067,.076,.108,.061,shell,calf);
        box(0,-.012,.123,.077,.06,.012,webbing,calf);
        cyl(0,-.24,0,.084,.075,.028,webbing,10,calf);
        cyl(0,-.343,0,.083,.092,.16,grip,10,calf);
        box(0,-.448,.05,.171,.076,.287,rubber,calf);
        ball(0,-.405,.083,.087,.074,.138,grip,calf);
        box(0,-.408,-.071,.103,.03,.016,webbing,calf);
        // Shoulder articulation keeps the carried core between the two gloves.
        const arm=group(side*.24,.419,.008,torso),forearm=group(0,-.324,0,arm);
        arm.rotation.z=side*.142;
        ball(0,-.048,0,.104,.125,.118,jacket,arm);
        mould(arm,jacket,[[-.346,.072,.075],[-.276,.076,.079],[-.205,.087,.081],[-.09,.094,.108]]);
        cyl(0,-.19,0,.093,.091,.043,stripe,12,arm);
        cyl(0,-.148,0,.096,.093,.028,seam,12,arm);
        box(side*.091,-.067,-.009,.023,.103,.12,suit,arm);
        box(side*.105,-.059,-.01,.008,.024,.073,light,arm);
        ball(0,0,0,.081,.091,.082,shell,forearm);
        mould(forearm,cloth,[[-.274,.058,.061],[-.217,.060,.066],[-.115,.074,.079],[-.033,.078,.081]]);
        cyl(0,-.222,0,.07,.063,.055,grip,10,forearm);
        ball(0,-.305,.023,.063,.092,.079,grip,forearm);
        ball(-side*.04,-.281,.075,.031,.047,.034,rubber,forearm);
        limbs.push({side,thigh,calf,arm,forearm});
      }
      // Full-face storm helmet with a deep glass visor and rear locator lights.
      mould(head,shell,[[-.022,.08,.088],[.021,.12,.129],[.10,.141,.153],[.177,.145,.157],[.232,.123,.135],[.265,.077,.09],[.278,0,0]],16);
      ball(0,.113,.073,.14,.103,.122,glass,head);
      box(0,.147,.19,.161,.013,.012,light,head);
      ball(0,.018,.116,.076,.054,.073,grip,head);
      box(0,.046,-.129,.168,.056,.039,rubber,head);
      box(0,.052,-.156,.114,.019,.016,light,head);
      box(0,.137,-.149,.092,.058,.029,rubber,head);
      box(0,.139,-.166,.056,.026,.012,plate,head);
      for(const side of [-1,1]){
        cyl(side*.137,.086,0,.06,.06,.033,rubber,12,head).rotation.z=Math.PI/2;
        cyl(side*.158,.086,0,.041,.041,.018,plate,12,head).rotation.z=Math.PI/2;
        beam(.084*side,.223,-.093,.084*side,.266,.042,.018,webbing,head);
      }
      if(index){
        const tint=index===1?0x8974de:0x6370d8;
        const luminous=mat(index===1?0xe9dbff:0xc1f6ff,true);
        const ghost=new T.MeshStandardMaterial({color:tint,emissive:tint,emissiveIntensity:.53,transparent:true,opacity:.68});
        const trim=new T.MeshBasicMaterial({color:index===1?0xc2a7ff:0x94caff,transparent:true,opacity:.82});
        body.traverse(node=>{
          if(!node.isMesh)return;
          node.material=node.material===light?luminous:[jacket,stripe,plate].includes(node.material)?trim:ghost;
          node.castShadow=false;
        });
        const ring=obj(new T.RingGeometry(.39,.423,28),luminous,0,.036,0,root);
        ring.rotation.x=-Math.PI/2;ring.castShadow=false;
      }
      return {root,body,torso,head,limbs};
    }
    const team=[makeAgent(0),makeAgent(1),makeAgent(2)];
    team.forEach((agent,i)=>{agent.root.name=i?"echo-"+i:"operative";});
    function pose(agent,p,time,held,spawn,level=7,grips=null){
      const start=spawn&&p.x===spawn.x&&p.z===spawn.z;
      const angle=start?Math.PI-FollowCamera.heading(level):p.angle;
      if(agent.pose){agent.pose(p,time,angle,held,grips);return;}
      const {root,body,torso,head,limbs}=agent;
      root.position.set(p.x,p.y,p.z);
      body.rotation.y=angle;
      const gait=p.walking?Math.sin(time*12.5):0,hip=p.pivot?.hip||0;
      torso.rotation.x=p.walking ? .14:.032;
      torso.rotation.y=held?0:gait*.105;
      torso.rotation.z=p.pivot?.lean||0;
      head.rotation.set((p.lookPitch||0)-torso.rotation.x*.73,p.lookYaw||0,0,"YXZ");
      body.position.y=(p.walking ? .024*Math.abs(gait):Math.sin(time*2.8)*.004);
      for(const {side,thigh,calf,arm,forearm} of limbs){
        arm.visible=!grips;
        const step=gait*side,foot=side>0?p.pivot?.left:p.pivot?.right;
        const lift=foot?.lift||0,yaw=foot?.yaw||0;
        thigh.position.set(side*.116*Math.cos(hip),.934+.024*lift,-side*.116*Math.sin(hip));
        thigh.rotation.y=yaw;
        thigh.rotation.z=side*(p.walking ? .024 : .073)+step*(p.strafe||0)*.30;
        thigh.rotation.x=-.105-step*.53*(p.forward??1)+(p.walking?0:side*.065)+side*(yaw-hip)*.13-.36*lift;
        calf.rotation.x=.18+Math.max(0,-side*Math.cos(time*12.5))*(p.walking ? .76:0)+.67*lift;
        arm.rotation.x=held?-.49:step*.52+.115+side*.053;
        arm.rotation.z=side*(held ? .054:.132);
        forearm.rotation.x=held?-1.09:-.42-Math.max(0,-step)*.38;
        forearm.rotation.y=held?-side*.27:0;
      }
    }
    // Two insulated grips carry the same live core just below the first-person sightline.
    if(kit.level?.academy){
      for(const agent of team)agent.root.visible=false;
      return (index,p,t,held)=>{
        const actor=team[index];
        actor.root.visible=!!p;
        if(p)pose(actor,p,t,held,null);
        return actor.root;
      };
    }
    const grips=group(0,0,0,live);
    const wrist=kit.level&&!kit.level.car?EchoCast.wrist(kit):null;
    const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
    const sleeve=kit.avatar==="nailong"?mat(0xffc941):kit.avatar==="mint"?mat(0x2fc79e):jacket;
    if(kit.level?.car)for(const side of [-1,1]){
      const hand=group(side*.295,-.045,.035,grips);
      const cuff=group(0,0,0,hand);
      cuff.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(side*.58,-.53,.74).normalize());
      cyl(0,.39,0,.158,.115,.42,sleeve,14,cuff);
      cyl(0,.264,0,.134,.126,.042,stripe,14,cuff);
      cyl(0,.18,0,.14,.118,.109,shell,14,cuff);
      for(const y of [.14,.18,.22])cyl(0,y,0,.143,.138,.013,rubber,14,cuff);
      ball(0,0,0,.096,.143,.127,grip,hand);
      for(let n=0;n<4;n++){
        const y=.092-n*.059;
        const finger=group(-side*.04,y,-.042,hand);
        finger.rotation.x=-.16+n*.08;
        ball(0,0,0,.061,.034,.102,cloth,finger);
        ball(-side*.036,0,-.076,.072,.032,.046,grip,finger);
        box(side*.036,.013,.016,.031,.041,.064,shell,finger);
      }
      const thumb=group(-side*.065,.05,.091,hand);
      thumb.rotation.z=side*.82;
      ball(0,0,0,.056,.123,.053,grip,thumb);
      box(0,.04,.046,.066,.066,.016,shell,thumb);
      box(0,-.028,.047,.069,.015,.012,webbing,thumb);
      box(side*.062,-.015,.113,.107,.095,.042,shell,hand);
      box(side*.062,.005,.136,.071,.013,.008,light,hand);
    }
    grips.traverse(o=>{o.castShadow=false;});
    const actionPose=(agent,p)=>{
      const root=agent.root;
      root.scale.setScalar(p.giant?1.32:1);
      root.rotation.set(0,0,0);
      if(p.roll&&!still){
        const a=p.roll*Math.PI*2,bearing=p.rollAngle??p.angle;
        const spin=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(bearing),0,-Math.sin(bearing)),a);
        root.quaternion.copy(spin);root.scale.multiplyScalar(.76);
        root.position.y+=.69*(1-Math.cos(a));
        root.position.x-=.69*Math.sin(a)*Math.sin(bearing);
        root.position.z-=.69*Math.sin(a)*Math.cos(bearing);
      }
    };
    const draw=(game,time,held,cargo,eye,portGrips=null,relay=null)=>{
      const player=relay?relay[0].player:game.player;
      team[0].root.visible=!eye&&!(game.ventTime>0);
      if(team[0].root.visible)pose(team[0],player,time,held,relay||portGrips?null:game.frames[0],game.level.id,portGrips);
      if(game.yard&&team[0].root.visible)actionPose(team[0],player);
      if(wrist)wrist(game,time,portGrips?null:eye,still);
      grips.visible=!!eye&&held;
      if(cargo)cargo.scale.setScalar(1);
      if(grips.visible){
        const stride=!still&&player.walking?Math.sin(time*12.5):0;
        const height=1.22/eye.projectionMatrix.elements[5];
        const scale=Math.min(.47,height*.52,height*eye.aspect*.65);
        grips.position.set(.009*stride,-height*.29+.008*Math.abs(stride),-.61);
        eye.localToWorld(grips.position);
        grips.quaternion.copy(eye.quaternion);
        grips.scale.setScalar(scale);
        cargo.position.copy(grips.position);cargo.scale.setScalar(scale);
      }else if(held){
        const torso=team[0].torso;
        cargo.position.set(0,.103,.505);
        torso.localToWorld(cargo.position);
      }
      for(let i=1;i<team.length;i++){
        const tape=game.tapes?.[i-1],agent=team[i];
        const echo=relay?.[i],p=echo?.player||(tape&&EchoSim.readTape(tape,game.time));
        // Draw a shared starting pose once. The actual tapes and pad contacts
        // stay independent even while the two recordings follow the same path.
        const gap=q=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
        agent.root.visible=!!p&&(game.level.campus?
          gap(player)>.76&&(i===1||!team[1].root.visible||gap(team[1].root.position)>.76):
          !eye||gap(player)>.64);
        if(agent.root.visible)pose(agent,p,Math.min(game.time,tape.duration),!!echo?.held,echo?null:game.frames[0],game.level.id,echo?.grips);
        if(game.level?.car&&agent.root.visible)actionPose(agent,p);
      }
    };
    draw.portrait=()=>{
      for(const a of team.slice(1))a.root.visible=false;
      pose(team[0],{x:0,y:0,z:0,angle:-.38},0,false,null);
      return {fixed:kit.fixed,live};
    };
    return draw;
  }
  globalThis.buildDockCrew=buildDockCrew;
})();
