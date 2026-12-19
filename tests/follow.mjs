import test from "node:test";
import assert from "node:assert/strict";
import THREE from "../dist/vendor/three.min.js";
import "../dist/simulation.js";
import "../dist/operations.js";
import "../dist/expert.js";
import "../dist/guard-policy.js";
import "../dist/yard.js";
import "../dist/transfer.js";

globalThis.THREE=THREE;
await import("../dist/follow.js");
await import("../dist/view.js");
await import("../dist/software.js");

function createRig(width,height,level=7){
  const game=EchoCampaign.createMission(level);
  game.start();
  const follow=new FollowCamera();
  follow.resize(width,height,height<350);
  follow.update(game,0);
  return {game,follow,camera:follow.camera};
}

test("the depot chase lens and tap ray agree, including after a right drag",()=>{
  for(const [width,height] of [[390,635],[1280,585]]){
    const {game,follow,camera}=createRig(width,height);
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game,camera,mode:"follow",w:width,h:height,
      stage:{getBoundingClientRect:()=>({left:8,top:52,width,height})},
      ray:new THREE.Raycaster(),plane:new THREE.Plane(new THREE.Vector3(0,1,0)),
      point:new THREE.Vector3(),right:new THREE.Vector3()
    });
    const press={currentTarget:{},pointerId:2,button:2,pointerType:"mouse",clientX:211,clientY:173};
    follow.begin(press);follow.turn({...press,clientX:209});assert.equal(follow.end(press),false);
    follow.begin(press);follow.turn({...press,clientX:266,clientY:143});assert.equal(follow.end(press),true);
    follow.update(game,.1);
    view.right.setFromMatrixColumn(camera.matrixWorld,0);
    const movement=view.keyboardVector(0,-1);
    assert.ok(Math.abs(Math.hypot(movement.x,movement.z)-1)<.0001);
    const x=game.player.x+movement.x,z=game.player.z+movement.z;
    const screen=view.project(x,0,z);
    const point=view.floorAt(screen.x+8,screen.y+52);
    assert.ok(Math.hypot(x-point.x,z-point.z)<.00001);
    assert.equal(game.time,0);
  }
});

test("depot aim, backpedal and strafing cannot steer the chase camera",()=>{
  const {game:g,follow:f,camera}=createRig(1180,625);
  const view=Object.assign(Object.create(WarehouseView.prototype),{game:g,mode:"follow",follow:f});
  const p=g.player,start=f.yaw,feet=new THREE.Vector3(p.x,p.y,p.z).project(camera);
  assert.ok(Math.abs(feet.x)<.001&&feet.y<-.48&&feet.y>-.95);
  assert.ok(Math.abs(camera.position.y-p.y-1.84)<.06);
  assert.ok(Math.abs(Math.hypot(camera.position.x-p.x,camera.position.z-p.z)-3.5)<.06);
  const left={pointerType:"mouse",button:0,pointerId:1,clientX:60,clientY:100,currentTarget:{}};
  f.begin(left);f.turn({...left,clientX:61});assert.equal(f.end(left),false);
  g.pulse(-8000,2500,9000);
  let clock=0;
  for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const v=view.keyboardVector(x,y);
    const projected=new THREE.Vector3(v.x,0,v.z).transformDirection(camera.matrixWorldInverse);
    if(x)assert.ok(projected.x*x>.999);else assert.ok(projected.z*y>.97);
    for(let i=0;i<5;i++){
      g.tick(EchoSim.STEP,v.x,v.z);clock+=EchoSim.STEP;f.update(g,clock);
      assert.equal(f.yaw,start);
    }
  }
  const right={...left,button:2};
  f.begin(right);f.turn({...right,clientX:380});assert.ok(f.end(right));
  assert.ok(f.yaw>start+1);const forward=view.keyboardVector(0,-1);
  assert.ok(Math.abs(forward.x-Math.sin(start))<1e-6);
  f.recenter(g);
  const a=g.level.points.a,heading=Math.atan2(a.x-p.x,p.z-a.z);
  for(let i=0;i<35;i++)f.update(g,clock+=EchoSim.STEP);
  assert.ok(Math.abs(f.yaw-heading)<.002);
});

