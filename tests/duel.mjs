import test from "node:test";
import assert from "node:assert/strict";
import "../dist/duel.js";
const {Match}=EchoDuel;

test("a light ball gives one point and the floating robot has a half-second cooldown",()=>{
  const sounds=[],m=new Match(5,n=>sounds.push(n));
  m.play();Object.assign(m.aim,m.robot);m.shoot();m.shoot();
  assert.equal(m.balls.length,1);
  m.update(.42);assert.equal(m.player,1);
  m.shoot();assert.equal(sounds.length,2);m.update(.10);
  Object.assign(m.aim,m.robot);m.shoot();m.update(.18);
  assert.equal(m.player,1);assert.deepEqual(sounds,["bubble","sparkle","bubble"]);
});

test("intercepting an incoming bubble removes it before it can score",()=>{
  for(const level of [5,6,7]){
    const m=new Match(level);m.play();m.update(1.93);
    const incoming=m.balls.find(b=>!b.own);
    m.aim={x:incoming.x,y:incoming.y};
    m.shoot();m.update(.16);
    assert.equal(m.player,1);assert.ok(!m.balls.includes(incoming));
    m.update(1.4);assert.equal(m.bot,0);
  }
});

test("ready, pause and results freeze time, and later stages increase the pace",()=>{
  let previous=0;
  for(const level of [5,6,7]){
    const m=new Match(level);m.update(20);assert.equal(m.time,0);
    m.play();m.update(1.5);m.pause();
    const before=JSON.stringify(m);m.shoot();m.update(80);assert.equal(JSON.stringify(m),before);
    m.play();m.update(30);assert.equal(m.status,"over");assert.equal(m.time,30);
    assert.ok(m.bot>previous);previous=m.bot;
    m.play();m.shoot();m.update(10);assert.equal(m.time,30);assert.equal(m.bot,previous);
  }
});
