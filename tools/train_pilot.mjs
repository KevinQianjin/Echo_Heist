/* Reproducible evolutionary policy search using only the shipping game simulator. */
import fs from "node:fs";
import "../dist/simulation.js";
import "../dist/operations.js";
import "../dist/expert.js";
import "../dist/guard-policy.js";
import "../dist/yard.js";
import "../dist/transfer.js";
import "../dist/campus.js";
import "../dist/records.js";
import "../dist/quiz.js";
import "../dist/pilot.js";

const seed=52841;
function random(seed){
  let state=seed>>>0;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
const rand=random(seed);
const integer=(low,high)=>low+Math.floor(rand()*(high-low+1));
const spaces=[
  {vent:[0,1],ventHeight:[35,290],hold:[0,38]},
  {reverse:[0,1],hold:[0,55]},
  {reverse:[0,1],shelter:[0,1],lead:[0,37],clearance:[0,65],hold:[0,25]},
  {carrierFirst:[0,1],switchAt:[169,250],hold:[0,38]},
  {innerFirst:[0,1],release:[40,245],supply:[45,265],},
  {northFirst:[0,1],swap:[0,1],north:[179,248],south:[179,248]},
  {hold:[5,24],handoff:[6,30]},
  ...Array.from({length:5},()=>({hold:[3,19]}))
].map(s=>({...s,priority:[0,3],rest:[0,1],cadence:[15,19],shield:[10,47]}));
// Unseen start delays and observation cadences exercise timing margins on the unmodified clock.
const trainingConditions=[{stride:3,delay:0},{stride:4,delay:6}];
const tuningConditions=[...trainingConditions,{stride:2,delay:4},{stride:5,delay:9}];
const holdouts=[{stride:2,delay:7},{stride:3,delay:11},{stride:4,delay:3},{stride:5,delay:1},
  {stride:2,delay:1},{stride:3,delay:5},{stride:4,delay:10},{stride:5,delay:7}];
function episode(level,params,condition){
  const game=EchoCampaign.createMission(level);game.start();
  const attempt=new EchoRecords.Attempt(game),pilot=new EchoPilot.Pilot(game,params,condition);
  for(let i=0;i<2600&&!pilot.stalled&&game.status!=="won"&&game.status!=="caught";i++){
    pilot.decide(attempt);attempt.step(0,0);
  }
  const won=game.status==="won";
  return {won,ticks:attempt.ticks,returns:game.stats.returns,progress:pilot.index/pilot.steps.length,proof:won?attempt.proof():null};
}
function evaluate(level,params,conditions){
  const trials=conditions.map(c=>episode(level,params,c));
  const wins=trials.filter(t=>t.won).length;
  const score=trials.reduce((s,t)=>s+(t.won?1000-t.ticks/30-80*t.returns:20*t.progress),0)/trials.length;
  // Prefer a gold run at the actual demo speed among robust candidates.
  const reference=trials[0];
  return {params,score:score+(reference.won&&EchoRecords.medalFor(level,reference.ticks,reference.returns)==="gold"?10:0),wins};
}
function breed(space,elite,generation){
  const choose=()=>elite[integer(0,elite.length-1)].params;
  const a=elite.length?choose():{},b=elite.length?choose():{};
  const fresh=!elite.length||rand()<.16,params={};
  for(const [name,[low,high]] of Object.entries(space)){
    let value=rand()<.5?a[name]:b[name];
    if(fresh||value===undefined)value=integer(low,high);
    else if(rand()<.45){
      const spread=Math.max(1,Math.round((high-low)*.42/(1+generation*.45)));
      value=Math.max(low,Math.min(high,value+integer(-spread,spread)));
    }
    params[name]=value;
  }
  return params;
}
const policies={},report=[];
const population=24,generations=5;
for(const [i,space] of spaces.entries()){
  const level=i+1,archive=new Map();let elite=[],evaluations=0,firstWins=0;
  for(let gen=0;gen<generations;gen++){
    const candidates=Array.from({length:population},()=>breed(space,elite,gen));
    for(const params of candidates){
      const key=JSON.stringify(params);
      if(archive.has(key))continue;
      const candidate=evaluate(level,params,trainingConditions);
      evaluations+=trainingConditions.length;archive.set(key,candidate);
      if(gen===0)firstWins+=candidate.wins;
    }
    elite=[...archive.values()].sort((a,b)=>b.score-a.score).slice(0,6);
  }
  const finalists=elite.map(({params})=>evaluate(level,params,tuningConditions)).sort((a,b)=>b.score-a.score);
  evaluations+=elite.length*tuningConditions.length;
  const chosen=finalists[0].params,validation=holdouts.map(c=>episode(level,chosen,c));
  const reference=episode(level,chosen,{stride:3,delay:0});
  if(!reference.won||validation.some(t=>!t.won))throw new Error("Policy failed validation for operation "+level+" "+JSON.stringify(chosen));
  for(const run of [reference,...validation])if(EchoRecords.verify(run.proof).ticks!==run.ticks)throw new Error("Replay mismatch");
  policies[level]=chosen;
  report.push({level,episodes:evaluations,initialWins:firstWins,validationWins:validation.length,ticks:reference.ticks});
  console.log("Operation",level,JSON.stringify(report.at(-1)),JSON.stringify(chosen));
}
// Learn the built-in multiple-choice bank by trying each option and observing the ordinary grader.
const lib=new EchoQuiz.Library(null,random(seed+1));
lib.configure({enabled:true,source:"practice",subject:"mixed"});
const answers={},tried=new Map();
let quizTrials=0;
for(let round=0;round<4;round++){
  for(let j=0;j<EchoQuiz.practice.length;j++){
    const {q,options}=lib.next(),seen=tried.get(q.id)||new Set();
    const selected=options.find(value=>!seen.has(value));seen.add(selected);tried.set(q.id,seen);
    if(lib.correct(q,selected))answers[q.id]=selected;
    quizTrials++;
  }
}
if(EchoQuiz.practice.some(q=>!lib.correct(q,answers[q.id])))throw new Error("Practice-bank evaluation failed");
const model={seed,policies,answers,training:{report,holdouts:holdouts.length,quizTrials}};
fs.mkdirSync(new URL("../models/",import.meta.url),{recursive:true});
fs.writeFileSync(new URL("../models/pilot.json",import.meta.url),JSON.stringify(model,null,2)+"\n");
console.log("Validated",report.length*holdouts.length,"held-out runs and",Object.keys(answers).length,"practice questions.");