test("holding right orbits the player and returns to the exact pitch and heading on release",()=>{
  for(const first of [false,true]){
    const {game:g,follow:f,camera}=createRig(1120,610);
    f.reset(first);f.resize(1120,610,false);f.update(g,0);
    const start=f.yaw,tilt=f.tilt,eye=camera.position.clone(),dir=camera.getWorldDirection(new THREE.Vector3());
    const press={currentTarget:{},pointerType:"mouse",pointerId:1,button:2,clientX:446,clientY:245,timeStamp:0};
    f.begin(press);assert.equal(f.end({...press,timeStamp:80}),false);
    f.begin(press);assert.equal(f.end({...press,timeStamp:460}),true);
    assert.equal(f.orbit,null);
    f.begin(press);f.turn({...press,clientX:960,clientY:313});
    f.update(g,.05);
    assert.equal(f.travelYaw,start);assert.ok(f.orbit.held);
    assert.ok(dir.dot(camera.getWorldDirection(new THREE.Vector3()))<-.82);
    if(!first)assert.ok(eye.distanceTo(camera.position)>5.6);
    assert.equal(f.end({...press,timeStamp:430}),true);
    const side=f.yaw;
    f.update(g,.13);assert.ok(f.yaw>start&&f.yaw<side);
    f.begin(press);f.turn({...press,clientX:306});f.update(g,.2);
    assert.equal(f.travelYaw,start);assert.equal(f.end({...press,type:"pointercancel"}),true);
    for(let i=1;i<=30;i++)f.update(g,.2+i/30);
    assert.equal(f.orbit,null);assert.equal(f.yaw,start);assert.equal(f.tilt,tilt);
    assert.ok(camera.position.distanceTo(eye)<.001);
  }
});

test("the chase lens eases back and over the shoulder without turning during escort",()=>{
  const {game:g,follow:f,camera}=createRig(1100,590);
  const yaw=f.yaw,rest=f.radius;
  const advance=n=>{for(let i=0;i<n;i++)f.update(g,f.clock+EchoSim.STEP);};
  g.sprint=g.player.walking=true;advance(15);assert.ok(f.radius>rest+.35);
  g.sprint=g.player.walking=false;advance(18);assert.ok(f.radius<rest+.04);
  const p=g.player;
  Object.assign(p,{x:1,y:2,z:0,layer:"upper"});
  g.yard.enter(g);advance(22);
  const chest=new THREE.Vector3(p.x,p.y+1.3,p.z).project(camera);
  assert.ok(chest.x<-.1&&chest.x>-.6);
  const standard=f.radius;p.giant=true;advance(19);
  assert.ok(f.radius>standard+1);
  const before=f.anchor.y;p.air=1.3;advance(7);
  assert.ok(f.anchor.y>before+.35&&f.anchor.y<before+.85);
  assert.equal(f.yaw,yaw);
});

test("a sweep past lift pillars shortens the boom without pushing it through the character",()=>{
  const {game:g,follow:f,camera}=createRig(1120,590);
  const p=g.player;
  Object.assign(p,{...g.level.points.car,layer:"lift"});
  const fixed=new THREE.Group();
  for(const a of [-1,1])for(const b of [-1,1]){
    const post=new THREE.Mesh(new THREE.BoxGeometry(.25,3.48,.25));
    post.position.set(p.x+a*.99,.47,p.z+b*1.3);fixed.add(post);
  }
  f.setWalls(fixed);
  let min=Infinity,previous=null;
  for(let i=0;i<=128;i++){
    f.yaw=i*Math.PI/64;f.update(g,(i+1)/30);
    const pitch=camera.rotation.x;
    if(previous!==null)assert.ok(Math.abs(previous-pitch)<.2);
    min=Math.min(min,f.radius);previous=pitch;
    assert.ok(!f.bounds.some(box=>box.containsPoint(camera.position)));
  }
  assert.ok(min>2.6&&min<3.45);
});

