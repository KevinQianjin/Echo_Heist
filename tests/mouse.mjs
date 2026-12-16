import assert from "node:assert/strict";
import test from "node:test";
import "../dist/mouse.js";

function setup(){
  const doc=new EventTarget(),events=[];
  const node={contains:e=>e===doc};
  function change(to){doc.pointerLockElement=to;doc.dispatchEvent(new Event("pointerlockchange"));}
  doc.exitPointerLock=()=>change(null);
  node.requestPointerLock=()=>change(node);
  const mouse=new EchoMouse(doc,()=>{});
  const owner={node,move:(x,y)=>events.push([x,y]),down:e=>events.push("down"+e.button),
    up:e=>events.push("up"+e.button),clear:()=>events.push("clear"),escape:()=>{events.push("pause");mouse.use(null);}};
  const send=(type,data)=>doc.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
  return {mouse,doc,owner,node,events,send,change};
}

test("locked movement uses relative deltas at a fixed client position, and Alt releases without pausing",()=>{
  const {mouse,owner,node,doc,events,send}=setup();
  mouse.use(owner);
  assert.equal(doc.pointerLockElement,node);
  const move={clientX:280,clientY:170,movementX:146,movementY:-90};
  send("mousemove",move);send("mousemove",move);
  send("mousedown",{button:2});send("mouseup",{button:2});
  assert.deepEqual(events,[[146,-90],[146,-90],"down2","up2"]);
  mouse.hold(true);
  assert.equal(doc.pointerLockElement,null);
  send("mousedown",{button:0});send("mousemove",move);
  assert.equal(events.at(-1),"clear");
  mouse.hold(false);assert.equal(doc.pointerLockElement,node);
  doc.exitPointerLock();
  assert.equal(events.filter(e=>e==="pause").length,1);
  assert.equal(mouse.active,false);
});

test("a rejected Alt return consumes the first click to re-enter without firing",()=>{
  const {mouse,owner,node,doc,events,send,change}=setup();
  mouse.use(owner);mouse.hold(true);
  node.requestPointerLock=()=>send("pointerlockerror");
  mouse.hold(false);
  assert.ok(mouse.retry);assert.ok(!mouse.active);
  node.requestPointerLock=()=>change(node);
  send("mousedown",{button:0});
  assert.equal(doc.pointerLockElement,node);
  assert.ok(!events.includes("down0"));
  send("mousedown",{button:0});assert.equal(events.at(-1),"down0");
  mouse.use(null);assert.equal(doc.pointerLockElement,null);
  assert.ok(!events.includes("pause"));
});

test("unsupported locks still allow movement, and a delayed grant cannot trap a menu",()=>{
  const {mouse,owner,node,doc,events,send,change}=setup();
  node.requestPointerLock=()=>{throw new Error("unavailable");};
  mouse.use(owner);assert.ok(mouse.active);
  send("mousemove",{clientX:10,clientY:4});send("mousemove",{clientX:20,clientY:1});
  assert.deepEqual(events,[[10,-3]]);
  mouse.use(null);change(node);
  assert.equal(doc.pointerLockElement,null);assert.equal(mouse.active,false);
  assert.ok(!events.includes("pause"));
});

test("an unlocked pointer ignores stale desktop movement when re-entering the view",()=>{
  const {mouse,owner,node,events,send}=setup();
  node.requestPointerLock=undefined;
  mouse.use(owner);
  send("mousemove",{clientX:83,clientY:100,movementX:600,movementY:-200});
  send("mousemove",{clientX:87,clientY:98,movementX:600,movementY:-200});
  node.contains=()=>false;
  send("mousemove",{clientX:400,clientY:500});
  node.contains=()=>true;
  send("mousemove",{clientX:440,clientY:280,movementX:500});
  assert.deepEqual(events,[[4,-2]]);
});
