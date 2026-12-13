(() => {
  "use strict";
  class BotShow {
    constructor({model,level=0,quiz=false,subject="mixed",random=Math.random}){
      this.model=model;
      const missing=EchoCampaign.levels.find(level=>!model.policies[level.id]);
      this.levelCount=missing?missing.id-1:EchoCampaign.levels.length;
      if(!this.levelCount||!Number.isInteger(level)||level<0||level>this.levelCount)throw new RangeError("Unavailable demo level");
      this.singleLevel=level;
      this.quiz=quiz;this.library=new EchoQuiz.Library(null,random);
      this.library.configure({enabled:quiz,source:"practice",subject});
      this.results=[];this.paused=false;this.speed=1;this.revision=0;
      this.load(level||1);
    }
    load(id){
      this.game=EchoCampaign.createMission(id);this.game.quizEnabled=this.quiz;this.game.start();
      this.attempt=new EchoRecords.Attempt(this.game);
      this.pilot=new EchoPilot.Pilot(this.game,this.model.policies[id]);
      this.question=null;this.setPhase("playing");
    }
    setPhase(phase){this.phase=phase;this.phaseTicks=0;this.revision++;}
    get finished(){return this.phase==="complete"||this.phase==="failed";}
    openQuestion(){
      this.question=this.library.next();
      if(!this.question){this.setPhase("failed");return;}
      this.setPhase("question");
    }
    answer(){
      const {q,options}=this.question;
      const learned=this.model.answers[q.id],choice=options.find(answer=>answer===learned);
      if(choice===undefined){this.setPhase("failed");return;}
      this.question.choice=choice;
      this.question.correct=this.library.correct(q,choice);
      this.attempt.act("answer",this.question.correct);
      this.revision++;
    }
    observe(){
      if(this.game.status==="won"){
        const result=this.attempt.result();
        this.results.push({...result,correct:this.game.quizCorrect,answers:this.game.quizAttempts});
        this.setPhase(this.singleLevel||this.game.level.id===this.levelCount?"complete":"between");
      }else if(this.game.status==="question")this.openQuestion();
      else if(this.game.status==="caught"||this.pilot.stalled)this.setPhase("failed");
    }
    step(){
      if(this.paused||this.finished)return;
      this.phaseTicks++;
      if(this.phase==="between"){
        if(this.phaseTicks>=72)this.load(this.game.level.id+1);
        return;
      }
      if(this.phase==="question"){
        if(this.phaseTicks===75)this.answer();
        if(this.phaseTicks>=225){
          if(!this.question.correct){this.openQuestion();return;}
          this.attempt.act("advance");this.question=null;this.setPhase("playing");this.observe();
        }
        return;
      }
      this.pilot.decide(this.attempt);
      this.attempt.step(0,0);this.observe();
    }
  }

  function node(tag,text,cls){
    const element=document.createElement(tag);
    if(text!==undefined)element.textContent=text;
    if(cls)element.className=cls;
    return element;
  }
  function paintCard(card,show,play){
    card.replaceChildren();card.hidden=!["question","complete","failed"].includes(show.phase);
    if(card.hidden)return;
    if(show.phase==="question"){
      const {q,choice,correct}=show.question;
      card.append(node("small","PolyU 示範 · "+EchoQuiz.subjects[q.subject]+" · 內建題庫"),node("h2",q.prompt));
      if(choice!==undefined){
        card.append(node("strong","機器人選擇「"+choice+"」　"+(correct?"答對":"答錯")),node("p",q.why));
      }else card.append(node("p","機器人正在作答…"));
      return;
    }
    if(show.phase==="complete"){
      card.append(node("h2",show.singleLevel?"第 "+show.singleLevel+" 關示範完成":"機器人完成 "+show.levelCount+" 關示範"));
      const rows=node("ol",undefined,"bot-results");
      for(const row of show.results){
        const item=node("li");
        item.append(node("span",row.level+"　"+EchoCampaign.levels[row.level-1].title),node("b",EchoRecords.medals[row.medal].name),node("time",EchoRecords.duration(row.ticks)));
        rows.append(item);
      }
      const ticks=show.results.reduce((sum,r)=>sum+r.ticks,0),correct=show.results.reduce((sum,r)=>sum+r.correct,0),answers=show.results.reduce((sum,r)=>sum+r.answers,0);
      card.append(rows,node("p","總行動時間 "+EchoRecords.duration(ticks)+(show.quiz?" · PolyU 答對 "+correct+" / "+answers+" 題":"")));
    }else card.append(node("h2","示範在本關中止"),node("p",show.game.failureTitle||"機器人未能完成目前的操作。"));
    const button=node("button","重新觀看","record-button");button.type="button";button.onclick=()=>play(show.singleLevel);card.append(button);
    if(show.phase==="complete"&&show.singleLevel&&show.singleLevel<show.levelCount){
      const next=node("button","觀看下一關","record-button");
      next.type="button";next.onclick=()=>play(show.singleLevel+1);card.append(next);
    }
  }
  globalThis.EchoBotShow={BotShow,paintCard};
})();