test("rear warnings follow only incoming player-directed bubbles and never steer the lens",()=>{
  const {game:g,follow:f}=createRig(390,630),p=g.player;
  f.yaw=0;g.yard.enter(g);
  const b=g.yard.enemies[0];Object.assign(b,{x:p.x-1,z:p.z+2,tele:.3});
  assert.ok(f.warning(g)<-Math.PI/2);b.echo=true;assert.equal(f.warning(g),null);
  const o={x:p.x+2,z:p.z+2,dx:-1,dz:-1};
  g.yard.orbs=[o];assert.ok(f.warning(g)>Math.PI/2);
  o.reflected=true;assert.equal(f.warning(g),null);o.reflected=false;
  o.dx=o.dz=1;assert.equal(f.warning(g),null);
  o.dx=o.dz=-1;f.yaw=Math.PI;assert.equal(f.warning(g),null);
});

test("following a rising lift and rewinding do not carry the old camera position across loops",()=>{
  const {game,follow}=createRig(1190,565);
  const atSpawn=follow.anchor.clone();
  Object.assign(game.player,{...game.level.points.car,y:game.level.upper});
  for(let i=1;i<=30;i++)follow.update(game,i/30);
  assert.ok(Math.abs(follow.anchor.y-atSpawn.y-game.level.upper)<.001);
  game.retry();follow.update(game,1.1);
  assert.ok(follow.anchor.distanceTo(atSpawn)<.001);
});

test("first-person eye and forward controls follow the deck, lift and a free look",()=>{
  for(const [width,height] of [[390,635],[1190,565]]){
    const {game,follow,camera}=createRig(width,height);
    follow.reset(true);follow.resize(width,height,false);follow.update(game,0);
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game,camera,mode:"first",w:width,h:height,follow,
      stage:{getBoundingClientRect:()=>({left:0,top:0,width,height})},
      ray:new THREE.Raycaster(),plane:new THREE.Plane(new THREE.Vector3(0,1,0)),
      point:new THREE.Vector3(),right:new THREE.Vector3()
    });
    const origin=camera.position.clone();
    const check=()=>{
      const p=game.player;
      assert.ok(camera.position.distanceTo(new THREE.Vector3(p.x,p.y+1.62,p.z))<1e-6);
      view.right.setFromMatrixColumn(camera.matrixWorld,0);
      const dir=camera.getWorldDirection(new THREE.Vector3());dir.y=0;dir.normalize();
      const movement=view.keyboardVector(0,-1);
      assert.ok(Math.hypot(movement.x-dir.x,movement.z-dir.z)<1e-6);
    };
    check();
    const a=game.level.points.a,spot=view.project(a.x,0,a.z),picked=view.floorAt(spot.x,spot.y);
    assert.ok(Math.hypot(a.x-picked.x,a.z-picked.z)<1e-5);
    const press={currentTarget:{},pointerId:9,button:0,pointerType:"touch",clientX:100,clientY:100};
    const start=follow.yaw;
    follow.begin(press);follow.turn({...press,clientX:170,clientY:160});assert.equal(follow.end(press),true);
    follow.update(game,.1);check();assert.ok(follow.yaw>start);
    Object.assign(game.player,{...game.level.points.car,y:game.level.upper});
    follow.update(game,.2);check();
    game.retry();follow.update(game,.3);check();assert.ok(camera.position.distanceTo(origin)<1e-6);
    follow.reset(false);follow.resize(width,height,false);follow.update(game,.4);
    assert.ok(camera.position.distanceTo(origin)>3);
  }
});

