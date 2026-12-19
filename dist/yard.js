/* A clocked game of bubble tag. All motion, including the other two loops, is replayable. */
(()=>{
  "use strict";
  const {clamp,readTape,STEP}=EchoSim;
  // Ordered waves. A round has at most three simultaneous guards.
  const roles=["巡邏","飛翼","搗蛋","護盾","精英","泡泡王"];
  const formations=[
    null,
    [[[0,1]]],
    [[[0,1],[1,2]]],
    [[[1,2],[3,2]]],
    [[[0,1],[1,2],[2,2]]],
    [[[0,1],[2,2]],[[1,2],[3,2]]],
    [[[0,1],[1,2],[2,2]],[[3,2],[4,3]]],
    [[[0,3],[1,3],[2,4]]],
    [[[3,2],[4,3],[2,2]],[[5,9]]],
    [[[0,2],[1,2]],[[2,2],[3,2],[1,3]]],
    [[[2,2],[1,3]],[[3,2],[0,2],[4,3]]],
    [[[1,2],[3,2],[2,2]],[[4,3],[1,2],[3,2]]],
    [[[3,2],[1,3],[2,2]],[[4,3],[3,2],[1,3]]],
    [[[1,3],[2,3],[3,2]],[[5,9]]]
  ];
  // Earliest launch, in seconds after the first wave enters. Shared with ranked playback.
  const openingDelay=[0,5,3.5,3,2.5,2,1.8,1.5,1.5,2,1.9,1.8,1.65,1.5];
  const stages=["","吊車守衛","泵站巡防","入口防線","載波守衛","天橋突圍","碼頭防線","核心護送","分身接應","鐘樓共鳴","鏡池巡防","日晷陣線","創新工坊","影棚決戰"];
  // Include the reinforcements in both the briefing and the in-game totals.
  const support=[[0,1],[1,1]];
  const rosters=formations.map((waves,stage)=>{
    if(!waves)return null;
    const all=waves.flat().concat(stage===8||stage===13?support:[]);
    return {waves:waves.length,count:all.length,hp:all.reduce((sum,[,hp])=>sum+hp,0)};
  });
  // Physical fences in world coordinates, shared by the simulation and both renderers.
  // Each site has enough space to dodge while keeping the objective inside the fence.
  const bounds=[
    null,
    [-8.95,-3.08,-2.42,4.55],
    [-1.83,4.05,-.94,4.67],
    [-5.63,-1.43,-4.66,2.52],
    [.57,6.85,-4.38,3.18],
    [-1.51,2.99,-1.67,1.67],
    [3.95,10.42,-3,3.13],
    [-.4,10,-5.35,5.35],
    ...Array.from({length:5},()=>[-2.21,5.29,-4.6,4.6])
  ];
  const cover=[[1.40,3.04,-3.8,-2.42,1.61],[2.27,3.92,2.6,4.15,1.82],
    [5.10,6.64,-4.38,-3.03,1.85],[6.22,7.79,2.29,3.73,1.52]];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  const touch=(x,z,r,pad=0)=>x>r[0]-pad&&x<r[1]+pad&&z>r[2]-pad&&z<r[3]+pad;
  const body=p=>({x:p.x,y:p.y+(p.air||0)+1.03,z:p.z});
  function hidden(a,b){
    // Intersect the entire segment with each cargo box, even on a slow display.
    for(const [l,r,n,s,h] of cover){
      let lo=0,hi=1;
      for(const [k,min,max] of [["x",l,r],["z",n,s],["y",2,2+h]]){
        const d=b[k]-a[k];
        if(Math.abs(d)<1e-7){if(a[k]<min||a[k]>max){hi=-1;break;}continue;}
        const u=(min-a[k])/d,v=(max-a[k])/d;
        lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
      }
      if(lo<=hi)return true;
    }
    return false;
  }
  const actions=["jump","roll","reflect","roar","super"];
  class Yard {
    constructor(){
      this.active=false;this.done=false;this.elapsed=0;this.charge=0;
      this.contacts=0;this.health=5;this.shield=2;this.energy=0;
      this.bots=[];this.orbs=[];this.fx=[];this.items=[];this.damage=[];
      this.until={};this.ready={};this.jumpAt=-10;this.hurt=-10;
      this.stolen=0;this.grace=0;this.sound=null;this.notice="";this.untilNotice=0;
      this.moves={};this.phase=0;this.comboPower=false;this.flashAt=-10;
      this.weakUntil=0;this.dangerZone=null;this.defense=null;
      this.targets=[];this.nextItem=3;this.serial=0;
    }
    get remaining(){return Math.max(0,(this.total||0)-this.charge);}
    get defeated(){return this.roster.count-((this.stage===8||this.stage===13)&&this.phase<2?support.length:0)-this.enemies.length-this.waves.slice(this.wave+1).reduce((n,w)=>n+w.length,0);}
    get preparation(){return this.running&&!this.wave?Math.max(0,openingDelay[this.stage]-this.elapsed):0;}
    get ratio(){return this.total?Math.min(1,this.charge/this.total):0;}
    get enemies(){return this.running?this.bots.filter(b=>b.hp>0):[];}
    get running(){return this.active&&!this.done;}
    permits(x,z){
      if(!this.running)return true;
      const [left,right,north,south]=this.field;
      return x>=left&&x<=right&&z>=north&&z<=south;
    }
    blocked(g){
      if(this.until.blocked>g.time)return;
      this.until.blocked=g.time+.8;
      this.tell(g,"區域封鎖中，擊退所有守衛後開放");
    }
    get boss(){const b=this.bots[0];return b?.role===5&&b.hp?b:null;}
    get title(){return this.boss?"泡泡王 · "+(["","巡航","追擊","狂暴"][this.phase]):stages[this.stage]+(this.waves?.length>1?" "+(this.wave+1)+"/"+this.waves.length:"");}
    signal(name,pan=0){this.sound={name,pan};}
    tell(g,message){this.notice=message;this.untilNotice=g.time+1.65;}
    pop(p,color){this.fx.push({x:p.x,y:p.y,z:p.z,color,age:0});}
    enter(g){
      if(this.active)return;
      this.active=true;this.depot=!!g.level.car;
      this.field=bounds[g.level.id];
      if(this.depot)this.floor=g.level.upper;
      if(g.route?.path.some(q=>!this.permits(q.x,q.z)))g.route=null;
      this.stage=g.level.id+((g.level.campus||g.released)?1:0);this.waves=formations[this.stage];
      this.policy=EchoGuards[this.stage];
      this.roster=rosters[this.stage];
      this.total=this.roster.hp;
      this.seed=(1231+g.round*3091+Math.round(g.time/STEP)*127)>>>0;
      if(!this.depot){
        const [x,y,z]=g.level.receiver.center;
        const p=g.level.points[g.level.receiver.station];
        const dist=Math.hypot(x-p.x,z-p.z)||1;
        this.center={x,y,z,sideX:-(z-p.z)/dist,sideZ:(x-p.x)/dist};
        this.floor=g.height(p.x,p.z);
      }
      this.spawn(g,0);
      this.signal("lock");
    }
    spawn(g,wave){
      this.wave=wave;this.orbs=[];this.waveAt=this.elapsed;
      const row=this.waves[wave];
      this.bots=row.map(([role,hp],i)=>{
        const boss=role===5;
        const b={i,role,name:roles[role],hp,max:hp,flash:0,wait:boss?.62:.48+i*.74,
          tele:0,sleep:0,dodge:0,turn:1,echo:false,guard:0,side:i-(row.length-1)/2};
        if(!wave&&i===0){
          const warning=(this.stage===1?1.05:.82-.034*Math.min(this.stage,8))*this.policy.cue;
          b.wait=Math.max(b.wait,openingDelay[this.stage]-warning);
        }else if(!wave)b.wait+=Math.max(0,openingDelay[this.stage]-1.1*this.policy.cue-.48);
        if(this.depot)Object.assign(b,{x:boss?8.25:[5.2,6.4,8.67][i],y:boss?4:3.4,z:boss?0:[-1.71,1.2,-.08][i]});
        else this.patrol(b,0);
        this.confine(b);
        return b;
      });
      if(this.boss)this.phase=1;
      this.tell(g,this.boss?"泡泡王登場 · 反彈三連泡":wave?"第二波 · 留意金色護盾":this.depot?"護送核心，留意來球":g.level.receiver.prompt);
      if(wave)this.signal("surge");
    }
    confine(b){
      const [left,right,north,south]=this.field;
      const radius=b.role===5?.88:.55;
      b.x=clamp(b.x,left+radius,right-radius);
      b.z=clamp(b.z,north+radius,south-radius);
    }
    patrol(b,t){
      const c=this.center,swift=b.role===1||b.role===4;
      const sway=(swift?.49:this.stage===1?.12:.22)*Math.sin(t*this.policy.drift*(swift?2.1:1.22)+b.i);
      const offset=b.side*(this.stage===5?1.40:1.68)+sway+(b.dodge>0?b.turn*b.dodge*.88:0);
      // Move in the station's local frame. Flyers weave around the flanks,
      // patrols advance, and the elite fires from the opposite side.
      const reach=this.stage<2?0:b.role===0?.55*(1-Math.cos(t*1.6)):swift?.45*Math.sin(t*2.1+b.i):0;
      const flank=swift&&this.stage>=3?.68*Math.sin(t*1.75+b.i):0;
      b.x=c.x+c.sideX*(offset+flank)-c.sideZ*reach;
      b.z=c.z+c.sideZ*(offset+flank)+c.sideX*reach;
      b.y=c.y+.13*Math.sin(2.7*t+b.i)+(b.side===0&&this.bots.length>1?.34:0);
    }
    allows(g,b){
      return this.running&&b?.hp>0&&b.guard<=0;
    }
    ability(g,key,angle){
      const t=g.time,p=g.player;
      if(g.status!=="playing"||this.ready[key]>t||!this.running&&!(g.level.car&&key==="jump"))return;
      if(key==="jump"){
        if(this.until.roll>t)return;
        this.moves.jump=t;this.jumpAt=t;this.ready.jump=t+.85;this.signal("hop");
      }else{
        if(!this.running)return;
        if(key==="roll"){
          if(p.air>0)return;
          this.moves.roll=t;this.rollAngle=angle==null?p.angle:angle/1000;this.until.roll=t+.51;this.ready.roll=t+2.6;this.signal("hop");
        }else if(key==="reflect"){
          this.moves.reflect=t;this.until.reflect=t+1.62;this.ready.reflect=t+5.4;
          this.tell(g,"反彈護罩");this.signal("shield");
        }else if(key==="roar"||key==="super"){
          const cost=key==="roar"?3:6;
          if(key==="super"&&p.giant)return;
          if(this.energy<cost){this.tell(g,"還需命中 "+(cost-this.energy)+" 球");return;}
          this.energy-=cost;
          if(key==="roar"){
            this.until.roar=t+.65;
            for(const b of this.enemies)if(distance(p,b)<7.8){b.sleep=2.8;b.tele=0;b.followup=false;b.wait=.7;}
            this.dangerZone=null;
            this.tell(g,"震暈附近機器人！");this.signal("roar");
          }else{
            this.until.super=t+6;this.shield=4;this.until.shock=t+.55;
            for(const b of this.enemies)if(distance(p,b)<4.2){
              b.sleep=Math.max(b.sleep,.85);b.tele=0;b.wait=.55;b.followup=false;
              b.x+=clamp(b.x-p.x,-.7,.7);b.z+=clamp(b.z-p.z,-.7,.7);this.confine(b);
            }
            this.orbs=this.orbs.filter(o=>o.reflected||distance(o,p)>4.2);
            this.tell(g,"超級形態 · 雙倍威力");this.signal("giant");
          }
        }
      }
    }
    pose(g){
      const t=g.time,age=t-this.jumpAt,p=g.player;
      p.air=Math.max(0,6.7*age-8.6*age*age);
      p.roll=this.until.roll>t?1-(this.until.roll-t)/.51:0;
      p.giant=this.until.super>t;
      if(this.until.super&&t>=this.until.super){this.shield=Math.min(2,this.shield);this.until.super=0;}
    }
    pick(g,point,extra=0){
      const origin=body(g.player);
      let best=null,score=Infinity;
      for(const b of this.enemies){
        const d=point?gap(point,b):distance(origin,b)+(this.allows(g,b)?0:100);
        if(d<score&&(!point||d<=(b.role===5?1.24:.77)+extra)&&(!this.depot||!hidden(origin,b))){score=d;best=b;}
      }
      return best;
    }
    throwBall(g,coords){
      const p=g.player,from=body(p),pt=coords.length?{x:coords[0]/1000,y:coords[1]/1000,z:coords[2]/1000}:null;
      const b=this.pick(g,pt);
      if(!pt&&!b)return;
      const end=b?{x:b.x,y:b.y,z:b.z}:pt,hit=this.allows(g,b);
      g.launch={id:"yard",wave:this.wave,foe:b?.i,at:g.time,land:g.time+4*STEP,hit,end,burst:g.burst+1,
        from:{x:p.x,y:from.y-1.03,z:p.z},power:p.giant||this.comboPower||this.until.fury>g.time?2:1};
      this.comboPower=false;
      if(this.quick){g.launch.cooldown=g.launch.burst===3?1.12:.32;this.quick=false;}
      g.shots.push(g.launch);p.angle=Math.atan2(end.x-p.x,end.z-p.z);
      if(!hit){
        g.misses++;
        if(b)this.tell(g,"金色護盾擋住了這一球");
      }else if(b.role===1||b.role===4){b.dodge=.44;b.turn*=-1;}
    }
    resolve(g,s,echo){
      if(!this.running||!s.hit&&!echo){
        if(!echo)g.onBalloonMiss?.();
        return;
      }
      const b=echo?this.enemies.find(o=>gap(s.end,o)<1.13&&(!this.depot||!hidden(body(s.from),o))):this.bots[s.foe];
      if(!b?.hp||!echo&&s.wave!==this.wave)return;
      this.tag(g,b,echo,s.power,echo?null:s);
    }
    streak(g,shot){
      g.combo=g.chain+1;g.lastHit=g.time;
      g.battle.best=Math.max(g.battle.best,g.combo);
      if(this.depot&&shot)g.onBalloonHit();
      if(g.combo===3)this.energy=Math.min(6,this.energy+1);
      if(g.combo===4){
        const active=g.shots.at(-1);
        if(active&&g.charging)active.cooldown=active.burst===3?1.12:.32;
        else this.quick=true;
      }
      if(g.combo===5)this.comboPower=true;
      if(g.combo===8){this.until.fury=g.time+3;this.signal("surge");}
    }
    perfect(g,move){
      const at=this.moves[move];
      if(at==null||g.time-at>.2+1e-7)return false;
      delete this.moves[move];
      this.flashAt=g.time;this.defense=move;
      if(move==="roll")this.ready.roll=Math.max(g.time,this.ready.roll-1.4);
      if(move==="reflect")g.battle.perfectReflect=true;
      this.signal("perfect");
      return true;
    }
    promote(g,b){
      const next=b.hp<=2?3:b.hp<=5?2:1;
      if(next<=this.phase)return;
      b.fast=true;b.tele=0;b.wait=.46;b.pattern=0;b.sleep=0;
      // A short, visible shield covers the first wind-up. It always expires,
      // even if a counter interrupts the volley or the player leaves cover.
      b.guard=1.08;b.shieldUntil=g.time+b.guard;
      this.dangerZone=null;this.weakUntil=0;
      if(this.phase===1){
        for(const [i,[role,hp]] of support.entries()){
          this.bots.push({i:i+1,role,hp,max:hp,name:"支援"+roles[role],x:6.45,y:3.7,z:i?2:-2,
            flash:0,wait:.9+i*.78,tele:0,sleep:0,dodge:0,turn:i?1:-1,echo:false,guard:0,side:i?1:-1});
        }
      }
      this.phase=next;
      this.tell(g,next===2?"支援抵達 · 躲開追蹤泡泡":"狂暴 · 避開彈幕後反攻");
      this.signal("surge");
    }
    tag(g,b,echo=false,power=1,shot=null){
      if(!b||b.hp<=0||!this.running)return;
      // A live shot was checked at launch. Echoes and returns collide in the current frame.
      if(!shot&&!this.allows(g,b))return;
      const weak=b.role===5&&g.time<this.weakUntil;
      const loss=Math.min(power*(weak?2:1),b.hp);
      if(loss<=0)return;
      if(shot)shot.applied=loss;
      b.hp-=loss;this.charge+=loss;b.flash=.18;
      this.damage.push({x:b.x,y:b.y,z:b.z,at:g.time,loss,defeated:!b.hp,direct:!!shot});
      if(echo)g.stats.echoHits++;
      else this.energy=Math.min(6,this.energy+1);
      if(!echo)this.streak(g,shot);
      if(b.role===5)this.promote(g,b);
      if(b.hp)return;
      b.tele=0;b.aim=null;
      this.pop(b,b.role);g.stats.tags++;
      if(this.depot)g.stylePoints+=250;
      this.stolen=0;
      this.tell(g,(echo?"分身助攻":"泡泡命中")+" · "+b.name+(this.depot?"　+250":""));
      this.signal("bubblePop");
      if(b.role===5){
        this.dangerZone=null;this.weakUntil=0;
        this.orbs=this.orbs.filter(o=>o.i!==b.i);
      }
      if(this.enemies.length)return;
      if(this.wave+1<this.waves.length){this.spawn(g,this.wave+1);return;}
      this.done=true;this.clearedAt=g.time;this.items=[];this.orbs=[];this.until={};this.stolen=0;
      if(!this.contacts)g.battle.untouched=true;
      if(this.stage===8){
        g.battle.king=true;this.victory=g.time;
        for(let i=0;i<6;i++)this.pop({x:b.x+Math.cos(i*1.05)*1.3,y:b.y+.4*Math.sin(i*3),z:b.z+Math.sin(i*1.05)*1.3},i%5);
      }
      this.signal(this.stage===8||this.stage===13?"kingWin":"finishYard");
      if(this.depot){
        if(g.released){g.flags.blue=true;g.lit.blue=g.time;}
        g.say(g.released?"泡泡王散成星光！帶著核心沿加速帶出庫。":"守衛已離開，前往 B 交接。");
        if(g.near()==="shelf")g.interact("shelf");
      }else g.secureStation(shot);
    }
    advanceBot(g,b,dt,echo){
      if(!b.hp)return;
      const t=this.elapsed-this.waveAt,p=g.player,r=b.role,boss=r===5;
      b.flash=Math.max(0,b.flash-dt);b.dodge=Math.max(0,b.dodge-dt);
      const cycle=(t-1)%3.8;
      b.guard=r===3&&!b.sleep&&t>1&&cycle<.86?.86-cycle:0;
      if(boss)b.guard=Math.max(0,(b.shieldUntil||0)-g.time);
      b.covered=false;
      if(r!==3&&t>1&&cycle>=1.45&&cycle<2.15){
        const shield=this.enemies.find(a=>a.role===3&&!a.sleep&&distance(a,b)<3.4);
        if(shield){b.covered=true;b.guard=2.15-cycle;}
      }
      if(b.sleep>0){b.sleep=Math.max(0,b.sleep-dt);return;}
      if(!b.tele){
        if(!this.depot)this.patrol(b,t);
        else{
          const evade=b.dodge>0,chase=g.cargo==="carried"&&this.stolen<=0;
          let x,z,speed;
          if(boss){
            x=8.91-.68*Math.cos(t*1.19);z=1.72*Math.sin(t*(b.fast?2.1:1.2));speed=b.fast?3.6:1.9;
          }else if(r===0||r===3){x=4.7+Math.sin(t*1.05)*1.39;z=-1.33+.99*Math.cos(t*1.28);speed=1.63;}
          else if(r===1||r===4){x=6.3+1.56*Math.sin(1.61*t);z=evade?b.turn*2.2:1.92*Math.cos(t*1.82);speed=evade?4.5:2.7;}
          else{x=chase?p.x+2.02:8.7;z=chase?p.z+.81*Math.cos(t*2):1.85*Math.sin(t*1.09);speed=chase?1.76:1.22;}
          if(distance(b,p)<2.45){
            x=b.x+(b.x>p.x||b.x<2.4?1.3:-1.3);z=b.z+(b.z>p.z?.47:-.47);
            speed=Math.max(2.8,speed);
          }
          for(const a of this.enemies)if(a!==b&&distance(a,b)<1.24){z+=b.z>a.z?.56:-.56;x+=b.x>a.x?.52:-.52;}
          if(g.route?.action==="shelf")x=Math.max(x,p.x+2.65);
          const k=Math.min(1,dt*speed*this.policy.drift/Math.max(.01,Math.hypot(x-b.x,z-b.z)));
          b.x=clamp(b.x+(x-b.x)*k,1.02,9.37);b.z=clamp(b.z+(z-b.z)*k,-2.17,2.09);
          b.y=3.18+.20*Math.sin(t*3+b.i)+[.12,.46,.05,.16,.53,.50][r];
        }
        this.confine(b);
        b.wait-=dt;
        if(b.wait<=0){
          b.echo=!!echo&&!boss&&((b.i+this.serial++)%3===1||distance(b,echo)<distance(b,p)-1.85);
          const target=b.echo?echo:p;
          b.aim=body(target);b.aim.y=target.y+1.02;
          if(r===4&&!b.echo&&p.walking){
            const prev=g.frames.at(-3);
            if(prev){b.aim.x+=clamp((p.x-prev.x)*4,-.78,.78);b.aim.z+=clamp((p.z-prev.z)*4,-.78,.78);}
          }
          if(boss){
            b.pattern=(b.pattern||0)+1;
            // The ring locks on the ground. Escaping or rolling through it
            // always works, and cover blocks both the pulse and the orbs.
            if(this.phase>=2&&b.pattern%2===1&&(!this.depot||!hidden(b,b.aim)))
              this.dangerZone={x:b.aim.x,y:this.floor,z:b.aim.z,at:g.time+1.12,radius:1.32};
          }
          b.tele=this.stage===1?1.05:boss?(b.fast?.42:.72):r===4?.47:.82-.034*Math.min(this.stage,8);
          b.tele*=this.policy.cue;
          if(b.echo)g.stats.decoys++;
          this.signal("warningPop");
        }
      }else{
        b.tele=Math.max(0,b.tele-dt);
        if(!b.tele){
          const a=b.aim,l=Math.max(.08,gap(a,b)),speed=(boss?5.9:2.6+.32*Math.min(this.stage,8)+(r===4?.55:0))/l;
          const dx=(a.x-b.x)*speed,dz=(a.z-b.z)*speed;
          const spin=boss&&this.phase===3&&b.pattern%2===1;
          const fan=spin?[-.75,-.5,-.25,0,.25,.5,.75]:this.phase===3?[-.48,-.24,0,.24,.48]:[-.28,0,.28];
          for(const angle of boss?fan:[0]){
            const swirl=spin?(b.pattern%4?1:-1):0;
            this.orbs.push({x:b.x,y:b.y,z:b.z,dx:dx*Math.cos(angle)-dz*Math.sin(angle),dy:(a.y-b.y)*speed,
              dz:dz*Math.cos(angle)+dx*Math.sin(angle),life:1/speed+.22,
              turn:swirl*.64,seeking:boss&&this.phase===2&&angle===0?.57:0,i:b.i,wave:this.wave,slow:r===2,echo:b.echo,reflected:false});
          }
          b.wait=(boss?(this.phase===3?1.13:b.fast?.88:1.24):3.45-.144*Math.min(this.stage,8)-(r===4?.6:0))*this.policy.rest;
          if(r===4){
            b.followup=!b.followup;
            if(b.followup)b.wait=.14;
            else b.wait+=.58;
          }
          if(boss&&this.phase===3){
            b.guard=0;b.shieldUntil=0;
            this.weakUntil=g.time+.83;
            this.tell(g,"弱點暴露 · 立即反擊");
          }
          this.signal("incoming",clamp((b.z-p.z)/4,-.8,.8));
        }
      }
    }
    impact(g,o){
      const p=g.player,t=g.time;
      if(o.reflected){
        const b=this.bots[o.i];
        if(!b.hp)return true;
        if(gap(o,b)<.69){this.tag(g,b,false,o.power||1);return true;}
        return false;
      }
      if(o.echo&&this.targets.some(e=>gap(body(e),o)<.66)){
        this.pop(o,1);return true;
      }
      const standing={x:p.x,y:p.y+1.03,z:p.z};
      const close=o.zone?distance(o,p)<=o.radius:gap(body(p),o)<=.72;
      if(!close&&!o.zone&&p.air&&gap(standing,o)<=.72&&this.perfect(g,"jump"))return true;
      if(!close)return false;
      if(this.until.reflect>t&&!o.zone){
        o.reflected=true;o.life=2.6;o.seeking=o.turn=0;
        if(this.perfect(g,"reflect"))o.power=2;else this.signal("shield");
        return false;
      }
      if(this.grace<=t&&(p.roll&&this.perfect(g,"roll")||p.air&&this.perfect(g,"jump")))return true;
      if(this.grace>t||p.roll||p.air>.69)return true;
      this.grace=t+1.06;this.hurt=t;this.contacts++;
      if(o.slow){this.until.slow=t+1.4;this.tell(g,"黏黏泡泡 · 移速下降");}
      this.absorbed=this.shield>0;
      if(this.absorbed){this.shield--;this.signal("shield");}
      else{
        this.health--;this.signal("hurt");
        if(o.slow&&g.cargo==="carried"&&this.health){
          this.stolen=1.75;this.tell(g,"核心被吸住！反擊搗蛋機器人");
        }
      }
      if(!this.health){
        g.fail("防線失守","生命值已耗盡。重試本輪會保留先前的分身，並重置這一輪的守衛。");
        this.stolen=0;
      }
      return true;
    }
    advance(g,dt){
      const p=g.player;
      this.fx=this.fx.filter(f=>(f.age+=dt)<.54);
      if(this.damage.length)this.damage=this.damage.filter(hit=>g.time-hit.at<.65);
      this.pose(g);
      if(this.done)return;
      const depot=!!g.level.car;
      if(!this.active){
        const trigger=depot?p.layer==="upper"&&p.x<10&&(g.released||g.cargo==="carried"):g.stationReady;
        if(!trigger)return;
        this.enter(g);
      }
      // The trigger is only evaluated on entry. Routes and pad changes cannot suspend a fight.
      this.elapsed+=dt;
      this.stolen=Math.max(0,this.stolen-dt);
      this.targets=g.tapes.map(t=>readTape(t,g.time)).filter(a=>depot?a.x>-.4&&a.y>=1.95:
        this.stage>=4&&(a.use||distance(a,p)<5));
      for(const b of this.bots)this.advanceBot(g,b,dt,this.targets.at(-1));
      if(this.dangerZone&&g.time>=this.dangerZone.at){
        const zone=this.dangerZone;this.dangerZone=null;
        if(this.boss&&(!depot||!hidden(this.boss,body(p))))this.impact(g,{...zone,zone:true});
        this.pop(zone,2);
      }
      const wave=this.wave;
      const flying=this.orbs.filter(o=>{
        if(o.wave!==this.wave||this.done||g.status!=="playing")return false;
        if(o.reflected){
          const b=this.bots[o.i],v=9/Math.max(.01,gap(o,b));
          o.dx=(b.x-o.x)*v;o.dy=(b.y-o.y)*v;o.dz=(b.z-o.z)*v;
        }
        if(!o.reflected&&(o.turn||o.seeking>0)){
          const yaw=Math.atan2(o.dz,o.dx),target=Math.atan2(p.z-o.z,p.x-o.x);
          const difference=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));
          const angle=yaw+(o.turn||clamp(difference*2,-.88,.88))*dt;
          const speed=Math.hypot(o.dx,o.dz);
          o.dx=Math.cos(angle)*speed;o.dz=Math.sin(angle)*speed;o.seeking-=dt;
        }
        const x=o.x+o.dx*dt,y=o.y+o.dy*dt,z=o.z+o.dz*dt;
        if(depot&&hidden(o,{x,y,z})){this.pop(o,o.i);return false;}
        Object.assign(o,{x,y,z});o.life-=dt;
        return o.life>0&&!this.impact(g,o);
      });
      // A reflected bubble can finish a wave midway through the collision pass.
      this.orbs=wave===this.wave&&this.running&&g.status==="playing"
        ?flying.filter(o=>this.bots[o.i]?.role!==5||!!this.boss):[];
      if(!depot||this.done||g.status!=="playing")return;
      if(this.elapsed>=this.nextItem){
        this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
        const places=[[1.06,1.57],[4.45,-1.5],[5.4,1.89],[7.26,-1.42],[3.28,-.38]];
        const [x,z]=places[this.seed%places.length];
        this.items.push({x,z,kind:(this.seed>>>9)%3,until:g.time+9});
        this.nextItem+=4.25;
      }
      this.items=this.items.filter(item=>{
        if(g.time>item.until)return false;
        if(distance(item,p)>.9)return true;
        if(item.kind===0)this.health=Math.min(5,this.health+2);
        if(item.kind===1)this.shield=Math.min(4,this.shield+2);
        if(item.kind===2)this.energy=Math.min(6,this.energy+2);
        this.signal("supply");this.tell(g,["生命補給","護盾補給","能量補給"][item.kind]);return false;
      });
    }
  }
  globalThis.EchoYard={Yard,actions,cover,hidden,body,formations,rosters,bounds};
})();
