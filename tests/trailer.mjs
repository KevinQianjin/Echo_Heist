import {test} from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";

const base = "https://echo.example/";
const movie = "media/nailong-30948115.mp4";
const size = 19962064;
const request = (path, init, env={})=>worker.fetch(new Request(base+path,init),env);

test("map includes the trailer with lazy video loading and a playable download", async()=>{
  const html=await (await request("")).text();
  const script=html.match(/<script defer src="(dispatch\.[a-f0-9]{16}\.js)"/);
  assert.ok(script, "loads the versioned selection screen");
  const dispatch=await (await request(script[1])).text();
  assert.ok(dispatch.includes('id:"dispatch-trailer","aria-controls":"trailer-player"'));
  assert.match(html,/<dialog id="trailer-player"/);
  const tag=html.match(/<video id="trailer-video"[^>]+>/)[0];
  assert.match(tag,/controls playsinline preload="none"/);
  assert.doesNotMatch(tag,/\bsrc=|autoplay/);
  assert.ok(html.includes('href="/'+movie+'" download='));
  const vtt=await request("assets/trailer-zh.vtt");
  assert.match(vtt.headers.get("Content-Type"),/^text\/vtt/);
  const captions=await vtt.text();
  assert.ok(captions.startsWith("WEBVTT"));
  assert.equal(captions.split("-->").length-1,10);
  assert.match(captions,/今次，靠晒你喇/);
  for (const art of ["hero","poster"]) {
    const img=await request("assets/trailer-"+art+".webp");
    assert.equal(img.headers.get("content-type"),"image/webp");
  }
});

test("the trailer is public and read only, and only the requested bytes are read from the bucket",async()=>{
  const gets=[];
  const MEDIA={
    head(key){assert.equal(key,movie);return {size};},
    get(key,{range}){
      assert.equal(key,movie);gets.push(range);
      const body=range ? new Uint8Array(range.length).fill(5) : "whole movie";
      return {size,body};
    }
  };
  const fetchVideo=(method,headers={})=>request(movie,{method,headers},{MEDIA});
  let res=await fetchVideo("HEAD");
  assert.equal(res.status,200);
  assert.equal(res.headers.get("Content-Type"),"video/mp4");
  assert.equal(res.headers.get("Content-Length"),String(size));
  assert.equal(res.headers.get("Accept-Ranges"),"bytes");
  assert.equal(res.body,null);
  assert.equal(gets.length,0);
  for(const [header,offset,length] of [["0-1",0,2],["884-906",884,23],["-64",size-64,64],[(size-8)+"-",size-8,8],[(size-5)+"-"+size,size-5,5]]){
    res=await fetchVideo("GET",{Range:"bytes="+header});
    assert.equal(res.status,206);
    assert.equal(res.headers.get("Content-Range"),"bytes "+offset+"-"+(offset+length-1)+"/"+size);
    assert.equal(res.headers.get("Content-Length"),String(length));
    assert.deepEqual(gets.pop(),{offset,length});
    assert.equal((await res.arrayBuffer()).byteLength,length);
  }
  for (const invalid of [size+"-","9-1","-0","-","0-1,2-3"]) {
    res=await fetchVideo("GET",{Range:"bytes="+invalid});
    assert.equal(res.status,416);
    assert.equal(res.headers.get("Content-Range"),"bytes */"+size);
  }
  for (const method of ["PUT","POST","DELETE"])assert.equal((await fetchVideo(method)).status,405);
  assert.equal(gets.length,0);
  assert.equal((await request(movie)).status,404);
  assert.equal((await request("media/other.mp4",{}, {MEDIA})).status,404);
  res=await fetchVideo("GET");
  assert.equal(res.status,200);
  assert.equal(await res.text(),"whole movie");
  assert.deepEqual(gets,[undefined]);
});