test("perspective fallback clips a surface straddling the near plane and invalidates a moving view",()=>{
  const width=90,height=60;
  const ctx={createImageData:()=>({data:new Uint8ClampedArray(width*height*4)}),putImageData(){}};
  const fixed=new THREE.Group(),geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute([-.8,-.6,-2,.8,-.6,-2,0,.6,.3],3));
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0xff0000,side:THREE.DoubleSide}));
  fixed.add(mesh);
  const view=new SoftwareView({getContext:()=>ctx},fixed,new THREE.Group());
  globalThis.devicePixelRatio=1;
  view.resize(width,height,true);
  const camera=new THREE.PerspectiveCamera(60,width/height,.1,50);
  camera.updateMatrixWorld();view.draw(camera);
  const coverage=()=>view.img.data.filter((v,i)=>i%4===3&&v>0).length;
  assert.ok(coverage()>0&&coverage()<width*height);
  camera.position.x=8;camera.updateMatrixWorld();view.draw(camera);
  assert.equal(coverage(),0);
});

test("touch targets stay clear of each other, mission prompts and the joystick",()=>{
  const panels=[
    {left:10,right:380,top:10,bottom:170},
    {left:16,right:112,top:651,bottom:747},
    {left:260,right:380,top:645,bottom:752},
    {left:10,right:380,top:763,bottom:834},
    {left:50,right:340,top:604,bottom:638},
  ];
  for(const {id} of EchoCampaign.levels){
    const {game,follow}=createRig(390,844,id);
    const buttons=game.level.marks.map(()=>({style:{},classList:{toggle(){}}}));
    for(const first of [true,false]){
      follow.reset(first);follow.resize(390,844,false);
      for(let i=0;i<12;i++){
        follow.yaw=i*Math.PI/6;follow.update(game,i/12);
        follow.markers(game,buttons,panels,true,true);
        const blocks=panels.slice();
        for(const el of buttons.filter(el=>!el.hidden)){
          const x=parseFloat(el.style.left),y=parseFloat(el.style.top);
          const r={left:x-46,right:x+46,top:y-22,bottom:y+22};
          assert.ok(r.left>=0&&r.right<=390&&r.top>=0&&r.bottom<=844);
          for(const b of blocks)assert.ok(r.left>=b.right||r.right<=b.left||r.top>=b.bottom||r.bottom<=b.top,"overlap in level "+id);
          blocks.push(r);
        }
      }
    }
  }
});
test("first-person and shoulder controls keep all available markers distinct across the campaign",()=>{
  for(const {id} of EchoCampaign.levels){
    for(const [w,h] of [[320,355],[390,635],[844,238],[1280,585]]){
      const {game,follow,camera}=createRig(w,h,id);
      const buttons=game.level.marks.map(()=>({style:{},classList:{toggle(){}}}));
      for(const first of [false,true]){
        follow.reset(first);follow.resize(w,h,h<350);follow.update(game,0);
        const {x,y,z}=game.player;
        if(first)assert.ok(camera.position.distanceTo(new THREE.Vector3(x,y+1.62,z))<1e-6);
        else assert.ok(follow.anchor.distanceTo(camera.position)>1);
        assert.ok(game.level.points[FollowCamera.objective(game)]);
        for(let i=0;i<16;i++){
          follow.yaw=i*Math.PI/8;follow.update(game,i/16);follow.markers(game,buttons);
          const seen=[];
          for(const [j,button] of buttons.entries()){
            assert.equal(button.hidden,game.level.marks[j].id==="vent");
            if(button.hidden)continue;
            const u=parseFloat(button.style.left),v=parseFloat(button.style.top);
            assert.ok(u>=25&&u<w-25&&v>10&&v<h-10);
            for(const [a,b] of seen)assert.ok(Math.abs(a-u)>=(w<=680?60:74)||Math.abs(b-v)>=(w<=680?25:28),
              "overlap at level "+id+", width "+w+", angle "+i);
            seen.push([u,v]);
          }
        }
      }
    }
  }
});

