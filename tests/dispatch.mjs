import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, readdirSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {Script} from "node:vm";

test("Liquid Glass sources and license match the pinned upstream Git blobs",()=>{
  const {blobs}=JSON.parse(readFileSync("ui/upstream.json","utf8"));
  const directory="ui/liquid-glass";
  assert.deepEqual(readdirSync(directory).sort(),Object.keys(blobs).sort());
  for(const [name,id] of Object.entries(blobs)){
    const bytes=readFileSync(join(directory,name));
    const sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
    assert.equal(sha,id,name);
  }
});

test("single-file play includes the selection screen, field controls, dialogs, covers and license",()=>{
  const temp=mkdtempSync(join(tmpdir(),"echo-dispatch-"));
  try{
    const path=join(temp,"Echo-Heist-Offline.html");
    execFileSync("python3",["tools/bundle_offline.py",path]);
    const html=readFileSync(path,"utf8");
    assert.ok(html.includes('data-standalone'));
    assert.ok(!/<(?:link rel="stylesheet"|script [^>]*src=)/.test(html));
    assert.ok(html.includes(readFileSync("ui/liquid-glass/LICENSE","utf8")));
    assert.ok(html.includes(readFileSync("dist/dispatch.css","utf8")));
    const blocks=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
    const dispatch=blocks.find(code=>code.includes("var EchoDispatch="));
    assert.ok(dispatch);
    for(const id of ["dispatch","field-ui","field-modals","panel","ac-hud","ac-next-name"]){
      assert.ok(html.includes('id="'+id+'"'),id);
    }
    for(const id of ["fh-details","fh-event","fh-reload","fh-options","fh-sheet","ac-audio-state","ac-intro-skip","ac-brief","ac-pad","touch-move"]){
      assert.ok(dispatch.includes(id),id);
    }
    const campus=readdirSync("dist/assets").filter(s=>/^(campus-|landmark-).*\.webp$/.test(s));
    assert.equal(campus.length,20); // 15 additional times of day and five map landmarks
    for(const name of ["trailer-hero",...Array.from({length:12},(_,i)=>"station-"+(i+1)),...campus.map(s=>s.slice(0,-5))]){
      const webp=readFileSync("dist/assets/"+name+".webp");
      assert.ok(dispatch.includes("data:image/webp;base64,"+webp.toString("base64")),name);
    }
    for(const code of blocks)new Script(code);
  }finally{rmSync(temp,{recursive:true,force:true});}
});
