/* Victoria Harbour at dusk. The skyline is a continuous panorama behind a 3D rooftop. */
(()=>{
  "use strict";
  const T=THREE,A=EchoAcademy,tau=Math.PI*2;
  const point=(x,y,z)=>new T.Vector3(x,y,z);
  function panorama(){
    const art=document.createElement("canvas");
    art.width=6144;art.height=1280;
    const c=art.getContext("2d"),w=art.width,h=art.height;
    let seed=5167;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const grad=c.createLinearGradient(0,0,0,h);
    for(const [y,color] of [[0,"#172342"],[.29,"#74629a"],[.43,"#ee8d7c"],[.52,"#ffd498"],[.53,"#455275"],[.67,"#212e48"],[1,"#0a1222"]])grad.addColorStop(y,color);
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    const ridges=globalThis.EchoHills?.paint(c,w,680,0,{time:18});
    const sun=2680;
    const glare=c.createRadialGradient(sun,391,24,sun,391,435);
    glare.addColorStop(0,"#ffdf96");glare.addColorStop(1,"#ff884400");
    c.fillStyle=glare;c.fillRect(sun-435,86,870,870);
    c.fillStyle="#fff6cf";c.beginPath();c.arc(sun,391,41,0,tau);c.fill();
    if(!ridges)for(let i=0;i<510;i++){
      c.fillStyle=i%3?"#fff3cd18":"#54436818";
      c.fillRect(rand()*w,300+rand()*290,30+rand()*145,rand()*4);
    }
    if(!ridges)for(let j=0;j<2;j++){
      c.fillStyle=["#866488","#4b4967"][j];c.beginPath();c.moveTo(0,680);
      for(let x=0;x<=w;x+=3)c.lineTo(x,621+j*24+32*Math.sin(x*.012+j)+Math.sin(x*.048)*9-rand()*7);
      c.lineTo(w,680);c.fill();
    }
    for(let row=0;row<2;row++){
      for(let x=0;x<w;){
        const width=13+Math.floor(rand()*39),y=670-Math.floor(21+127*rand()**2+row*17);
        c.fillStyle=["#364461","#22334b","#424363","#313b58"][Math.floor(rand()*4)];c.fillRect(x,y,width,680-y);
        c.fillStyle="#feae8240";c.fillRect(x,y,5,680-y);
        for(let wx=x+5;wx<x+width-2;wx+=5)for(let wy=y+5;wy<677;wy+=7){
          if(rand()>.32)continue;
          c.fillStyle=rand()>.55?"#fec589":"#96c4de";c.fillRect(wx,wy,2.7,2);
        }
        if(rand()>.72){
          c.fillStyle=rand()>.5?"#63e0ff":"#ff788a";c.fillRect(x,y,width,3);c.fillRect(x,y,2,680-y);
        }
        x+=width+(rand()*8|0);
      }
    }
    // Triangular bracing and twin rooftop masts mark the Central waterfront.
    for(const x of [1890,3330,5170]){
      c.fillStyle="#20374e";c.fillRect(x,369,74,310);c.fillStyle="#385374";c.fillRect(x,369,36,310);
      c.fillStyle="#ced2f4";c.fillRect(x+6,329,2,40);c.fillRect(x+16,329,2,40);
      c.strokeStyle="#98f6ff";c.lineWidth=3;c.beginPath();
      for(let j=0;j<4;j++){let y=369+76*j;c.moveTo(x,y);c.lineTo(x+74,y+76);c.lineTo(x+74,y);c.lineTo(x,y+76);c.lineTo(x,y);}c.stroke();
      c.fillStyle="#33445b";c.fillRect(x-566,408,80,271);
      for(let j=0;j<9;j++){c.fillStyle=j%3?"#9dcae1":"#ffbf94";c.fillRect(x-564+j*9,395+Math.abs(j-4)*5,2,260);}
    }
    for(let i=0;i<6500;i++){
      const x=rand()*w,y=682+rand()**2*190;
      c.fillStyle=Math.abs(x-sun)<70?"#ffc381ae":i%2?"#60d5fa60":"#ef9b8a60";c.fillRect(x,y,rand()*24,1+rand()*2);
    }
    for(let x=470;x<w;x+=734){
      c.fillStyle="#112738";c.fillRect(x,708,93,10);c.fillStyle="#f8deac";c.fillRect(x+12,694,70,14);
      c.fillStyle="#214157";for(let j=0;j<9;j++)c.fillRect(x+15+j*7,698,5,5);
      c.fillRect(x+29,685,23,9);c.fillRect(x+40,676,2,9);
    }
    return art;
  }
  function build(kit){
    const {fixed,live,group,mat,cyl,box,obj,ball,beam,label,rail,band}=kit;
    const navy=mat(0x223445),smoke=mat(0x425369),deck=mat(0x37495b),white=mat(0xe9e3c8);
    const orange=mat(0xffb638,true),teal=mat(0x55f3df,true),violet=mat(0xbba0fd,true),peach=mat(0xff5c57);
    const ring=(x,y,z,r,size,m,parent=fixed)=>{
      const hoop=obj(new T.TorusGeometry(r,size,6,44),m,x,y,z,parent);hoop.rotation.x=-Math.PI/2;return hoop;
    };
    box(0,-.48,0,18,.86,17,navy);
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)box(i*2,-.065,j*1.85,1.983,.13,1.835,(i+j)%3?deck:smoke);
    for(let s of [-1,1]){
      rail(-8.1,s*7.7,8.1,s*7.7,0,navy);rail(s*8.1,-7.7,s*8.1,7.7,0,navy);
      box(0,.02,s*7.32,15.68,.025,.054,teal);
      box(s*7.78,.02,0,.05,.02,14.7,teal);
      for(let i=0;i<18;i++)box(s*4.7,.018,-6.8+i*.8,.054,.022,.53,white);
      for(let z of [-7,7]){
        const x=7.6*s;
        cyl(x,1.22,z,.046,.074,2.44,navy);cyl(x,2.5,z,.12,.12,.23,peach);
        box(x,2.29,z,.64,.09,.18,white);box(x,2.26,z+.08,.56,.04,.12,orange);
        band(x,.033,z*.86,1.08,.038,.34,6);
      }
      for(let j=0;j<3;j++){
        const x=6.46*s,z=j*1.8-2;
        box(x,.39,z,.95,.76,1.46,navy);
        for(let k=0;k<6;k++)box(x,.15+.1*k,z+.742,.75,.041,.042,smoke);
        cyl(x,.788,z,.38,.38,.044,smoke,20);
        for(let k=0;k<5;k++)box(x,.83,z,.71,.025,.069,navy).rotation.y=k*Math.PI/5;
      }
    }
    label("H K    /    0 0",0,.014,5.95,4.2,.87,{face:"floor",color:"#f7cb72"});
    ring(0,.03,.1,3.99,.036,white);ring(0,.028,.1,4.16,.014,orange);
    const gate=group(0,0,-4.21,live),doors=[];
    for(const s of [-1,1]){
      box(s*2.1,1.58,0,.34,3.24,.52,navy,gate);
      box(s*2.12,1.46,.275,.061,2.69,.04,teal,gate);
      box(s*2.1,.38,0,.57,.78,.64,smoke,gate);
      const door=group(s,0,0,gate);
      box(0,1.45,0,1.995,2.9,.085,new T.MeshBasicMaterial({color:0x2796a3,opacity:.38,transparent:true}),door);
      for(let j=0;j<10;j++)box(0,.14+j*.29,.055,1.98,.019,.02,teal,door);
      doors.push(door);
    }
    box(0,3.1,0,4.66,.41,.58,navy,gate);
    label("E C H O    0 0",0,3.09,.302,2.53,.32,{color:"#9bfff1",parent:gate});
    const pads=A.pads.map((p,i)=>{
      const base=group(p.x,0,p.z,live);
      cyl(0,.033,0,1,1.07,.07,navy,32,base);
      const edge=ring(0,.105,0,.98,.053,i?violet:teal,base);
      label(i?"B":"A",0,.092,0,.9,1.03,{face:"floor",parent:base});
      return {base,edge};
    });
    const beacon=group(0,0,0,live);
    ring(0,.084,.1,1.1,.056,orange,beacon);
    const halo=ring(0,.15,.1,.87,.017,orange,beacon);
    const trail=group(0,0,0,live);
    for(let j=0;j<5;j++)for(let s of [-1,1])beam(s*.23,.035,.87*j,0,.035,.87*j-.19,.038,orange,trail);
    const core=group(0,1,-5.45,live);
    obj(new T.OctahedronGeometry(.44),teal,0,0,0,core);
    const cage=obj(new T.OctahedronGeometry(.61),new T.MeshBasicMaterial({color:0xfef4a5,wireframe:true}),0,0,0,core);
    const balloon=group(0,0,0,live);
    const orb=ball(0,0,0,.49,.6,.49,peach,balloon);
    ball(-.175,.26,.36,.087,.14,.07,white,balloon);
    cyl(0,-.62,0,.048,.1,.12,white,7,balloon);
    beam(0,-.68,0,.06,-1.14,0,.014,white,balloon);
    const bot=group(0,0,0,live);
    ball(0,0,0,.65,.54,.46,white,bot);ball(0,.02,.26,.54,.33,.31,navy,bot);
    for(let s of [-1,1]){ball(.18*s,.04,.547,.057,.122,.034,teal,bot);ball(.62*s,0,0,.19,.22,.23,peach,bot);}
    ring(0,-.44,0,.35,.045,orange,bot);
    const ballIn=ball(0,0,0,.28,.28,.28,peach,live),ballOut=ball(0,0,0,.18,.18,.18,teal,live);
    const shield=obj(new T.SphereGeometry(1.15,16,10),new T.MeshBasicMaterial({color:0x5dffe9,wireframe:true,transparent:true,opacity:.23}),0,0,0,live);
    const steps=new EchoPort.TurnSteps();
    let lastTime=0,lastRun=null,lastShot=null;
    const launchPoint=point(0,0,0);
    const player=buildDockCrew(kit),coach=EchoCast.make({...kit,avatar:"nailong",outfit:kit.outfit&&{...EchoWardrobe.initial(0),id:"nailong",front:1,back:1}},0);
    const colors=[peach,mat(0x4bdcd9),mat(0xf6ac3b)];
    const launcher=EchoPort.build(kit,[],{preview:true});
    const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
    function draw(s,camera){
      const {t,player:p,lesson:l,enemy:e}=s;
      const wave=l===0||l===6||s.beat>0;
      const cx=l===0||l===6?0:l===1?2.8:-5.65,cz=l===0?-.5:l===1?-3.4:1.52;
      coach.pose({x:cx,y:0,z:cz,looking:true,lookYaw:.14*Math.sin(2*t),wave:wave?.92+.19*Math.sin(8*t):0},
        t,l===0||l===6?0:Math.atan2(p.x-cx,p.z-cz),false);
      coach.root.position.y=wave?.055*(1-Math.cos(t*5)):.008*Math.sin(3*t);
      const air=s.jump?1.22*Math.sin(Math.PI*s.jump/.85):0;
      const pose={...p,y:air,air,roll:s.roll};
      if(s.player!==lastRun||s.roll||s.first)steps.reset(p.angle);
      if(!s.roll&&!s.first)steps.update(pose,Math.min(.1,t-lastTime));
      lastRun=s.player;lastTime=t;
      launcher.root.visible=!!e&&l>0&&l<6&&!s.roll;
      const weapon={player:pose,first:s.first,nailong:true,tilt:s.pitch,zoom:0,motion:still?0:1,
        stride:t*10,hit:0,trick:0,heat:t-s.lastShot<=1?s.burst/3:0,
        recharge:s.burst===3?Math.max(0,s.readyAt-t):0,
        kick:!still&&s.shot&&!s.shot.reflected?Math.max(0,1-(t-s.shot.at)*7):0};
      if(launcher.root.visible)launcher.draw(weapon,t,camera);
      const root=player(0,l>0&&l<6&&!s.first?pose:null,t,false,weapon.grips);
      root.rotation.x=s.roll?tau*s.roll/.68:0;
      if(s.roll)root.position.y+=.85*(1-Math.cos(root.rotation.x));
      player(1,s.echo,t,false);
      beacon.visible=l===1&&!s.reached;halo.position.y=.18+.09*Math.sin(t*4);
      trail.visible=beacon.visible;
      gate.visible=l>=4&&l<6;
      doors.forEach((d,i)=>d.position.x=(i?1:-1)*(1+s.gate*2.15));
      pads.forEach(({base,edge},i)=>{
        base.visible=gate.visible;
        edge.material=(i===s.activePad?(s.atPad||s.echo&&s.index===s.tape.length-1):s.atOther)?teal:orange;
      });
      core.visible=l===5;core.rotation.y=t*1.5;core.position.y=1+.13*Math.sin(2.9*t);cage.rotation.z=t;
      balloon.visible=!!e&&l===2;bot.visible=!!e&&!balloon.visible;
      if(e){(balloon.visible?balloon:bot).position.copy(e);orb.material=colors[s.hits]||peach;}
      shield.visible=s.block>0;shield.position.set(p.x,1,p.z);
      ballIn.visible=!!s.incoming;
      if(s.incoming){const b=s.incoming;ballIn.position.copy(b.from).lerp(point(p.x,.9,p.z),b.progress);}
      const shot=s.shot,age=shot?(t-shot.at)/(shot.reflected?.5:.17):2;
      ballOut.visible=age<1;
      if(ballOut.visible){
        if(lastShot!==shot){
          if(weapon.tip&&!shot.reflected)launchPoint.copy(weapon.tip);
          else launchPoint.set(shot.from.x,1.18,shot.from.z);
          lastShot=shot;
        }
        ballOut.position.copy(launchPoint).lerp(shot.hit?shot.to:shot.miss||shot.to,age);
        ballOut.scale.setScalar(.29+.71*Math.min(1,age*3));
      }
    }
    return {fixed,live,draw};
  }
  class Renderer{
    constructor(canvas,sky,avatar,soft){
      this.canvas=canvas;this.sky=sky;this.hasRidges=globalThis.EchoHills?.ready;this.art=panorama();
      this.world=buildWarehouse({academy:true},avatar);
      this.camera=new T.PerspectiveCamera(56,1,.07,120);
      if(!soft)try{this.gpu=new T.WebGLRenderer({canvas,antialias:true,alpha:true});}catch{}
      const {fixed,live}=this.world;
      if(this.gpu){
        this.scene=new T.Scene();this.scene.add(fixed,live);
        const sun=new T.DirectionalLight(0xffdaad,2.5);sun.position.set(-8,13,7);
        const rim=new T.DirectionalLight(0x9aafff,1.9);rim.position.set(4,6,-8);
        this.scene.add(new T.HemisphereLight(0xfff3f6,0x777b9f,1.6),sun,rim);
      }else this.soft=new SoftwareView(canvas,fixed,live);
      this.resize();
    }
    resize(){
      const w=this.w=this.canvas.clientWidth,h=this.h=this.canvas.clientHeight;
      this.camera.aspect=w/h;this.camera.fov=w<h?72:56;this.camera.updateProjectionMatrix();
      if(this.gpu){this.gpu.setPixelRatio(Math.min(1.65,devicePixelRatio));this.gpu.setSize(w,h,false);}
      else this.soft.resize(w,h,true);
      this.sky.width=w;this.sky.height=h;
    }
    place(s,reduced){
      const {camera:c,w,h}=this,p=s.player,theta=s.yaw+s.orbit;
      const d=s.first?0:4,offset=s.first?0:.56;
      c.position.set(p.x-Math.sin(theta)*d+Math.cos(theta)*offset,s.first?1.64:2.37,
        p.z+Math.cos(theta)*d+Math.sin(theta)*offset);
      c.rotation.set(-s.pitch,-theta,0,"YXZ");
      if(!s.lesson||s.lesson===6){
        const u=s.lesson===6||reduced?1:Math.min(1,s.elapsed/3.8),a=(1-u)**3;
        c.position.set(-7*a,1.33+4.6*a,3.8+8*a);
        c.lookAt(0,1.16+1.1*a,s.lesson===6?1.52:-.5);
      }
      c.updateMatrixWorld();
      const target=s.target;
      if(!target)return {};
      const scr=point(target.x,target.y,target.z).project(c);
      const dx=target.x-c.position.x,dz=c.position.z-target.z;
      const yaw=A.wrap(Math.atan2(dx,dz)-theta);
      const on=scr.z>=-1&&scr.z<=1&&Math.hypot(scr.x*w,scr.y*h)<Math.max(64,h*(s.misses>=2?.185:.122));
      return {on,px:scr.x,py:scr.y,yaw,point:point(0,0,-12).applyMatrix4(c.matrixWorld)};
    }
    draw(s){
      if(!this.hasRidges&&globalThis.EchoHills?.ready){this.art=panorama();this.hasRidges=true;}
      const {w,h,camera:c}=this;
      const ctx=this.sky.getContext("2d"),f=h/(2*Math.tan(c.fov*Math.PI/360));
      const width=tau*f,top=h/2-Math.tan(-c.rotation.x)*f-642*width/6144;
      const x0=w/2-(.5-c.rotation.y/tau)*width;
      ctx.fillStyle="#192741";ctx.fillRect(0,0,w,h);
      for(let x=x0-Math.ceil(x0/width)*width;x<w;x+=width)ctx.drawImage(this.art,x,top,width+1,1280*width/6144);
      this.world.draw(s,c);
      if(this.gpu)this.gpu.render(this.scene,c);else this.soft.draw(c);
    }
    dispose(){
      const seen=new Set();
      for(const root of [this.world.fixed,this.world.live])root.traverse(o=>{
        for(const item of [o.geometry,o.material,o.material?.map])if(item&&!seen.has(item)){item.dispose();seen.add(item);}
      });
      this.gpu?.dispose();this.gpu?.forceContextLoss();
    }
  }
  globalThis.EchoRooftop={build,Renderer};
})();