for(const [w,h,boxes] of [
  [1440,810,[
    {left:32,right:392,top:27,bottom:195},
    {left:566,right:874,top:27,bottom:90},
    {left:1090,right:1408,top:27,bottom:91},
    {left:396,right:1044,top:681,bottom:783}
  ]],
  [390,844,[
    {left:16,right:83,top:680,bottom:747}, // joystick after turning away from A
    {left:10,right:380,top:762,bottom:835},
    {left:257,right:380,top:684,bottom:744}
  ]]
])test(`station labels clear the HUD and touch controls in both aiming views at ${w}×${h}`,()=>{
  const {game,follow}=createRig(w,h,1);
  const buttons=game.level.marks.map(()=>({style:{},classList:{toggle(){}}}));
  for(const first of [true,false]){
    follow.reset(first);
    for(let i=0;i<16;i++){
      follow.yaw=i*Math.PI/8;
      follow.update(game,i/16);
      follow.markers(game,buttons,boxes);
      for(const label of buttons.filter(b=>!b.hidden)){
        const x=parseFloat(label.style.left),y=parseFloat(label.style.top);
        for(const box of boxes){
          assert.ok(x+37<=box.left||x-37>=box.right||y+14<=box.top||y-14>=box.bottom,
            "label behind a field control at "+x+", "+y);
        }
      }
    }
  }
});

test("first-person taps intersect the actual reactor and observatory slopes",()=>{
  for(const id of [3,6]){
    const w=1080,h=600,{game,follow,camera}=createRig(w,h,id);
    const [foot,run,rise]=game.level.ramp;
    Object.assign(game.player,{x:foot-.4,y:0,z:0});
    follow.reset(true);follow.resize(w,h,false);follow.update(game,0);
    follow.yaw=Math.PI/2;follow.tilt=.14;follow.update(game,.2);
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game,camera,mode:"first",w,h,stage:{getBoundingClientRect:()=>({left:0,top:0,width:w,height:h})},
      ray:new THREE.Raycaster(),plane:new THREE.Plane(),point:new THREE.Vector3()
    });
    for(const t of [.4,.67,.91]){
      const x=foot+t*run,screen=view.project(x,rise*t,.17),hit=view.floorAt(screen.x,screen.y);
      assert.ok(hit&&Math.hypot(hit.x-x,hit.z-.17)<1e-5);
    }
  }
});

test("the vent appears only while the warehouse container passes the opening",()=>{
  const {game,follow}=createRig(390,615,1);
  const buttons=game.level.marks.map(()=>({style:{},classList:{toggle(){}}}));
  const vent=buttons[game.level.marks.findIndex(m=>m.id==="vent")];
  Object.assign(game.player,{...game.level.points.lift,layer:"lift"});
  for(const y of [0,1.12,1.72,2.18,EchoSim.H]){
    game.player.y=game.liftY=y;follow.update(game,y);follow.markers(game,buttons);
    assert.equal(vent.hidden,y===0||y===EchoSim.H);
  }
});

