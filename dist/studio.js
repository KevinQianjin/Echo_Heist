/* Same geometry, skinned poses, decal sampler and launcher as play. A small CPU
   turntable avoids opening another WebGL context on the selection screen. */
(()=>{
  "use strict";
  const T=THREE;
  function studio(canvas,level,s,state){
    const portrait=!state;
    const {fixed,live,actor,kit}=buildWarehouse(null,s.id,null,{level,s,create:kit=>({
      kit,fixed:kit.fixed,live:kit.live,actor:EchoCast.make(kit,0)
    })});
    const renderer=new SoftwareView(canvas,fixed,live);
    const height=portrait?1.17:2.46;
    const width=portrait?height:height*1.08;
    const cam=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,.05,15);
    const center=portrait?1.59:1.07;
    cam.position.set(0,center+.49,6);cam.lookAt(0,center,0);cam.updateMatrixWorld();
    renderer.resize(portrait?96:464,portrait?96:430);
    let previous=-1,t=0,gun,display,lastAction,lastAngle,raf=0,active=true,bursting=false;
    const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const texture=actor.body.getObjectByName("embroidered-jacket")?.material.map;
    let version=-1;
    function frame(now){
      if(!active)return;
      const action=state?.action??"idle",yaw=state?.yaw??-.26;
      const play=action!=="idle"&&!still;
      const cycle=(now-(state?.burst??-Infinity))*.001;
      const burst=cycle<3;
      if(!document.hidden&&(burst!==bursting||lastAngle!==yaw||lastAction!==action||texture?.version!==version||(burst||play)&&now-previous>=50)){
        bursting=burst;
        if(previous>=0)t+=Math.min(.075,(now-previous)/1000);
        if(action!==lastAction)t=0;
        lastAngle=yaw;lastAction=action;previous=now;version=texture?.version;
        const moving=["walk","back","slide"].includes(action),shoot=action==="aim",inspect=action==="inspect";
        const p={x:0,y:0,z:0,angle:yaw,walking:moving,forward:action==="back"?-1:action==="slide"?0:1,
          strafe:action==="slide"?1:0,previewSpeed:action==="walk"?1.64:1.23};
        if(action==="signature")p.signature=still?.64:t%2.55;
        const shot=burst?Math.floor(cycle/.5):0;
        const m={player:p,first:false,nailong:true,tilt:.012,kick:play&&burst&&shot<3?Math.max(0,1-(cycle%.5)*6):0,
          recharge:shot>=3?3-cycle:0,heat:burst?Math.min(1,(shot+1)/3):0,zoom:0,trick:0,hit:0,stride:0,motion:+play};
        if(shoot){
          gun??=EchoPort.build({...kit,level:{id:level}},[],{preview:true});
          gun.draw(m,t,cam);
        }
        if(gun)gun.root.visible=shoot;
        if(inspect){
          if(!display){
            const root=kit.group(0,center,0,live);
            const toy=kit.group(0,.029,-.169,root);
            display={root,model:buildBeluga(kit,toy,false)};
          }
          display.root.scale.setScalar(2.22);
          display.root.rotation.set(.14,yaw,-.036,"XYZ");
          display.root.position.x=-m.kick*.06*Math.sin(yaw);
          display.model.animate(m,t,Math.sin(m.recharge*Math.PI/1.5));
        }
        if(display)display.root.visible=inspect;
        actor.root.visible=!inspect;
        if(!inspect)actor.pose(p,t,yaw,false,m.grips);
        live.updateMatrixWorld(true);renderer.draw(cam);
      }
      if(!portrait)raf=requestAnimationFrame(frame);
    }
    frame(performance.now());
    return ()=>{
      active=false;cancelAnimationFrame(raf);
      live.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
    };
  }
  EchoWardrobe.studio=studio;
})();
