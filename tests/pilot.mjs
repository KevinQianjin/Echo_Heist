import test from "node:test";
import assert from "node:assert/strict";

import "../dist/simulation.js";
import "../dist/operations.js";
import "../dist/expert.js";
import "../dist/guard-policy.js";
import "../dist/yard.js";
import "../dist/transfer.js";
import "../dist/campus.js";
import "../dist/records.js";
import "../dist/quiz.js";
import model from "../models/pilot.json" with {type: "json"};
import "../dist/pilot.js";
import "../dist/bot-show.js";
import "../dist/audio.js";

for (const quiz of [false, true]) {
  test(`spectator clears each mission in sequence with replayable ${quiz ? "PolyU" : "classic"} inputs`, () => {
    const show = new EchoBotShow.BotShow({ model, quiz, subject: "physics" });
    const attempts = new Map();
    let answers = 0;
    for (let tick = 0; tick < 36000 && !show.finished; tick++) {
      attempts.set(show.game.level.id, show.attempt);
      const question = show.question;
      const priorChoice = question?.choice;
      const priorTicks = show.attempt.ticks;
      show.step();
      if (!question) continue;
      assert.equal(show.attempt.ticks, priorTicks, "answer time stays outside the action clock");
      if (priorChoice === undefined && question.choice !== undefined) {
        assert.equal(question.q.subject, "physics");
        assert.ok(question.options.includes(question.choice));
        assert.ok(show.library.correct(question.q, question.choice));
        answers++;
      }
    }
    assert.equal(show.phase, "complete");
    assert.deepEqual([...attempts.keys()], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.equal(show.results.length, attempts.size);
    assert.equal(answers, quiz ? attempts.size * 2 : 0);
    for (const row of show.results) {
      const attempt = attempts.get(row.level);
      const proof=attempt.proof();
      assert.deepEqual(EchoRecords.verify(proof), attempt.result());
      const shots=proof.events.filter(e=>e[0]==="pulse");
      assert.ok(shots.length && shots.every(e=>e.length===4));
      const misses=proof.events.map(e=>e[0]==="pulse"?["pulse",70000,70000,70000]:e);
      assert.throws(()=>EchoRecords.verify({...proof,events:misses}),/invalid-run/);
      assert.deepEqual(row, { ...attempt.result(), correct: quiz ? 2 : 0, answers: quiz ? 2 : 0 });
      assert.equal(row.medal, "gold");
      assert.equal(row.retries, 0);
    }
  });

  test(`a single ${quiz ? "PolyU" : "classic"} demo starts and stops on the selected level`, () => {
    for (const {id: level} of EchoCampaign.levels) {
      const show = new EchoBotShow.BotShow({model, level, quiz, subject: "math"});
      const game = show.game;
      assert.equal(game.level.id,level);
      for(let tick=0; tick<4000 && !show.finished; tick++) show.step();
      assert.equal(show.phase,"complete");
      for(let tick=0; tick<100; tick++) show.step();
      assert.equal(show.game,game);
      assert.deepEqual(show.results.map(r=>r.level),[level]);
      assert.equal(show.results[0].correct,quiz?2:0);
      assert.equal(EchoRecords.verify(show.attempt.proof()).level,level);
    }
  });
}

test("the pilot takes the light bridge, with one cue per transfer and the acceleration lane",()=>{
  const show=new EchoBotShow.BotShow({model,level:7});
  const sounds=[];
  const cues=new EchoAudio.Cues({follow(){},effect:name=>sounds.push(name)});
  for(let tick=0;tick<2000&&!show.finished;tick++){
    cues.update(show.game);
    show.step();
    cues.update(show.game);
  }
  assert.equal(show.phase,"complete");
  assert.deepEqual(sounds.filter(name=>["dock","pickup","clamp","retrieve"].includes(name)),
    ["pickup","clamp","retrieve"]);
  assert.ok(show.game.paired&&show.game.boost);
  assert.equal(sounds.filter(name=>name==="surgeLane").length,1);
  assert.ok(sounds.filter(name=>name==="portPulse").length>6);
  assert.ok(sounds.includes("incoming")&&sounds.includes("bubblePop"));
  assert.deepEqual(sounds.filter(name=>name==="finishYard"||name==="kingWin"),["finishYard","kingWin"]);
  assert.ok(sounds.includes("deckStep")&&sounds.includes("grateStep"));
});

test("unknown or unavailable demo levels cannot start",()=>{
  for(const level of [-1,1.2,13,"7"])assert.throws(()=>new EchoBotShow.BotShow({model,level}),RangeError);
  assert.throws(()=>new EchoBotShow.BotShow({model:{policies:{1:model.policies[1]}},level:7}),RangeError);
});

test("learned answer choices survive reshuffling across the built-in physics and maths bank", () => {
  const library = new EchoQuiz.Library(null);
  const ids = new Set();
  for (let deal = 0; deal < EchoQuiz.practice.length * 2; deal++) {
    const { q, options } = library.next();
    const choice = model.answers[q.id];
    assert.ok(options.includes(choice));
    assert.ok(library.correct(q, choice));
    ids.add(q.id);
  }
  assert.equal(ids.size, EchoQuiz.practice.length);
});

test("a paused demonstration freezes both the mission and the pending question", () => {
  const show = new EchoBotShow.BotShow({ model, quiz: true });
  for (let tick = 0; tick < 300 && show.phase !== "question"; tick++) show.step();
  assert.equal(show.phase, "question");
  show.paused = true;
  const before = [show.phaseTicks, show.game.time, show.attempt.ticks, show.question.choice];
  for (let tick = 0; tick < 250; tick++) show.step();
  assert.deepEqual([show.phaseTicks, show.game.time, show.attempt.ticks, show.question.choice], before);
  show.paused = false;
  for (let tick = 0; tick < 225; tick++) show.step();
  assert.equal(show.phase, "playing");
  assert.equal(show.game.quizCorrect, 1);
});

test("each station plays its own cue on the demonstration route",()=>{
  for(const [i,expected] of ["vent","pump","surge","relay","airlock","orbit"].entries()){
    const show=new EchoBotShow.BotShow({model,level:i+1});
    const sounds=[];
    const cues=new EchoAudio.Cues({follow(){},effect:name=>sounds.push(name)});
    for(let n=0;n<4000&&!show.finished;n++){
      cues.update(show.game);show.step();cues.update(show.game);
      const after=sounds.length;cues.update(show.game);
      assert.equal(sounds.length,after);
    }
    assert.equal(show.phase,"complete");assert.ok(sounds.includes(expected),expected);
    assert.ok(sounds.includes("portPulse")&&sounds.includes("sparkle"));
  }
});

test("players staying aboard the warehouse lift hear one arrival bell",()=>{
  const game=EchoCampaign.createMission(1),sounds=[];
  const cues=new EchoAudio.Cues({follow(){},effect:name=>sounds.push(name)});
  game.start();game.player.use="crane";
  for(let i=0;i<240;i++){game.stepMechanisms(EchoSim.STEP);cues.update(game);}
  assert.equal(game.liftY,EchoSim.H);
  assert.equal(sounds.filter(n=>n==="arrival").length,1);
});