test("the pointer hits a projected guard and misses off-target on every level and lens",()=>{
  const w=1120,h=620;
  for(const level of EchoCampaign.levels)for(const mode of ["follow","first","isometric","overhead"]){
    const {game:g,follow}=createRig(w,h,level.id);
    const station=level.receiver?.station||"a",p=level.points[station];
    Object.assign(g.player,p,{y:g.height(p.x,p.z)});
    if(level.id===3)g.charge=1;
    if(level.id===5){g.phase=1;g.charge=.66;g.contacts.add("b");}
    if(level.id===6){g.phase=2;g.time=13.6;g.contacts.add("c").add("d");}
    const label=level.id+" / "+mode;
    if(level.id===7)Object.assign(g.player,{x:.3,y:2,z:0,layer:"upper"});
    assert.equal(g.shotTarget,null);
    g.yard.enter(g);
    assert.equal(g.shotTarget,"yard",label);
    const stage={dataset:{},style:{setProperty(){}},
      getBoundingClientRect:()=>({left:26,top:80,width:w*.8,height:h*.8})};
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      stage,game:g,follow,w,h,point:new THREE.Vector3(),right:new THREE.Vector3(),scene:{},
      overview:new THREE.OrthographicCamera(-19,19,10.5,-10.5,.1,100),
      resize(){follow.resize(w,h,false);}
    });
    view.setCamera(mode);
    if(view.perspective){
      if(level.id===7)follow.yaw=Math.PI/2;
      for(let j=0;j<25;j++)follow.update(g,j/30);
    }
    const b=g.yard.pick(g),{x,y}=view.project(b.x,b.y,b.z);
    const cursor=view.pointerAt(26+x*.8,80+y*.8);
    const shot=view.shotAt(cursor);
    assert.ok(shot?.aligned,label);
    assert.deepEqual(shot.coords,[b.x,b.y,b.z].map(n=>Math.round(n*1000)));
    assert.equal(view.pointerAt(25,83),null);
    const miss=view.shotAt(view.pointerAt(27,81));
    assert.equal(miss.aligned,false,label);
    g.pulse(...miss.coords);
    assert.equal(g.launch.hit,false,label);
  }
});

test("first-person taps land on the tilted bridge, and not in the open gap",()=>{
  const w=1024,h=608,{game,follow,camera}=createRig(w,h);
  Object.assign(game.player,{x:-4.52,y:0,z:2.15});
  follow.reset(true);follow.resize(w,h,false);follow.update(game,0);
  follow.yaw=Math.PI/2;follow.tilt=.08;follow.update(game,.2);
  const view=Object.assign(Object.create(WarehouseView.prototype),{
    game,camera,mode:"first",w,h,stage:{getBoundingClientRect:()=>({left:0,top:0,width:w,height:h})},
    ray:new THREE.Raycaster(),plane:new THREE.Plane(),point:new THREE.Vector3()
  });
  const [start,end]=game.level.skybridge;
  for(const t of [.24,.54,.86]){
    const x=start+(end-start)*t,p=view.project(x,t*game.level.upper,2.14).clone();
    game.paired=false;
    const before=view.floorAt(p.x,p.y);
    assert.ok(!before||Math.abs(before.x-x)>.1);
    game.paired=true;
    const hit=view.floorAt(p.x,p.y);
    assert.ok(hit&&Math.hypot(hit.x-x,hit.z-2.14)<1e-5);
  }
});

test("running toward A preserves the chosen view and never spawns an exploration target",()=>{
  for(const first of [false,true])for(const [w,h] of [[390,640],[1090,615]]){
    const {game,follow,camera}=createRig(w,h);
    follow.reset(first);follow.resize(w,h,false);follow.update(game,0);
    follow.look(.4,0,.08);const yaw=follow.yaw;
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game,camera,mode:first?"first":"follow",w,h,point:new THREE.Vector3()
    });
    const buttons=game.level.marks.map(()=>({style:{},classList:{toggle(){}}}));
    game.target("a");
    for(let i=1;i<=68;i++){
      game.tick(EchoSim.STEP);follow.update(game,i*EchoSim.STEP);
      if(i===12)game.pulse();
      assert.equal(follow.yaw,yaw);
      assert.equal(game.shotTarget,null);
      assert.equal(game.shots.length,0);
      assert.equal(view.shotAt({x:.12,y:.18}),null);
      follow.markers(game,buttons);
    }
    assert.ok(game.powered);assert.equal(game.near(),"a");
  }
});

