/* A bounded local recording of the current loop. Reviewing it never advances the mission. */
(() => {
  "use strict";
  const seconds=5,capacity=Math.round(seconds/EchoSim.STEP)+1;
  const position=p=>({x:p.x,y:p.y,z:p.z});
  function readFrame(g){
    const l=g.level,controls=Object.keys(l.controls);
    const active=controls.filter(id=>l.id===1?g.signal(id):g.active(id));
    return {
      time:g.time, player:position(g.player),
      echoes:g.tapes.map(t=>({id:t.id,...position(EchoSim.readTape(t,g.time))})),
      active, gates:(g.gateOpen||[g.door]).map(v=>v>=.77),
      beams:(l.beams||[]).map(b=>EchoCampaign.pulse(g.time,b.offset).live),
      drone:l.id===1?{...g.drone}:null,exposed:g.exposure>.03,
      lift:g.liftY,cargo:g.cargo,phase:g.phase,missed:g.missed,pressure:g.charge,
      stable:l.id===5&&g.charge>=.58&&g.charge<=.76, caught:g.status==="caught"
    };
  }
  function incident(g,now,prior){
    if(now.caught){
      if(g.failureTitle)return {title:g.failureTitle,hint:g.failureBody};
      if(g.laserHit)return {title:"碰到第 "+g.laserHit+" 道光束",hint:"等這道光束熄滅才出發。兩道光束之間的避險區可以停留。"};
      return {title:"被巡邏機發現",hint:"看巡邏機轉向的時間。下一輪可以稍後穿越，或讓分身先吸引它。"};
    }
    if(g.level.id===4&&prior?.phase>0&&now.phase===0)
      return {title:g.note,hint:"讓 C 持續供電，並在 A 離位後 4.6 秒內讓 B 接手。"};
    if(g.level.id===6&&prior&&!prior.missed&&now.missed)
      return {title:"本圈錯過同步",hint:"把分身踩上 A、B 或 C、D 的時刻對齊，並在 E 留守到發送。"};
    return null;
  }
  class History {
    constructor(){
      this.buffer=new Array(capacity);this.size=0;this.next=0;this.lastFailure=null;
    }
    capture(g){
      if(g.status!=="playing"&&g.status!=="caught")return;
      if(this.mission!==g||this.run!==g.frames){
        this.mission=g;this.run=g.frames;this.size=0;this.next=0;this.lastFailure=null;
      }
      const prevIndex=(this.next+capacity-1)%capacity,prior=this.size?this.buffer[prevIndex]:null;
      if(prior?.caught)return;
      const now=readFrame(g);
      if(prior&&now.time===prior.time)this.buffer[prevIndex]=now;
      else{
        this.buffer[this.next]=now;this.next=(this.next+1)%capacity;
        this.size=Math.min(capacity,this.size+1);
      }
      const event=incident(g,now,prior);
      if(!event)return;
      const start=(this.next-this.size+capacity)%capacity;
      const frames=Array.from({length:this.size},(_,i)=>this.buffer[(start+i)%capacity]);
      this.lastFailure={level:g.level,round:g.round,frames,...event};
    }
  }
  function events(clip){
    const {level:l,frames}=clip,items=[];
    const add=(f,text)=>items.push({time:f.time,text});
    const nearTop=l.upper||EchoSim.H;
    for(let i=1;i<frames.length;i++){
      const f=frames[i],p=frames[i-1];
      for(const [id,name] of Object.entries(l.controls)){
        const a=f.active.includes(id);
        if(a!==p.active.includes(id))add(f,name+(a?"接通":"斷開"));
      }
      f.beams.forEach((live,k)=>{if(live!==p.beams[k])add(f,"光束 "+(k+1)+(live?"亮起":"熄滅"));});
      f.gates.forEach((open,k)=>{
        if(open!==p.gates[k])add(f,(l.car?"出庫門":l.id===5?(k?"外門":"內門"):l.id===1?"金庫門":"閘門 "+(k+1))+(open?"開啟":"關閉"));
      });
      if((l.car||l.id===1)&&f.lift>0&&p.lift===0)add(f,"升降台開始上行");
      if((l.car||l.id===1)&&f.lift===nearTop&&p.lift<nearTop)add(f,"升降台抵達上層");
      if(l.car&&f.cargo!==p.cargo)add(f,f.cargo==="shelf"?"核心固定在 B":p.cargo==="shelf"?"從 B 領回核心":"從貨架拿起核心");
      if(l.id===1&&f.exposed!==p.exposed)add(f,f.exposed?"巡邏機開始警戒":"巡邏警戒解除");
      if(l.id===5&&f.stable!==p.stable)add(f,f.stable?"艙壓進入安全帶":"艙壓離開安全帶");
      if(l.id===4&&f.phase>p.phase)add(f,f.phase===1?"載波鎖定":"B 完成交接");
      if(l.id===6&&f.phase>p.phase)add(f,f.phase===1?"第一拍鎖定":"第二拍鎖定");
    }
    add(frames.at(-1),clip.title);
    return items;
  }
  const groundColor="#4a5c61",edgeColor="#81918c",aqua="#9cf6e2",violet="#cfacff",amber="#ffd38a",alarm="#ff9888";
  function draw(canvas,l,f){
    const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
    c.clearRect(0,0,w,h);c.fillStyle="#152128";c.fillRect(0,0,w,h);
    const scale=Math.min((w-34)/22,(h-12)/12.8);
    const X=x=>w/2+x*scale,Z=z=>h/2+z*scale;
    function rect(r,fill,edge){
      const x=X(r[0]),y=Z(r[2]),w=(r[1]-r[0])*scale,h=(r[3]-r[2])*scale;
      c.fillStyle=fill;c.fillRect(x,y,w,h);
      if(edge){c.strokeStyle=edge;c.lineWidth=1.5;c.strokeRect(x,y,w,h);}
    }
    const lift=EchoSim.lift,upper=EchoSim.deck;
    if(l.id===1){
      rect([-10.25,10.26,-5.64,5.94],groundColor,edgeColor);
      rect([upper.x0,upper.x1,upper.z0,upper.z1],"#5b7076",edgeColor);
      rect([lift.x0,lift.x1,lift.z0,lift.z1],"#7c714f",amber);
      rect([6.33,8.33,-2.37,-1.94],f.gates[0]?aqua:alarm);
    }else{
      for(const r of l.platforms)rect(r,groundColor,edgeColor);
      for(const r of l.bridges)rect(r,r===l.car?"#7c714f":"#3e5056",r===l.car?amber:edgeColor);
      for(const r of l.blocks)rect(r,"#28383d");
      l.gates.forEach((g,i)=>rect([g.x-.08,g.x+.08,g.z-g.half,g.z+g.half],f.gates[i]?aqua:alarm));
      (l.beams||[]).forEach((b,i)=>rect([b.x-.07,b.x+.07,-.94,.94],f.beams[i]?alarm:"#72b89e"));
    }
    function dot(p,color,r,round=true){
      c.beginPath();
      if(round)c.arc(X(p.x),Z(p.z),r,0,Math.PI*2);
      else{const x=X(p.x),z=Z(p.z);c.moveTo(x,z-r);c.lineTo(x+r,z);c.lineTo(x,z+r);c.lineTo(x-r,z);c.closePath();}
      c.fillStyle=color;c.fill();c.strokeStyle="#18262c";c.lineWidth=2;c.stroke();
    }
    c.font="bold 14px sans-serif";c.textAlign="center";c.textBaseline="middle";
    for(const mark of l.marks){
      const p=l.points[mark.id],s=mark.symbol;
      if(s.length!==1)continue;
      c.fillStyle=f.active.includes(mark.id)?"#b3ecd8":"#a9b9b7";
      c.fillRect(X(p.x)-9,Z(p.z)-9,18,18);c.fillStyle="#243235";c.fillText(s,X(p.x),Z(p.z)+1);
    }
    if(f.drone){
      const d=f.drone,x=X(d.x),y=Z(d.z),dir=Math.PI/2-d.angle;
      c.beginPath();c.moveTo(x,y);c.arc(x,y,2.95*scale,dir-.48,dir+.48);c.closePath();c.fillStyle="#f692604d";c.fill();dot(d,alarm,5);
    }
    for(const echo of f.echoes)dot(echo,violet,8);
    dot(f.player,aqua,6);
    if(l.car){
      const p=f.cargo==="carried"?{x:f.player.x+.37,z:f.player.z-.28}:l.points[f.cargo==="shelf"?"shelf":"source"];
      dot(p,amber,7,false);
    }
    if(f.caught){c.beginPath();c.arc(X(f.player.x),Z(f.player.z),12,0,2*Math.PI);c.lineWidth=2;c.strokeStyle=alarm;c.stroke();}
    c.textBaseline="alphabetic";
  }
  function stateText(level,f){
    const active=f.active.map(id=>level.controls[id]).join("、");
    const values=[active?active+"供電中":"踏板與開關均已斷開"];
    if(level.car){
      values.push("升降台 "+Math.round(f.lift/level.upper*100)+"%","核心在"+({source:"貨架",carried:"你手上",shelf:"B 交接台"})[f.cargo]);
    }else if(level.id===5)values.push("艙壓 "+Math.round(f.pressure*100)+"%");
    else if(level.id===6)values.push(EchoCampaign.orbitBeat(f.time).name);
    return values.join(" · ");
  }
  function mount(body,actions,clip,back){
    function add(tag,text,cls){
      const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;
    }
    const frames=clip.frames,first=frames[0].time,last=frames.at(-1).time,length=last-first;
    const facts=events(clip),canvas=add("canvas",undefined,"replay-map");
    canvas.width=576;canvas.height=304;canvas.setAttribute("aria-label","本輪實際行動的俯視回放");
    const legend=add("div",undefined,"replay-legend");
    for(const [name,color] of [["你",aqua],["分身",violet],...(clip.level.car?[["核心",amber]]:[])]){
      const item=add("span",name);item.style.setProperty("--key",color);legend.append(item);
    }
    const time=add("output"),state=add("p",undefined,"replay-state"),range=add("input"),bar=add("div",undefined,"replay-bar");
    range.type="range";range.min="0";range.max=String(frames.length-1);range.value="0";range.step="1";range.setAttribute("aria-label","選擇回放時刻");
    const play=add("button"),exit=add("button","返回失敗畫面");play.type=exit.type="button";
    const entries=add("ol",undefined,"replay-events");
    for(const fact of facts){
      const row=add("li"),jump=add("button");jump.type="button";
      jump.append(add("time",fact.time.toFixed(1)+" s"),add("span",fact.text));
      jump.onclick=()=>seek(Math.round((fact.time-first)/EchoSim.STEP));row.append(jump);entries.append(row);
    }
    const hint=add("p",clip.hint,"replay-hint");
    bar.append(play,range,time);body.append(canvas,legend,bar,state,entries,hint);actions.append(exit);exit.onclick=back;
    let index=0,elapsed=0,playing=length>0,previous=null,id;
    function paint(){
      const f=frames[index];draw(canvas,clip.level,f);range.value=String(index);
      time.textContent="本輪 "+f.time.toFixed(1)+" s";range.setAttribute("aria-valuetext","本輪第 "+f.time.toFixed(1)+" 秒");
      state.textContent=stateText(clip.level,f);
      play.textContent=playing?"暫停":index===frames.length-1?"重播":"播放";
      play.setAttribute("aria-label",play.textContent+"回放");
      for(let i=0;i<facts.length;i++)entries.children[i].classList.toggle("passed",facts[i].time<=f.time+.00001);
    }
    function seek(i){playing=false;index=Math.max(0,Math.min(frames.length-1,i));elapsed=frames[index].time-first;paint();}
    range.oninput=()=>seek(Number(range.value));
    play.onclick=()=>{
      if(!playing&&index===frames.length-1){index=0;elapsed=0;}
      playing=!playing;previous=null;paint();
    };
    function loop(now){
      if(!document.hidden&&playing&&previous!==null){
        elapsed=Math.min(length,elapsed+(now-previous)/1000);
        const next=Math.min(frames.length-1,Math.round(elapsed/EchoSim.STEP));
        if(elapsed>=length)playing=false;
        if(next!==index||!playing){index=next;paint();}
      }
      previous=document.hidden?null:now;
      id=requestAnimationFrame(loop);
    }
    const visibility=()=>{previous=null;};
    document.addEventListener("visibilitychange",visibility);
    paint();id=requestAnimationFrame(loop);
    return ()=>{cancelAnimationFrame(id);document.removeEventListener("visibilitychange",visibility);};
  }
  globalThis.EchoReplay={History,mount,events,draw};
})();
