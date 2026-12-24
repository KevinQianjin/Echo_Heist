/* Shared avatar rig, echo tapes, and first-person core handling. */
(()=>{
  "use strict";
  const T=THREE;
  function buildDockCrew(kit){
    const {live,box,cyl,group,ball,mat}=kit;
    const shell=mat(0x344957),webbing=mat(0x4d5b5e),rubber=mat(0x121e29);
    const stripe=mat(kit.colors?.trim??0xe4e2bf),light=mat(0x65fff1,true);
    const grip=mat(0x875338),cloth=mat(0xb17842);
    const team=[0,1,2].map(index=>EchoCast.make(kit,index));
    team.forEach((agent,i)=>{agent.root.name=i?"echo-"+i:"operative";});
    function pose(agent,p,time,held,spawn,level=7,grips=null){
      const start=spawn&&p.x===spawn.x&&p.z===spawn.z;
      const angle=start?Math.PI-FollowCamera.heading(level):p.angle;
      agent.pose(p,time,angle,held,grips);
    }
    // Two insulated grips carry the same live core just below the first-person sightline.
    if(kit.level?.academy){
      for(const agent of team)agent.root.visible=false;
      return (index,p,t,held,grips=null)=>{
        const actor=team[index];
        actor.root.visible=!!p;
        if(p)pose(actor,p,t,held,null,0,grips);
        return actor.root;
      };
    }
    const grips=group(0,0,0,live);
    const wrist=kit.level&&!kit.level.car?EchoCast.wrist(kit):null;
    const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
    const sleeve=mat(kit.colors?.cloth??0x163753);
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