test("the same pointer delta turns all seven views with the walking basis and never drifts",()=>{
  for(const l of EchoCampaign.levels){
    const {game,follow:f,camera}=createRig(1024,600,l.id);
    const view=Object.assign(Object.create(WarehouseView.prototype),{game,mode:"follow",follow:f});
    const initial=f.yaw,tilt=f.tilt;
    f.pan(270,-45);
    f.update(game,1/60);
    assert.ok(f.yaw>initial&&f.yaw<initial+.19);
    for(let i=2;i<=45;i++)f.update(game,i/60);
    assert.ok(Math.abs(f.yaw-initial-270*4.6/1024)<.001);
    assert.ok(f.tilt<tilt);
    const ahead=view.keyboardVector(0,-1),side=view.keyboardVector(1,0),back=view.keyboardVector(0,1);
    const look=camera.getWorldDirection(new THREE.Vector3());look.y=0;look.normalize();
    assert.ok(Math.hypot(look.x-ahead.x,look.z-ahead.z)<.0001);
    assert.ok(Math.abs(side.x*ahead.x+side.z*ahead.z)<.0001);
    assert.equal(ahead.x,-back.x);assert.equal(ahead.z,-back.z);
    const press={currentTarget:{},button:2,pointerType:"mouse",clientX:10,clientY:30,pointerId:21};
    const heading=f.yaw;
    f.begin(press);f.turn({...press,clientX:460});f.update(game,.8);
    assert.deepEqual(view.keyboardVector(0,-1),ahead);
    assert.ok(Math.abs(f.yaw-heading)>2.9);
    assert.ok(f.end(press));
    for(let i=1;i<64;i++)f.update(game,.8+i/30);
    assert.equal(f.yaw,heading);
  }
});

test("the desktop shoulder clears the character and the centre ray can tag the crane guard on either lens",()=>{
  for(const first of [false,true]){
    const {game:g,follow:f,camera}=createRig(1240,590,1);
    Object.assign(g.player,g.level.points.crane);
    g.yard.enter(g);
    f.centered=true;f.reset(first);f.resize(1240,590,false);
    for(let i=0;i<40;i++)f.update(g,i/30);
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game:g,follow:f,camera,mode:first?"first":"follow",point:new THREE.Vector3(),w:1240,h:590
    });
    if(!first)assert.ok(view.project(g.player.x,1.6,g.player.z).x<550);
    const aim=view.shotAt({x:0,y:0});
    assert.ok(aim.aligned&&aim.available);
    g.pulse(...aim.coords);assert.ok(g.launch.hit);
    const turn=f.yaw;
    f.begin({button:2},true);f.relative(680,-29,1);
    assert.equal(f.travelYaw,turn);assert.notEqual(f.yaw,turn);
    f.end({button:2});
    for(let i=40;i<60;i++)f.update(g,i/30);
    assert.equal(f.orbit,null);assert.equal(f.yaw,turn);
    for(let i=60;i<100;i++){f.relative(55,0,1);f.update(g,i/30);}
    assert.ok(f.yaw>turn+Math.PI*2);
  }
});

test("walking diagonally to the first guard settles the centre reticle in both views",()=>{
  for(const first of [false,true]){
    const {game,follow,camera}=createRig(1280,610,1);
    follow.centered=true;
    follow.reset(first);
    follow.update(game,0);
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game,camera,mode:first?"first":"follow",w:1280,h:610,follow,
      point:new THREE.Vector3(),right:new THREE.Vector3()
    });
    for(let i=1;i<80;i++){
      const m=game.yard.running?{x:0,z:0}:view.keyboardVector(-1,-1);
      game.tick(EchoSim.STEP,m.x,m.z);
      follow.update(game,i*EchoSim.STEP);
    }
    assert.ok(game.yard.running);
    assert.ok(view.shotAt({x:0,y:0}).aligned);
  }
});

