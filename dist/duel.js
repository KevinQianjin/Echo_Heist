/* Optional arcade round. Coordinates are projected onto the court at z = 1. */
(()=>{
  "use strict";
  const W=800,H=460,C=W/2,M=H/2,TAU=Math.PI*2;
  const mint="#79f9e3",coral="#ffa67b",clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const palette=[
    ["#121d36","#285678","#ffd8a3"],["#181939","#574987","#b6bfff"],["#0d2031","#27565f","#94e5fb"]
  ];
  class Match{
    constructor(level,sound=()=>{}){
      this.tier=Math.min(2,level-5);this.sound=sound;this.time=0;this.player=0;this.bot=0;
      this.status="ready";this.lastBall=-10;this.burst=0;this.cooldown=0;this.shield=0;this.next=1.1;
      this.turn=0;this.aim={x:C,y:M};this.balls=[];this.rings=[];this.moveBot();
    }
    moveBot(){
      const t=this.time*(1+this.tier*.24);
      this.robot={x:C+247*Math.sin(t*.91)+42*Math.sin(t*1.94),
        y:181+86*Math.sin(t*1.56+.27)+26*Math.cos(t*2.45),z:1+.1*Math.cos(t*.8)};
    }
    play(){if(this.status!=="over")this.status="play";}
    pause(){if(this.status==="play")this.status="paused";}
    shoot(){
      if(this.status!=="play"||this.cooldown>0)return;
      this.balls.push({x:C,y:H,z:0,target:{...this.aim},own:true});
      this.burst=this.time-this.lastBall>=1-1e-7?1:this.burst+1;
      this.lastBall=this.time;this.cooldown=this.burst===3?1.5:.5;this.sound("bubble");
    }
    score(ball,own){
      if(own)this.player++;else this.bot++;
      this.sound(own?"sparkle":"bounce");
      this.rings.push({x:ball.x,y:ball.y,age:0,own});
    }
    tick(dt){
      this.time+=dt;this.moveBot();
      this.cooldown=this.cooldown<=dt+1e-7?0:this.cooldown-dt;this.shield=Math.max(0,this.shield-dt);
      if(this.time>=this.next){
        const i=++this.turn;
        this.balls.push({...this.robot,z:1,start:this.robot,
          target:{x:C+277*Math.cos(2.4*i),y:283+99*Math.sin(i*1.42)},own:false});
        this.next+=1.62-this.tier*.31;
      }
      for(const ring of this.rings)ring.age+=dt;
      this.rings=this.rings.filter(r=>r.age<.52);
      for(const b of this.balls){
        b.z+=dt*(b.own?7.4:-.44-this.tier*.13);
        const f=b.own?Math.min(1,b.z):1-b.z;
        const start=b.own?{x:C,y:H}:b.start;
        b.x=start.x+(b.target.x-start.x)*f;
        b.y=start.y+(b.target.y-start.y)*f+Math.sin(f*Math.PI)*(b.own?-12:-57);
      }
      for(const shot of this.balls){
        if(!shot.own)continue;
        // Pulse reaches the selected point, tagging either a bubble or the floating robot.
        const hit=this.balls.find(b=>!b.own&&!b.gone&&distance(b,shot.target)<48-12*b.z&&shot.z>=b.z);
        if(hit){
          this.score(hit,true);hit.gone=shot.gone=true;
        }else if(shot.z>=1){
          if(!this.shield&&distance(shot,this.robot)<=61){
            this.score(this.robot,true);this.shield=1.35;
          }
          shot.gone=true;
        }
      }
      for(const b of this.balls)if(!b.own&&!b.gone&&b.z<=0){this.score(b,false);b.gone=true;}
      this.balls=this.balls.filter(b=>!b.gone);
      if(this.time>=30-1e-8){
        this.time=30;this.status="over";this.sound(this.player>this.bot?"win":"lock");
      }
    }
    update(seconds){
      // Keep short, fast taps consistent even when display frames are far apart.
      while(seconds>0&&this.status==="play"){
        const dt=Math.min(seconds,1/120);this.tick(dt);seconds-=dt;
      }
    }
  }

  function draw(c,m){
    const [night,sky,light]=palette[m.tier],t=m.time;
    function ellipse(x,y,rx,ry,color,stroke=0){
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);
      if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke();}
      else{c.fillStyle=color;c.fill();}
    }
    function line(x,y,x2,y2,color,width=1){
      c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    function glow(x,y,r,color){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color+"70");g.addColorStop(1,color+"00");ellipse(x,y,r,r,g);
    }
    const bg=c.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,night);bg.addColorStop(.68,sky);bg.addColorStop(.69,night);bg.addColorStop(1,"#071629");
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    glow(655,98,110,light);ellipse(655,98,36,36,light);
    ellipse(C,188,155,155,light+"35",3);ellipse(C,188,145,145,light+"22",1);
    for(let i=0;i<65;i++){
      const x=(i*113.44)%W,y=(i*283.2)%243;
      ellipse(x,y,1.6,1.6,light+"92");
    }
    for(let i=0;i<39;i++){
      const x=i*21,h=30+76*Math.pow(Math.cos(i*41.24),2);
      c.fillStyle=i%3?night:"#101c30";c.fillRect(x,318-h,22,h);
      c.fillStyle=light+"80";for(let k=0;k<4;k++)if((i+k)%3)c.fillRect(x+3+k*4,324-h,2,4);
    }
    for(let i=-8;i<=8;i++)line(C+i*49,316,C+i*139,H,mint+"35");
    for(let i=0;i<7;i++){
      const y=316+144*((i+(t*.7)%1)/7)**2;line(0,y,W,y,mint+"3b");
    }
    line(0,316,W,316,light+"80",2);
    const {x,y,z}=m.robot;
    ellipse(x,342,54,8,"#020a1785");
    c.save();c.translate(x,y);c.scale(1/z,1/z);c.rotate(.1*Math.cos(t*1.4));
    const rim=m.shield?mint:coral;
    glow(0,0,88,rim);ellipse(0,0,57,57,rim+"80",2);
    if(m.shield){c.beginPath();c.arc(0,0,57,-Math.PI/2,m.shield/1.35*TAU-Math.PI/2);c.strokeStyle=mint;c.lineWidth=5;c.stroke();}
    line(0,-31,0,-47,"#cbdeeb",4);ellipse(0,-48,6,6,rim);
    for(const side of [-1,1]){
      ellipse(side*45,1,13,18,"#254056");ellipse(side*48,0,8,13,rim);
      ellipse(side*29,32,12,8,"#13263b");ellipse(side*29,35,9,4,mint);
    }
    const shell=c.createLinearGradient(0,-40,0,39);
    shell.addColorStop(0,"#ffffff");shell.addColorStop(.57,"#ccdfeb");shell.addColorStop(1,"#74a3bf");
    ellipse(0,0,47,40,shell);ellipse(0,0,39,28,"#0b1e37");
    for(const side of [-1,1])ellipse(side*16,-3,4.5,m.shield>1.04?2:8,mint);
    c.beginPath();c.arc(0,7,8,.2,Math.PI-.2);c.strokeStyle=mint;c.lineWidth=3;c.stroke();c.restore();
    for(const b of m.balls){
      const r=b.own?10:13+18*(1-b.z),color=b.own?mint:coral;
      glow(b.x,b.y,r*2.3,color);
      if(b.own)line(C,H,b.x,b.y,mint+"80",3);
      ellipse(b.x,b.y,r,r,color+"88");ellipse(b.x,b.y,r,r,color,3);
      ellipse(b.x-r*.28,b.y-r*.32,r*.21,r*.21,"#fff");
    }
    for(const r of m.rings){
      const a=r.age/.52,size=18+50*a,color=r.own?mint:coral;
      c.globalAlpha=1-a;ellipse(r.x,r.y,size,size,color,3);
      for(let i=0;i<10;i++){
        const dx=Math.cos(i*TAU/10),dy=Math.sin(i*TAU/10);
        line(r.x+dx*size,r.y+dy*size,r.x+dx*(size+12),r.y+dy*(size+12),color,4);
      }
      c.globalAlpha=1;
    }
    c.save();c.translate(m.aim.x,m.aim.y);
    ellipse(0,0,21,21,"#0a172f88",5);ellipse(0,0,21,21,m.cooldown?"#9abcc2":"#efffff",2.5);
    for(let n=0;n<4;n++){line(0,14,0,29,mint,3);c.rotate(Math.PI/2);}
    c.restore();
  }
  function open(body,actions,{level,name,sound,exit}){
    function node(tag,cls,text){
      const el=document.createElement(tag);el.className=cls;
      if(text)el.textContent=text;return el;
    }
    const board=node("div","orb-score"),player=node("strong",""),timer=node("b",""),bot=node("strong","");
    const court=node("div","orb-court"),canvas=node("canvas",""),banner=node("div","orb-banner");
    const hint=node("p","orb-hint","點按或用方向鍵瞄準、空格發球。碰到機器人或截住橙球各得 1 分，漏球則對方得 1 分。解謎計時已暫停。");
    const toggle=node("button",""),leave=node("button","","返回關卡");
    toggle.type=leave.type="button";leave.onclick=exit;actions.append(toggle,leave);
    canvas.width=W;canvas.height=H;canvas.tabIndex=0;
    canvas.setAttribute("aria-label","光球場，方向鍵移動準星，空格發球");
    banner.setAttribute("role","status");
    court.append(canvas,banner);board.append(player,timer,bot);body.append(board,court,hint);
    const c=canvas.getContext("2d"),keys=new Set();
    let m=new Match(level,sound),last=null,stamp="";
    function render(){
      draw(c,m);
      const now=[m.status,m.player,m.bot,Math.ceil(30-m.time)].join("/");
      if(stamp===now)return;stamp=now;
      player.textContent=name+"  "+m.player;bot.textContent=m.bot+"  浮游機";
      timer.textContent="00:"+String(Math.ceil(30-m.time)).padStart(2,"0");
      banner.hidden=m.status==="play";
      const result=m.player===m.bot?"平手！":m.player>m.bot?"你贏了！":"浮游機獲勝";
      const title={ready:"30 秒挑戰",play:"",paused:"已暫停",over:result};
      if(banner.textContent!==title[m.status])banner.textContent=title[m.status];
      toggle.textContent={ready:"開始對戰",play:"暫停",paused:"繼續",over:"再來一局"}[m.status];
    }
    function pause(){keys.clear();m.pause();render();}
    function start(){
      if(m.status==="over")m=new Match(level,sound);
      last=null;keys.clear();m.play();canvas.focus?.({preventScroll:true});render();
    }
    toggle.onclick=()=>m.status==="play"?pause():start();
    function aim(e){
      const r=canvas.getBoundingClientRect();
      if(r.width&&r.height)m.aim={x:clamp((e.clientX-r.left)*W/r.width,0,W),y:clamp((e.clientY-r.top)*H/r.height,0,H)};
    }
    canvas.onpointermove=aim;
    canvas.onpointerdown=e=>{
      if(e.button!==0||m.status==="over")return;
      if(m.status!=="play")start();
      aim(e);m.shoot();
    };
    canvas.onkeydown=e=>{
      if(e.code==="Space"||e.code.startsWith("Arrow")){
        e.preventDefault();if(m.status!=="play"){if(e.code==="Space"&&!e.repeat)start();return;}
        keys.add(e.code);if(e.code==="Space"&&!e.repeat)m.shoot();
      }
    };
    canvas.onkeyup=e=>keys.delete(e.code);canvas.onblur=()=>keys.clear();
    function frame(now){
      if(m.status!=="play")return;
      const dt=last===null?0:clamp((now-last)/1000,0,.25);last=now;
      const axis=(a,b)=>(Number(keys.has("Arrow"+a))-Number(keys.has("Arrow"+b)))*420*dt;
      m.aim.x=clamp(m.aim.x+axis("Right","Left"),0,W);m.aim.y=clamp(m.aim.y+axis("Down","Up"),0,H);

      m.update(dt);render();
    }
    render();
    return {frame,pause,stop(){keys.clear();canvas.onpointermove=canvas.onpointerdown=canvas.onkeydown=canvas.onkeyup=canvas.onblur=null;}};
  }
  globalThis.EchoDuel={Match,open};
})();
