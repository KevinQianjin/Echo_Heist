import test from "node:test";
import assert from "node:assert/strict";
import THREE from "../dist/vendor/three.min.js";
import "../dist/server/index.js";
import "../dist/input.js";
import "../dist/loop-ui.js";
globalThis.THREE=THREE;
globalThis.devicePixelRatio=1;
globalThis.window={innerHeight:760};
await import("../dist/follow.js");
await import("../dist/view.js");

function session(id){
  const g=EchoCampaign.createMission(id);
  g.start();
  const run=new EchoRecords.Attempt(g);
  const act=(...args)=>run.act(...args),tick=()=>run.step(0,0);
  const until=fn=>{
    for(let i=0;i<1900&&!fn()&&["playing","rewinding"].includes(g.status);i++)tick();
    assert.ok(fn(),[g.time,g.status,g.message].join(" "));
  };
  const at=t=>until(()=>g.time+1e-7>=t);
  const mark=name=>{act("mark",name);until(()=>!g.route);};
  const rewind=()=>{act("rewind");until(()=>g.status==="playing");};
  return {g,run,act,until,tick,at,mark,rewind};
}

function tower(){
  const s=session(1),{g,act,until,at,mark,rewind}=s;
  at(27.9);mark("crane");until(()=>g.yard.running);act("pulse");until(()=>g.yard.done);
  rewind();mark("lift");until(()=>g.liftY===EchoSim.H);at(47.7);mark("lock");
  act("rewind");assert.ok(g.review.late);assert.equal(EchoSim.lateCrane(g.craneStart),false);
  act("save",0);until(()=>g.status==="playing");
  assert.equal(Math.round(g.craneStart),29);assert.equal(Math.round(g.lockStart),49);
  mark("lift");until(()=>g.door>=EchoSim.DOOR_PASS);
  return s;
}
test("01 pressing E while passing B on the core route never changes the destination",()=>{
  for(const use of [false,true]){
    const {g,run,act,tick}=tower();
    act("mark","core");
    assert.match(EchoLoopUI.guide(g,false).note,/自動拾取/);
    for(let i=0;i<100&&g.status==="playing";i++){
      if(use&&i>=25&&i<=49){
        act("use");
        assert.equal(g.route?.action,"core");
        assert.notEqual(g.nearbyStation(),"lock");
      }
      tick();
    }
    assert.equal(g.status,"won");
    assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
  }
});
test("01 moving cancels the requested trip and a new explicit marker can still redirect it",()=>{
  const {g,run,act}=tower();
  act("mark","core");run.step(.1,0);assert.equal(g.route,null);
  act("mark","core");act("mark","lock");assert.equal(g.route.action,"lock");
});
test("01 a final timeout offers retry and keeps both tapes out of the default actions",()=>{
  const {g,act,until}=tower(),tapes=[...g.tapes];
  until(()=>g.status==="review");
  const item=(tag,cls,text)=>({tag,text,children:[],append(...nodes){this.children.push(...nodes);}});
  const body=item("div"),actions=item("div");
  EchoLoopUI.review(g,body,actions,item,(label,click)=>({...item("button",null,label),click}),act);
  assert.equal(actions.children[0].autofocus,true);
  assert.match(actions.children[0].text,/保留 A、B/);
  assert.doesNotMatch(JSON.stringify(actions),/替換|重錄/);
  assert.match(JSON.stringify(body),/管理分身/);
  actions.children[0].click();assert.deepEqual(g.tapes,tapes);
});
test("held Space or Enter cannot activate a result action until released and pressed again",()=>{
  for(const key of ["Space","Enter","NumpadEnter"]){
    const guard=new EchoInput.ResultGuard();
    assert.equal(guard.key(key,true,false,false,90),false);
    guard.open(100);
    assert.ok(guard.key(key,true,true,true,600));
    assert.ok(guard.key(key,false,false,true,650));
    assert.ok(guard.key(key,true,false,true,690));
    assert.ok(guard.key(key,false,false,true,699));
    assert.equal(guard.key(key,true,false,true,700),false);
    guard.clear();guard.open(900);
    assert.ok(guard.key(key,true,false,true,1150));
    assert.ok(guard.key(key,false,false,true,1510));
    assert.equal(guard.key("Tab",true,false,true,950),false);
  }
});
test("first-person D and chase-view strafe leave space between the player and either handrail",()=>{
  for(const id of [8,9])for(const side of [-1,1]){
    const g=EchoCampaign.createMission(id);g.start();
    const view=Object.assign(Object.create(WarehouseView.prototype),{
      game:g,mode:id===8?"first":"follow",follow:{travelYaw:Math.PI/2}
    });
    for(const [a,b,c,d] of g.level.paths){
      Object.assign(g.player,{x:(a+b)/2,z:(c+d)/2+side*.04});
      for(let n=0;n<45;n++){
        const v=g.bridgeInput(view.keyboardVector(side,0));
        g.tick(EchoSim.STEP,v.x,v.z);
      }
      const clearance=side>0?d-.05-g.player.z:g.player.z-c-.05;
      assert.ok(clearance>=.40&&clearance<.56);
      assert.equal(g.player.walking,false);
    }
  }
});
test("F recognises a missing physical code, respects shortcuts, text input and IME",()=>{
  const f=EchoInput.isFire;
  assert.ok(f({code:"KeyF"}));assert.ok(f({key:"F"}));assert.ok(f({code:"Unidentified",key:"f"}));
  for(const e of [{code:"KeyH",key:"f"},{code:"KeyF",isComposing:true},{key:"f",ctrlKey:true},
    {key:"f",target:{closest:()=>true}}])assert.equal(f(e),false);
});
test("reading a loss absorbs repeated fresh jumps long after opening, Tab then a fresh press can activate a button",()=>{
  const guard=new EchoInput.ResultGuard();
  guard.open(40);
  for(const now of [80,600,1400,3300]){
    assert.ok(guard.key("Space",true,false,true,now,true));
    assert.ok(guard.key("Space",false,false,true,now+20,false));
  }
  assert.ok(!guard.key("Tab",true,false,true,3600,true));
  assert.ok(!guard.key("Space",true,false,true,3720,false));
  assert.ok(!guard.key("Space",false,false,true,3780,false));
});
test("campus first views ignore city and other campus preferences, then recall the chosen lens on return",()=>{
  const [city,,,,,,,hku,cuhk]=EchoCampaign.levels;
  const map=new Map([["echo-heist-view-v2","isometric"]]),storage={getItem:key=>map.get(key)};
  assert.equal(EchoInput.savedCamera(city,storage),"isometric");
  assert.equal(EchoInput.savedCamera(hku,storage),"follow");
  map.set(EchoInput.cameraKey(hku),"overhead");
  assert.equal(EchoInput.savedCamera(hku,storage),"overhead");
  assert.equal(EchoInput.savedCamera(cuhk,storage),"follow");
  assert.equal(EchoInput.savedCamera(city,storage),"isometric");
});
function fight(id){
  const s=session(id),{g,act,until,at,mark,rewind}=s;
  if(id===2){mark("alpha");rewind();mark("beta");}
  if(id===3){mark("alpha");rewind();mark("beta");rewind();mark("entry");}
  if(id===4)mark("c");
  if(id===5){mark("a");at(5);mark("clear");rewind();at(7);mark("b");rewind();mark("gauge");}
  if(id===6){mark("a");at(7.5);mark("c");rewind();mark("b");at(7.5);mark("d");rewind();mark("goal");}
  if(id===7){mark("a");rewind();mark("source");until(()=>g.bridgeOpen);act("mark","shelf");}
  until(()=>g.yard.running);
  return s;
}
function lens(game,mode="overhead",w=1120,h=620,scale=1){
  const stage={dataset:{},style:{setProperty(){}},clientWidth:w,clientHeight:h,
    getBoundingClientRect:()=>({left:26,top:80,width:w*scale,height:h*scale})};
  const view=Object.assign(Object.create(WarehouseView.prototype),{
    stage,game,follow:new FollowCamera(),w,h,point:new THREE.Vector3(),right:new THREE.Vector3(),scene:{},
    overview:new THREE.OrthographicCamera(-15,15,10,-10,.1,130),guide:{},guideCtx:{setTransform(){}},you:{style:{}},draw(){}
  });
  view.setCamera(mode);
  const pointer=(x,y)=>view.pointerAt(Math.round(26+x*scale),Math.round(80+y*scale));
  return {view,pointer};
}
test("02–06 overlapping guards keep separate selectable bars at desktop, scaled and mobile sizes",()=>{
  for(const id of [2,3,4,5,6]){
    const {g,tick}=fight(id);
    const views=["overhead","isometric"].flatMap(mode=>[[1120,620,1],[800,415,.8],[390,615,1]].map(size=>lens(g,mode,...size)));
    for(const {view} of views)if(view.h<480)
      view.fieldBounds=()=>[{left:view.w-260,right:view.w,top:6,bottom:58}];
    for(let frame=0;frame<180;frame++){
      for(const {view,pointer} of views){
        for(const box of view.layoutGuardBars()){
          const b=box.bot;
          if(view.h<480&&box.x+box.w/2>view.w-260)assert.ok(box.y-box.h/2>=58);
          for(const dx of [-.4,0,.4]){
            const shot=view.shotAt(pointer(box.x+dx*box.w,box.y));
            assert.equal(shot.target,b,[id,view.mode,view.w,frame,b.i,dx].join(" "));
            assert.equal(shot.available,!b.guard);
          }
          const {x,y}=view.project(b.x,b.y,b.z);
          const shot=view.shotAt(pointer(x,y));
          assert.ok(shot.aligned);
          if(view.mode==="overhead")assert.equal(shot.target,b);
        }
      }
      tick();
    }
  }
});
test("06 both waves accept manual clicks on moving guards and offset health bars",()=>{
  for(const mode of ["overhead","isometric"]){
    const {g,run,tick,until}=fight(6),{view,pointer}=lens(g,mode),log=new EchoInput.Shots();
    const waves=new Set();
    for(let i=0;i<450&&g.yard.running;i++){
      const boxes=view.layoutGuardBars(),target=view.assistTarget();
      if(!g.charging&&target){
        waves.add(g.yard.wave);
        const bar=boxes.find(b=>b.bot===target);
        const p=view.project(target.x,target.y,target.z);
        const down=g.shots.length%2?pointer(bar.x+bar.w*.4,bar.y):pointer(p.x,p.y);
        const selected=view.shotAt(down).target;
        assert.equal(selected,target);
        tick();
        log.fire(run,view,pointer(p.x+7,p.y+2),selected);
      }
      tick();
    }
    until(()=>g.status==="won");
    assert.deepEqual([...waves],[0,1]);assert.equal(g.misses,0);
    assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
  }
});
test("06 assisted shots ignore stale cursors and use the same cooldown and ranked proof",()=>{
  const {g,run,until,tick}=fight(6),{view}=lens(g),log=new EchoInput.Shots();
  view.mouse={x:30,y:84};
  const fire=()=>log.fire(run,view,null);
  fire();fire();assert.equal(g.shots.length,1);assert.match(log.summary(g),/冷卻中/);
  for(let i=0;i<550&&g.yard.running;i++){
    if(!g.charging&&view.assistTarget())fire();
    tick();
  }
  assert.equal(g.yard.defeated,5);assert.equal(g.misses,0);
  until(()=>g.status==="won");
  assert.deepEqual(EchoRecords.verify(run.proof()),run.result());
});
test("04 manual clicks on open space miss, and a held target stays selected as it moves",()=>{
  const {g,run,until}=fight(4),{view,pointer}=lens(g),log=new EchoInput.Shots();
  const empty=pointer(8,8);
  log.fire(run,view,empty);assert.equal(g.misses,1);
  until(()=>!g.charging);
  const guard=g.yard.bots[1];
  log.fire(run,view,empty,guard);assert.equal(g.launch.foe,guard.i);
  until(()=>g.launch.applied);assert.equal(guard.hp,1);
});
test("03 shield blocks are distinct from a missed shot and retry preserves A and B",()=>{
  const {g,run,act,until}=fight(3),{view}=lens(g),log=new EchoInput.Shots(),pair=g.tapes.slice();
  until(()=>g.yard.bots[1].guard>0);
  log.fire(run,view,null,g.yard.bots[1]);
  assert.match(log.summary(g),/本輪未發球.*金盾/);
  assert.equal(view.assistTarget(),g.yard.bots[0]);
  until(()=>g.status==="caught");act("retry");assert.deepEqual(g.tapes,pair);
});
test("07 an arriving operator opens a light bridge while a separate lift is still available",()=>{
  const {g,at,mark,rewind,until}=session(7);
  at(10);mark("a");rewind();mark("source");
  assert.equal(g.readout().label,"光橋");assert.equal(g.readout().value,"等待 A");
  assert.match(EchoLoopUI.approach(g).note,/由你擊退/);
  until(()=>g.bridgeOpen);assert.equal(g.readout().value,"已展開");
});
test("02–07 the first two contacts use shields before a heart is lost",()=>{
  for(let id=2;id<=7;id++){
    const {g,until}=fight(id);
    until(()=>g.yard.contacts===2);
    assert.ok(g.yard.absorbed);assert.equal(g.yard.health,5);
    until(()=>g.yard.contacts===3);
    assert.equal(g.yard.absorbed,false);assert.equal(g.yard.health,4);
  }
});