test("the Choi Hung camera moves in on ascent, clears the gantry and eases back out at the landing",()=>{
  for(const [w,h] of [[390,652],[1280,616]]){
    const {game:g,follow:f,camera}=createRig(w,h,1);
    f.centered=true;
    const steel=new THREE.Group();
    const beam=new THREE.Mesh(new THREE.BoxGeometry(7.3,.2,.36));
    beam.position.set(-2,4.91,.56);steel.add(beam);
    f.setWalls(steel,1);
    Object.assign(g.player,{...g.level.points.lift,layer:"lift",walking:false});
    g.tapes=[{frames:[{use:"crane"}],flags:{crane:true},duration:2}];
    const t=()=>Math.atan2(g.level.points.lock.x-g.player.x,g.player.z-g.level.points.lock.z);
    for(let i=1;i<=143;i++){
      g.player.y=g.liftY=Math.min(EchoSim.H,.71*i/30);
      f.update(g,i/30);
      assert.ok(camera.position.y>g.liftY);
      assert.ok(f.radius>2.5);
      if(i===90){
        assert.ok(Math.abs(t()-f.yaw)<.02);
        assert.ok(f.radius<4.1);
        assert.ok(beam.material.transparent&&beam.material.opacity<.3);
      }
    }
    for(let i=144;i<=183;i++)f.update(g,i/30);
    assert.ok(f.radius>4.4);
    Object.assign(g.player,{x:3.23,z:-1.2,layer:"upper"});
    f.update(g,6.2);
    assert.equal(beam.material.transparent,false);
    assert.equal(beam.material.opacity,1);
  }
});

test("the first ride keeps the vent quiet unless the player looks at it, including in first-person",()=>{
  for(const first of [false,true]){
    const {game:g,follow:f}=createRig(1120,640,1);
    f.reset(first);f.update(g,0);
    const p=g.player;
    Object.assign(p,{...g.level.points.lift,layer:"lift",y:1.6});g.liftY=p.y;
    const yaw=f.yaw;
    for(let i=1;i<=15;i++)f.update(g,i/30);
    if(first)assert.equal(f.yaw,yaw);
    assert.equal(f.ventVisible(g,false),false);
    assert.equal(f.ventVisible(g,true),true);
    f.look(1,0,.1);
    const manual=f.yaw;
    for(let i=16;i<=30;i++)f.update(g,i/30);
    assert.equal(f.yaw,manual);
    f.yaw=Math.atan2(1.4-p.x,p.z-.67);f.tilt=.27;
    assert.equal(f.ventVisible(g,false),true);
    g.liftY=p.y=2.34;
    assert.equal(f.ventVisible(g,true),false);
  }
});

test("an arrival from a downward view frames an actual guard once, then yields to the player",()=>{
  for(const level of EchoCampaign.levels)for(const first of [false,true]){
    const w=1280,h=630,{game:g,follow:f,camera}=createRig(w,h,level.id);
    const station=level.points[level.receiver?.station||"a"];
    Object.assign(g.player,station,{y:g.height(station.x,station.z)});
    if(level.car)Object.assign(g.player,{x:.3,y:2,z:0,layer:"upper",walking:true});
    f.centered=true;f.reset(first);f.resize(w,h,false);f.update(g,0);
    f.tilt=.7;
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game:g,mode:first?"first":"follow",camera,follow:f,w,h,point:new THREE.Vector3()
    });
    if(level.car)g.route={action:"shelf",path:[level.points.shelf]};
    g.yard.enter(g);
    for(let i=1;i<=21;i++){
      g.time=i/30;g.yard.advance(g,1/30);f.update(g,i/30);
    }
    assert.ok(view.shotAt({x:0,y:0})?.aligned,level.title+(first?" first":" chase"));
    f.look(1,1,.08);const yaw=f.yaw,tilt=f.tilt;
    f.update(g,.72);
    assert.equal(f.yaw,yaw);assert.equal(f.tilt,tilt);
  }
});
