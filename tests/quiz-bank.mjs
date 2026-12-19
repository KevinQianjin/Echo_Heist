import test from "node:test";
import assert from "node:assert/strict";
import "../dist/quiz.js";

function storage(){
  const map=new Map();
  return {getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value)};
}
const mine={enabled:true,source:"mine",subject:"mixed",excluded:[]};

test("PolyU rejects empty fields and separators without changing a saved question",()=>{
  const bank=new EchoQuiz.Library(null);
  const original=bank.add("math","求和",["1,000","1,000","1000"]);
  assert.deepEqual(original.answers,["1,000","1000"]);
  for(const invalid of ["  ","\n","， ;、|；"]){
    assert.equal(EchoQuiz.hasAnswer(invalid),false);
    assert.equal(bank.add("math","改題",[invalid],"","",original.id),null);
  }
  assert.equal(bank.add("math","  ",["3"]),null);
  assert.equal(bank.add("physics","內建題",["1"],"","",EchoQuiz.practice[0].id),null);
  assert.equal(bank.remove(EchoQuiz.practice[0].id),false);
  assert.deepEqual(bank.own,[original]);
});

test("PolyU edits preserve the id, diagram, bookmarks and counts even on the pending draw",()=>{
  const db=storage(),bank=new EchoQuiz.Library(db,()=>.99);
  const image="data:image/png;base64,AAAA";
  const q=bank.add("math","加法",["5"],"加法",image);
  bank.add("physics","速度",["3"]);
  assert.ok(bank.configure(mine));
  bank.record(q,false);bank.record(q,true);
  assert.notEqual(bank.next().q.id,q.id);
  const updated=bank.add("math","2+2",["4","四"],"相加",image,q.id);
  assert.equal(updated.id,q.id);assert.ok(bank.persist());
  const draw=bank.next().q;
  assert.equal(draw.id,q.id);assert.equal(draw.diagram,image);
  assert.equal(bank.correct(draw,"5"),false);assert.ok(bank.correct(draw,"４"));
  const copy=new EchoQuiz.Library(db);
  assert.deepEqual(copy.review(),[{q:updated,right:1,total:2,saved:true}]);
  assert.equal(copy.own.length,2);
});

test("PolyU deleting an excluded item clears its history, bookmarks and stored image",()=>{
  const db=storage(),bank=new EchoQuiz.Library(db);
  const q=bank.add("physics","練習",["1"],"","data:image/png;base64,AAAA");
  bank.add("math","另一題",["2"]);bank.record(q,false);
  bank.configure({...mine,excluded:[q.id]});
  assert.equal(bank.remove(q.id),true);
  assert.equal(bank.remove(q.id),false);
  assert.ok(bank.persist());
  const raw=db.getItem(bank.key);
  assert.ok(!raw.includes(q.id)&&!raw.includes("data:image"));
  const copy=new EchoQuiz.Library(db);
  assert.deepEqual(copy.review(),[]);assert.equal(copy.next().q.prompt,"另一題");
});

test("PolyU a stale tab cannot restore a deleted question or overwrite another tab's edit",()=>{
  const db=storage(),a=new EchoQuiz.Library(db);
  const removed=a.add("physics","待刪除",["1"]),kept=a.add("math","舊題",["2"]);
  a.configure(mine);a.record(removed,false);
  const b=new EchoQuiz.Library(db);
  b.next();b.add("physics","另一分頁的題目",["5"]);
  a.remove(removed.id);a.add("math","新題",["3"],"","",kept.id);a.persist();
  b.record(removed,false);b.bookmark(removed,true);
  const copy=new EchoQuiz.Library(db);
  assert.deepEqual(copy.own.map(x=>x.prompt),["新題","另一分頁的題目"]);
  assert.ok(!db.getItem(a.key).includes(removed.id));
  assert.deepEqual(copy.review(),[]);
});

test("PolyU a last-question deletion or subject change keeps an active game playable",()=>{
  for(const remove of [true,false]){
    const db=storage(),bank=new EchoQuiz.Library(db),active={...mine,subject:"physics"};
    const q=bank.add("physics","自選題",["1"]);bank.configure(active);
    const running=new EchoQuiz.Library(db);
    if(remove)bank.remove(q.id);else bank.add("math","更改科目",["2"],"","",q.id);
    bank.persist();
    for(const lib of [bank,running,new EchoQuiz.Library(db)]){
      assert.equal(lib.configure(active),false);
      const draw=lib.next().q;
      assert.equal(draw.source,"practice");assert.equal(draw.subject,"physics");
      assert.equal(lib.settings.enabled,true);
    }
  }
});

test("PolyU a storage failure keeps new material in memory until a later successful save",()=>{
  const db=storage(),save=db.setItem;
  const bank=new EchoQuiz.Library(db),q=bank.add("math","計算題",["4"]);
  db.setItem=()=>{throw Error("QuotaExceededError");};
  assert.equal(bank.record(q,false),false);
  assert.ok(bank.configure(mine));assert.equal(bank.next().q.id,q.id);
  assert.equal(bank.review().length,1);
  db.setItem=save;assert.ok(bank.persist());
  assert.equal(new EchoQuiz.Library(db).review()[0].q.id,q.id);
});
