import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import "../dist/motion.js";

const source=readFileSync(new URL("../dist/motion-camera.js",import.meta.url),"utf8");
const markup=readFileSync(new URL("../dist/index.html",import.meta.url),"utf8");
function setup(){
  let now=100,fetches=0;
  const listeners={},requests=[],nodes={},tracks=[],events=[];
  const document={
    hidden:false,documentElement:{classList:{add(){},remove(){}}},
    addEventListener(key,fn){listeners[key]=fn;},
    getElementById(id){
      if(!markup.includes('id="'+id+'"'))return null;
      return nodes[id]??={
        open:false,style:{},dataset:{},setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];},
        addEventListener(key,fn){listeners[key]=fn;},pause(){},focus(){},
        showModal(){this.open=true;},close(){this.open=false;},
        getContext(){return {clearRect(){}};}
      };
    }
  };
  const makeStream=()=>{
    const track={enabled:true,stopped:false,stop(){this.stopped=true;}};
    tracks.push(track);
    return {getTracks:()=>[track],getVideoTracks:()=>[track]};
  };
  const sandbox={EchoMotion:{...EchoMotion},document,URL,crypto,AbortController,
    isSecureContext:true,Worker:class{},OffscreenCanvas:class{},createImageBitmap(){},
    performance:{now:()=>now},addEventListener(key,fn){listeners[key]=fn;},
    setTimeout,clearTimeout,cancelAnimationFrame(){},fetch(){fetches++;throw Error("network");},
    navigator:{mediaDevices:{getUserMedia(options){
      return new Promise((resolve,reject)=>requests.push({options,resolve,reject}));
    }}}};
  runInNewContext(source,sandbox);
  const camera=sandbox.EchoMotion.camera;
  const open=()=>camera.open(1,(...args)=>events.push(args),true);
  return {camera,nodes,tracks,open,requests,events,makeStream,listeners,document,
    count:()=>fetches,advance:ms=>now+=ms};
}
test("choosing a scene or control style never opens a camera or downloads the model",()=>{
  const h=setup();h.open();h.nodes["mc-full"].onclick();h.nodes["mc-training"].onclick();
  assert.equal(h.camera.full,true);assert.equal(h.requests.length,0);
  h.nodes["mc-manual"].onclick();
  assert.deepEqual(h.events,[[false,0]]);assert.equal(h.count(),0);
  assert.equal(h.camera.active,false);
});
test("permission denial has a manual escape and a late grant after cancel closes every track",async()=>{
  const h=setup();h.open();
  const a=h.nodes["mc-enable"].onclick();
  const req=h.requests[0];
  assert.equal(req.options.audio,false);assert.equal(req.options.video.facingMode,"user");
  req.reject({name:"NotAllowedError"});await a;
  assert.match(h.nodes["mc-info"].textContent,/權限/);assert.equal(h.camera.configuring,true);
  const b=h.nodes["mc-enable"].onclick();
  h.document.hidden=true;h.listeners.visibilitychange();
  h.requests[1].resolve(h.makeStream());await b;
  assert.ok(h.tracks[0].stopped);assert.equal(h.camera.configuring,false);
  assert.equal(h.count(),0);assert.deepEqual(h.events,[]);
});
test("a motion sample fires once, a phase switch clears the queue and tracking loss pauses",()=>{
  const h=setup(),c=h.camera;
  h.open();c.stream=h.makeStream();c.tracker=new EchoMotion.Tracker();
  c.finish(true);assert.deepEqual(h.events,[[true,1]]);
  c.read("fight");c.controls={...EchoMotion.idle(),event:"fire",turn:.45};
  assert.equal(c.read("fight").event,"fire");assert.equal(c.read("fight").event,"");
  c.controls.event="fire";assert.equal(c.read("walk").event,"");
  const notices=[];c.onLost=msg=>notices.push(msg);c.controls.forward=1;
  h.advance(290);assert.equal(c.read("walk").forward,0);assert.equal(notices.length,0);
  h.advance(1200);c.read("walk");c.read("walk");
  assert.equal(notices.length,1);assert.equal(c.paused,true);assert.equal(h.tracks[0].enabled,false);
  c.suspend(false);assert.equal(h.tracks[0].enabled,true);
  assert.equal(c.read("walk").forward,0);
  h.listeners.pagehide();assert.equal(h.tracks[0].stopped,true);assert.equal(c.active,false);
});
