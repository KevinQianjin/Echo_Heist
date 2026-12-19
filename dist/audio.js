/* Original level scores share one audio context with the game's synthesized cues. */
(() => {
  "use strict";
  const tracks=[
    {path:"assets/music/warehouse.mp3",bpm:96},{path:"assets/music/pump.mp3",bpm:88},
    {path:"assets/music/reactor.mp3",bpm:116},{path:"assets/music/relay.mp3",bpm:106},
    {path:"assets/music/dry-dock.mp3",bpm:80},{path:"assets/music/observatory.mp3",bpm:128},
    {path:"assets/music/victoria.mp3",bpm:112},
    {path:"assets/music/clock-court.mp3",bpm:100},{path:"assets/music/mirror-pond.mp3",bpm:86},
    {path:"assets/music/sunflight.mp3",bpm:120},{path:"assets/music/blueprint.mp3",bpm:114},
    {path:"assets/music/spectrum.mp3",bpm:132},{path:"assets/music/academy.mp3",bpm:84}
  ];
  const calls={2:"assets/music/tram.mp3",3:"assets/music/market.mp3",4:"assets/music/platform.mp3"};
  // Generate independent environmental tracks, so music and effects can be mixed separately.
  function districtBed(c,id){
    const rate=16000,length=rate*18,buffer=c.createBuffer(2,length,rate);
    const [motor,wind]=[null,[74,.21],[62,.41],[86,.38],[56,.5],[73,.41],[52,.71],[43,.98],[64,.37],[51,.44],[72,.76],[80,.46],[57,.55]][id];
    for(let channel=0;channel<2;channel++){
      const data=buffer.getChannelData(channel);
      let air=0,bass=0;
      const tau=2*Math.PI,side=channel?-1:1;
      for(let i=0;i<length;i++){
        const a=i*tau/length,t=i/rate;
        air+=.18*(Math.random()*2-1-air);bass+=.037*(air-bass);
        const swell=.6+.24*Math.sin(a*4+side*.29)+.15*Math.sin(a*7);
        const rumble=.051*Math.sin(a*18*motor)+.02*Math.sin(a*36*motor+side*.34);
        data[i]=swell*(wind*(1.04*bass+.31*air)+rumble);
        if(id===4)data[i]+=Math.exp(-((t-2)**2)/2)*(.69*bass+.11*air);
        if(id===7)data[i]+=(.5+.5*Math.sin(a*6))**4*(.38*air+1.35*bass);
      }
      function note(start,hz,seconds,peak,decay,pan=0,bend=0){
        const startAt=Math.round((start+.0003*pan*side)*rate);
        for(let i=0;i<seconds*rate;i++){
          const t=i/rate;
          const e=peak*(1-Math.exp(-t*260))*Math.exp(-t*decay)*Math.min(1,(seconds-t)*48);
          data[(startAt+i)%length]+=e*(1-side*pan)*Math.sin(tau*(hz*t+bend*t*t));
        }
      }
      if(id===1){
        for(const t of [.83,1.4,1.89,8.77,9.28,9.69]){
          note(t,166,.25,.43,19,-.41,-113);note(t,384,.099,.14,46,-.41);
        }
        for(const t of [3.3,3.54,13.1])note(t,1630,.17,.14,9,.61,1850);
      }
      if(id===2){
        for(const t of [1.05,1.42,12.23,12.65])for(const [hz,level] of [[846,.42],[1632,.23],[2321,.07]]){
          note(t,hz,1.42,level,4,t<2?-.44:.55);
        }
      }
      if(id===2||id===3||id===5){
        // Crossing tick changes pace before the traffic starts moving again.
        for(let j=0;j<25;j++){
          const t=6+(j<18?j*.139:2.52+(j-18)*.56);
          note(t,1390,.036,.18,68,.56,-1650);note(t+.008,868,.043,.1,72,.56);
        }
      }
      if(id===4){
        [554,831,1108,740].forEach((hz,i)=>note(.77+i*.23,hz,.67,.42,5,-.17));
        for(let j=0;j<8;j++)note(8.1+j*.222,906,.113,.18,13,.35);
      }
      if(id===6||id===7){
        const at=id===6?6.76:2.25;
        for(const hz of [144,181,289,433])note(at,hz,2.23,hz===144?.37:.17,1.04,.32,.19);
        if(id===6)for(let i=0;i<4;i++)note(1.21+i*.96,469,.39,.21,6,-.24);
        if(id===7)for(let j=0;j<70;j++)note(10+j*.052,61,.09,.09,29,j/85-.4);
      }
    }
    return buffer;
  }
  const defaults={music:46,effects:72};
  const volume=(v,fallback)=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,Math.min(100,v)):fallback;
  function ramp(param,target,now,seconds){
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
    else{const current=param.value;param.cancelScheduledValues(now);param.setValueAtTime(current,now);}
    param.linearRampToValueAtTime(target,now+seconds);
  }
  class Mixer {
    constructor(storage,changed){
      this.storage=storage;this.changed=changed;this.muted=false;this.mix={...defaults};
      try{
        this.muted=storage?.getItem("echo-heist-sound")==="off";
        const saved=JSON.parse(storage?.getItem("echo-heist-mix-v1")||"{}");
        for(const k of Object.keys(defaults))this.mix[k]=volume(saved?.[k],defaults[k]);
      }catch{}
      this.Context=window.AudioContext||window.webkitAudioContext;
      this.context=null;this.hidden=!!document.hidden;this.mode="silent";this.time=0;
      this.buffers=new Map();this.pending=null;this.voice=null;this.retryAt=0;
    }
    get awake(){return this.context?.state==="running";}
    unlock(){
      if(!this.Context||this.hidden||this.muted)return;
      try{
        if(!this.context){
          const c=new this.Context();this.context=c;
          this.master=c.createGain();this.musicBus=c.createGain();this.effectBus=c.createGain();
          this.master.gain.value=0;this.musicBus.gain.value=0;this.effectBus.gain.value=this.mix.effects/100;
          this.musicBus.connect(this.master);this.effectBus.connect(this.master);this.master.connect(c.destination);
          const noise=c.createBuffer(1,Math.ceil(c.sampleRate*.45),c.sampleRate),samples=noise.getChannelData(0);
          for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
          this.noise=noise;
          c.onstatechange=()=>{this.reconcile();this.changed();};
          this.reconcile();this.changed();
        }
        if(!this.awake){
          Promise.resolve(this.context.resume()).then(()=>{this.reconcile();this.changed();},()=>{});
        }else if(this.retryAt&&performance.now()>=this.retryAt)this.reconcile();
      }catch{/* Audio support is optional for play. */}
    }
    toggle(){
      // A first press on the silent speaker also satisfies browser autoplay rules.
      const enable=this.muted||!this.awake;
      this.muted=!enable;
      try{this.storage?.setItem("echo-heist-sound",enable?"on":"off");}catch{}
      if(enable)this.unlock();
      this.reconcile();this.changed();
    }
    setVolume(kind,value){
      if(!Object.hasOwn(defaults,kind))return;
      this.mix[kind]=volume(value,this.mix[kind]);
      try{this.storage?.setItem("echo-heist-mix-v1",JSON.stringify(this.mix));}catch{}
      this.reconcile();
    }
    setHidden(hidden){if(this.hidden!==hidden){this.hidden=hidden;this.reconcile();}}
    follow(game){
      const mode=game.status==="playing"?"play":game.status==="question"?"quiz":"silent";
      // The simulation caps long frames. Re-align the orbital score if a device stalls.
      const orbitDrift=game.level.id===6&&this.voice&&this.mode==="play"&&mode==="play"&&
        Math.abs((game.time-this.voice.gameTime)-(this.context.currentTime-this.voice.startedAt))>.32;
      const reset=this.game!==game||this.round!==game.round||game.time+.001<this.time||orbitDrift;
      const fighting=!!game.yard?.running&&mode==="play";
      const arrangement=fighting?(game.yard.phase||0):0;
      const changed=mode!==this.mode||this.battle!==fighting||arrangement!==this.arrangement;
      this.arrangement=arrangement;
      this.battle=fighting;
      this.game=game;this.round=game.round;this.level=game.level.id;this.time=game.time;this.mode=mode;
      if(game.isPort&&this.voice&&this.awake&&mode==="play"){
        const intensity=Math.floor(game.time/5);
        if(this.voice.intensity!==intensity){
          this.voice.intensity=intensity;
          ramp(this.voice.source.playbackRate,1.03+.024*intensity,this.context.currentTime,.84);
        }
      }
      if(reset){this.retryAt=0;this.stopScore();}
      if(changed||reset)this.reconcile();
    }
    wantsScore(){return this.awake&&!this.muted&&!this.hidden&&this.mode!=="silent"&&this.mix.music>0&&!!this.level;}
    reconcile(){
      if(!this.context)return;
      const now=this.context.currentTime;
      ramp(this.master.gain,this.hidden||this.muted?0:1,now,.025);
      ramp(this.effectBus.gain,this.mix.effects/100,now,.03);
      ramp(this.musicBus.gain,this.mix.music/100*(this.mode==="quiz" ? .24 : 1),now,.16);
      this.syncRain();
      this.syncStation();
      this.syncLockdown();
      this.syncRhythm();
      if(!this.wantsScore()){this.stopScore();return;}
      if(this.voice||this.pending||performance.now()<this.retryAt)return;
      this.startScore(this.level);
    }
    // Layer an eight-beat drum phrase over the original score without changing
    // its pitch or the timing cues for the observatory.
    syncRhythm(){
      const c=this.context,now=c.currentTime;
      const live=this.wantsScore()&&this.battle;
      if(this.rhythm&&(!live||this.rhythm.arrangement!==this.arrangement||this.rhythm.game!==this.game||this.rhythm.round!==this.round)){
        const {source,gain}=this.rhythm;this.rhythm=null;
        ramp(gain.gain,0,now,.34);source.stop(now+.36);
      }
      if(!live||this.rhythm)return;
      const sr=c.sampleRate,beat=60/tracks[this.level-1].bpm;
      this.beats??=new Map();
      const beatKey=this.level+"-"+this.arrangement;
      let buffer=this.beats.get(beatKey);
      if(!buffer){
        buffer=c.createBuffer(1,Math.round(8*sr*beat),sr);
        const out=buffer.getChannelData(0);
        for(let j=0;j<32;j++){
          const kick=[0,6,8,14].includes(j%16)||this.arrangement===3&&j%4===0,snare=j%8===4;
          const bass=[110,146.83,130.81,164.81][Math.floor(j/8)];
          const start=Math.round(j*sr*beat/4);
          let prior=0;
          for(let i=0;i<sr*.28&&start+i<out.length;i++){
            const t=i/sr,noise=Math.random()*2-1;
            let sample=(noise-prior)*Math.exp(-t*56)*(j%4===2?.075:.023);
            if(kick)sample+=.37*Math.sin(6.283*(53*t+1.04*(1-Math.exp(-48*t))))*Math.exp(-t*16);
            if(snare)sample+=(.13*noise+.075*Math.sin(1101*t))*Math.exp(-t*23);
            if(this.arrangement>=2&&j%(this.arrangement===3?2:4)===0){
              sample+=.16*Math.sin(6.283*bass*t)*Math.exp(-t*11)+.07*noise*Math.exp(-t*70);
            }
            out[start+i]+=sample*Math.min(1,t*580);prior=noise;
          }
        }
        this.beats.set(beatKey,buffer);
      }
      const source=c.createBufferSource(),gain=c.createGain();
      source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(this.musicBus);
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.82,now+.4);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(now,this.time%buffer.duration);
      this.rhythm={source,gain,game:this.game,round:this.round,arrangement:this.arrangement};
    }
    syncRain(){
      const c=this.context,now=c.currentTime;
      const wet=(this.level===7||this.level===5)&&this.mode==="play"&&this.awake&&!this.hidden&&!this.muted&&this.mix.effects>0;
      if(!wet){
        if(this.rain){
          const {source,fade}=this.rain;this.rain=null;
          ramp(fade.gain,0,now,.075);source.stop(now+.08);
        }
        return;
      }
      if(this.rain)return;
      if(!this.rainBuffer){
        // A diffuse stereo shower, with short impacts on the deck at irregular intervals.
        const rate=24000,length=rate*6;
        this.rainBuffer=c.createBuffer(2,length,rate);
        for(let side=0;side<2;side++){
          const data=this.rainBuffer.getChannelData(side);
          let spray=0,swell=0;
          for(let i=0;i<length;i++){
            const sample=Math.random()*2-1;
            spray+=.61*(sample-spray);swell+=.023*(sample-swell);
            data[i]=.45*spray+swell;
          }
          for(let n=0;n<310;n++){
            const start=Math.floor(Math.random()*length),amp=.25+Math.random()*.52;
            const pitch=(750+Math.random()*3100)*2*Math.PI/rate;
            for(let j=0;j<560;j++)data[(start+j)%length]+=amp*Math.sin(j*pitch)*Math.exp(-j/87);
          }
        }
      }
      this.rain=this.loopBed(this.rainBuffer,.089);
    }
    loopBed(buffer,peak){
      const c=this.context,now=c.currentTime,source=c.createBufferSource(),fade=c.createGain();
      source.buffer=buffer;source.loop=true;source.connect(fade);fade.connect(this.effectBus);
      fade.gain.setValueAtTime(0,now);fade.gain.linearRampToValueAtTime(peak,now+.32);
      source.onended=()=>{source.disconnect();fade.disconnect();};
      source.start(now,this.time%buffer.duration);return {source,fade,level:this.level};
    }
    syncStation(){
      const c=this.context,now=c.currentTime,id=this.level;
      const active=id>=1&&id<=12&&this.mode==="play"&&this.awake&&!this.hidden&&!this.muted&&this.mix.effects>0;
      if(this.station&&(!active||this.station.level!==id)){
        const {source,fade,call}=this.station;this.station=null;
        call?.stop(now+.08);
        ramp(fade.gain,0,now,.075);source.stop(now+.08);
      }
      if(!active||this.station)return;
      if(this.bedLevel!==id){
        this.bed=districtBed(c,id);this.bedLevel=id;
      }
      const station=this.station=this.loopBed(this.bed,.137);
      if(calls[id])this.streetCall(id,station);
    }
    syncLockdown(){
      const c=this.context,y=this.game?.yard;
      const active=this.awake&&this.battle&&y?.running&&!this.hidden&&!this.muted&&this.mix.effects>0;
      if(this.warning&&(!active||this.warning.yard!==y)){
        const {source,gain}=this.warning;this.warning=null;
        if(source){
          ramp(gain.gain,0,c.currentTime,.085);source.stop(c.currentTime+.09);
        }
      }
      if(!active||this.announced===y||y.elapsed>1)return;
      this.announced=y;
      const request=this.warning={yard:y};
      this.buffer("assets/music/lockdown.mp3").then(buffer=>{
        if(this.warning!==request||y.elapsed>1.4)return;
        const source=request.source=c.createBufferSource(),gain=request.gain=c.createGain();
        source.buffer=buffer;source.connect(gain);gain.connect(this.effectBus);
        gain.gain.value=.51;
        source.onended=()=>{
          source.disconnect();gain.disconnect();
          if(this.warning===request)this.warning=null;
        };
        source.start();
      }).catch(()=>{if(this.warning===request)this.warning=null;});
    }
    async streetCall(id,station){
      try{
        const voice=await this.buffer(calls[id]);
        if(this.station!==station)return;
        // One short PA or market exchange per soundscape, never during menus.
        const bed=this.context.createBuffer(2,voice.sampleRate*18,voice.sampleRate);
        const start=Math.floor(voice.sampleRate*(id===4?1.77:2.22));
        for(let k=0;k<2;k++){
          const ch=bed.getChannelData(k),audio=voice.getChannelData(k%voice.numberOfChannels);
          for(let j=0;j<audio.length;j++)ch[start+j]=audio[j]*(id===3?.51:.69);
        }
        const call=station.call=this.context.createBufferSource();
        call.buffer=bed;call.loop=true;call.connect(station.fade);
        call.onended=()=>call.disconnect();
        call.start(this.context.currentTime,this.time%bed.duration);
      }catch{/* The procedural street sounds remain available if decoding is unavailable. */}
    }
    async buffer(id){
      if(this.buffers.has(id))return this.buffers.get(id);
      const path=typeof id==="string"?id:tracks[id-1].path;
      const load=async()=>{
        let bytes;
        if(path.startsWith("data:")){
          const raw=atob(path.slice(path.indexOf(",")+1));
          bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;
        }else{
          const response=await fetch(path);if(!response.ok)throw Error("Music file unavailable");
          bytes=await response.arrayBuffer();
        }
        return new Promise((resolve,reject)=>this.context.decodeAudioData(bytes,resolve,reject));
      };
      const pending=load();this.buffers.set(id,pending);
      if(this.buffers.size>2)this.buffers.delete(this.buffers.keys().next().value);
      try{return await pending;}catch(error){if(this.buffers.get(id)===pending)this.buffers.delete(id);throw error;}
    }
    async startScore(id){
      const request={id};this.pending=request;
      try{
        const buffer=await this.buffer(id);
        if(this.pending!==request||!this.wantsScore()||this.level!==id)return;
        const c=this.context,source=c.createBufferSource(),fade=c.createGain(),now=c.currentTime;
        source.buffer=buffer;source.loop=true;source.connect(fade);fade.connect(this.musicBus);
        fade.gain.setValueAtTime(0,now);fade.gain.linearRampToValueAtTime(1,now+.20);
        source.onended=()=>{source.disconnect();fade.disconnect();};
        // Some MP3 decoders retain the 1,105-sample LAME/decoder delay and end padding.
        const duration=Math.min(buffer.duration,Math.round(32*60/tracks[id-1].bpm*32000)/32000);
        const extra=buffer.duration-duration;
        source.loopStart=extra>.002?Math.min(1105/32000,extra):0;
        source.loopEnd=source.loopStart+duration;
        source.start(now,source.loopStart+this.time%duration);
        this.voice={source,fade,startedAt:now,gameTime:this.time};this.retryAt=0;
      }catch{if(this.pending===request)this.retryAt=performance.now()+4000;}
      finally{if(this.pending===request)this.pending=null;}
    }
    stopScore(){
      this.pending=null;
      if(!this.voice)return;
      const {source,fade}=this.voice,now=this.context.currentTime;this.voice=null;
      ramp(fade.gain,0,now,.085);source.stop(now+.09);
    }
    effect(name,pan=0){
      if(!this.awake||this.muted||this.hidden||!this.mix.effects)return;
      const c=this.context,now=c.currentTime;
      function play(source,at,length,peak,attack,filter){
        const t=now+at,env=c.createGain();
        env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(peak,t+attack);
        env.gain.exponentialRampToValueAtTime(.0001,t+length);
        if(filter){source.connect(filter);filter.connect(env);}else source.connect(env);
        const stereo=pan&&c.createStereoPanner?c.createStereoPanner():null;
        if(stereo){stereo.pan.value=pan;env.connect(stereo);stereo.connect(bus);}
        else env.connect(bus);
        source.onended=()=>{source.disconnect();filter?.disconnect();stereo?.disconnect();env.disconnect();};
        source.start(t);source.stop(t+length+.005);
      }
      const bus=this.effectBus;
      const tone=(from,to,length,peak,wave="sine",at=0)=>{
        const o=c.createOscillator();o.type=wave;
        o.frequency.setValueAtTime(from,now+at);o.frequency.exponentialRampToValueAtTime(to,now+at+length);
        play(o,at,length,peak,.007);
      };
      const hiss=(from,to,length,peak,at=0)=>{
        const n=c.createBufferSource(),f=c.createBiquadFilter();n.buffer=this.noise;n.loop=true;
        f.type="bandpass";f.Q.value=.8;f.frequency.setValueAtTime(from,now+at);f.frequency.exponentialRampToValueAtTime(to,now+at+length);
        play(n,at,length,peak,.011,f);
      };
      const chime=(notes,spacing,level=.13)=>notes.forEach((f,i)=>{tone(f,f,.29,level,"sine",spacing*i);tone(f*2.01,f*2,.12,level*.26,"sine",spacing*i);});
      if(this.avatar==="nailong"){
        // Original voiced chirps. Bend the pitch within each syllable, with a quieter second harmonic.
        const chirp=(from,peak,to,length,at,volume)=>{
          for(const h of [1,2]){
            const o=c.createOscillator(),t=now+at;
            o.type=h===1?"sine":"triangle";
            o.frequency.setValueAtTime(from*h,t);
            o.frequency.exponentialRampToValueAtTime(peak*h,t+length*.32);
            o.frequency.exponentialRampToValueAtTime(to*h,t+length);
            play(o,at,length,volume*(h===1?1:.28),length*.22);
          }
        };
        switch(name){
          case "nailong":
          case "win":
            chirp(241,467,305,.19,0,.132);chirp(278,510,276,.19,.205,.122);
            chirp(311,684,415,.31,.496,.155);chirp(429,761,388,.33,.86,.126);
            if(name==="nailong")return;
            break;
          case "step":case "deckStep":case "grateStep":
            this.pat=!this.pat;
            chirp(185,this.pat?366:311,166,.098,.012,.057);
            break;
          case "portPulse":case "bubble":
            chirp(256,738,196,.16,0,.128);tone(329,87,.128,.064,"triangle");return;
          case "sparkle":
            chirp(392,622,467,.144,0,.097);chirp(493,830,587,.19,.13,.092);break;
          case "shield":chirp(580,415,163,.25,.075,.105);break;
          case "overheat":chirp(364,476,123,.27,.04,.094);break;
          case "finishYard":chirp(301,674,502,.29,.13,.125);break;
          case "hop":chirp(235,549,418,.17,0,.095);break;
          case "charge":chirp(210,350,603,.26,0,.096);break;
        }
      }
      switch(name){
        case "portPulse": tone(565,148,.17,.105,"triangle");tone(1060,1900,.086,.052);hiss(1800,520,.094,.09);break;
        case "toss": tone(210,458,.19,.116);hiss(540,1620,.14,.062);break;
        case "windup": tone(329,660,.54,.073);tone(493,986,.37,.042,"sine",.15);break;
        case "warningPop":tone(432,628,.11,.041,"triangle");tone(432,674,.11,.05,"triangle",.105);break;
        case "overheat":hiss(3400,420,.33,.09);tone(300,138,.24,.082);break;
        case "charge": chime([659,880,1319],.054,.069);break;
        case "shield": tone(390,91,.27,.13);hiss(2440,410,.22,.13);tone(230,174,.27,.092,"triangle",.06);break;
        case "bubble": tone(380,825,.115,.077);tone(690,1150,.08,.038,"sine",.035);break;
        case "sparkle": chime([784,1174.66],.058,.092);break;
        case "bounce": tone(587,294,.18,.092);tone(392,220,.12,.047,"sine",.1);break;
        case "arrival": tone(87,57,.21,.13,"triangle");hiss(1650,260,.14,.091);chime([659,494],.14,.102);break;
        case "pump": hiss(430,1520,.54,.13);tone(194,416,.28,.12);chime([392,523],.11,.094);break;
        case "surge": tone(130,392,.34,.12,"triangle");tone(195,587,.34,.08);break;
        case "supply":chime([587,784,1174],.047,.083);break;
        case "giant":tone(110,330,.44,.11,"triangle");chime([554,659,880,1108,1320],.068,.085);break;
        case "hop":tone(245,690,.19,.086,"sine");hiss(400,1400,.1,.033);break;
        case "incoming":tone(552,196,.26,.067,"triangle");hiss(1400,560,.17,.04);break;
        case "bubblePop":tone(512,1140,.105,.094);chime([880,1174,1760],.045,.062);break;
        case "hurt":tone(275,92,.18,.116,"triangle");hiss(2300,315,.15,.066);break;
        case "roar":tone(161,433,.24,.11,"triangle");tone(293,140,.4,.11,"sine",.12);hiss(900,140,.33,.08);break;
        case "finishYard":chime([659,784,988,1318],.069,.086);break;
        case "perfect":tone(135,48,.28,.18);chime([740,1108,1480],.042,.105);break;
        case "kingWin":tone(164,82,.52,.17);chime([392,494,587,784,988,1174,1568],.123,.125);break;
        case "chain":{
          const f=660*2**(Math.min(8,this.game?.chain||2)/8);
          chime([f,f*1.5],.039,.075);break;
        }
        case "surgeLane":hiss(880,3600,.23,.085);chime([659,988,1318,1976],.055,.078);break;
        case "relay": hiss(3250,1740,.12,.10);chime([660,988,660],.075,.1);break;
        case "airlock": hiss(2600,410,.58,.24);tone(130,62,.26,.15,"triangle",.23);break;
        case "orbit": chime([784,988,1318.5],.097,.08);break;
        case "step": hiss(1150,520,.075,.065);tone(112,70,.075,.046);break;
        case "deckStep":{
          this.leftFoot=!this.leftFoot;
          tone(this.leftFoot?146:132,69,.11,.081,"triangle");hiss(1250,390,.092,.094);
          hiss(this.leftFoot?3300:2700,1700,.095,.054,.025);break;
        }
        case "grateStep": tone(178,85,.12,.084,"triangle");hiss(2650,850,.10,.11);tone(565,511,.16,.045);break;
        case "dock": tone(145,52,.22,.17,"triangle");hiss(920,210,.23,.15);chime([587.33,880],.11,.105);break;
        case "pickup": hiss(650,1850,.14,.12);tone(216,648,.23,.13);chime([659.25],.08,.085);break;
        case "clamp": hiss(2900,890,.11,.17);tone(195,85,.12,.15,"triangle");hiss(1700,550,.12,.16,.11);tone(392,392,.28,.11,"sine",.16);break;
        case "retrieve": hiss(1050,2700,.16,.14);tone(260,780,.19,.095);chime([440,659.25,880],.083,.12);break;
        case "bell": chime([587,739,880],.13,.10);tone(294,293,1.37,.11);break;
        case "scan": tone(620,1240,.14,.073);chime([988,1480],.079,.07);break;
        case "align": chime([784,1175],.12,.10);break;
        case "windowTick": tone(660,530,.084,.087,"triangle");break;
        case "switch": hiss(2600,600,.065,.14);tone(455,330,.10,.095,"triangle");break;
        case "gate": hiss(380,1300,.30,.22);tone(115,76,.28,.14,"triangle");hiss(1900,430,.08,.20,.23);break;
        case "cable": tone(118,83,.23,.043,"triangle");hiss(1320,640,.095,.038);break;
        case "lift": tone(58,156,.53,.12,"triangle");hiss(420,870,.36,.085);break;
        case "vent": hiss(720,1950,.41,.20);break;
        case "rewind": hiss(3300,340,.46,.23);tone(950,86,.45,.15,"triangle");tone(600,72,.39,.082,"sine",.035);break;
        case "warning": tone(640,700,.085,.14,"triangle");tone(640,700,.10,.13,"triangle",.135);break;
        case "tick": tone(890,700,.062,.10);break;
        case "lock": chime([392,587.33],.085,.13);break;
        case "pressure": hiss(550,1650,.20,.16);chime([440,659.25],.095,.14);break;
        case "first": chime([523.25],.10);break;
        case "second": chime([523.25,698.46],.11);break;
        case "send": chime([523.25,698.46,1046.50],.085);break;
        case "correct": chime([587.33,739.99,880],.095,.15);break;
        case "wrong": tone(374,307,.15,.14,"triangle");tone(280,250,.20,.10,"triangle",.13);break;
        case "fail": tone(196,87,.47,.20,"triangle");hiss(1100,240,.31,.16);tone(146.83,73.42,.33,.15,"sine",.20);break;
        case "win": chime([392,493.88,587.33,783.99],.135,.18);tone(196,196,.64,.11,"triangle",.28);break;
      }
    }
  }
  // Compare physical state once per update so replayed echoes, touch and keyboard use the same cues.
  class Cues {
    constructor(mixer){this.mixer=mixer;this.previous=null;this.distance=0;this.alarm=-10;}
    update(g){
      const mix=this.mixer;mix.follow(g);
      const id=g.level.id,expert=g.level.expert,prev=this.previous;
      const switches=id===1?["crane","lock"]:expert?g.level.pads:["alpha","beta"];
      const pads=switches.reduce((mask,k,i)=>mask|((id===1?g.signal(k):g.active(k))?1<<i:0),0);
      const gates=(g.gateOpen||[g.door]).reduce((mask,v,i)=>mask|(v>=.77?1<<i:0),0);
      const lasers=id===3?g.level.beams.reduce((mask,b,i)=>mask|(EchoCampaign.pulse(g.time,b.offset).warning&&Math.abs(g.player.x-b.x)<4.5?1<<i:0),0):0;
      const now={mission:g,state:g.status,time:g.time,round:g.round,x:g.player.x,z:g.player.z,pads,gates,lasers,
        streak:g.chain,yard:g.yard?.sound,hot:g.hot,cargo:g.cargo,launch:g.launch,impact:g.impact,paired:g.paired,boost:g.boost,window:g.shotTarget,
        cable:Math.floor(g.liftY/.56),lifting:g.liftY>.03,docked:id===1?g.liftY===EchoSim.H:id===7&&g.liftY===g.level.upper,powerLoss:g.powerGap>0,
        ready:id===2?g.pressurized:id===3&&g.charge>=.98,
        vent:g.ventTime>0,phase:g.phase,pressure:id===5&&g.phase===1&&g.charge>=.58&&g.charge<=.76,
        scan:g.level.campus&&((g.flags.p?1:0)|(g.flags.q?2:0)|(g.flags.d?4:0)|(g.flags.e?8:0)),
        dial:g.level.dial&&g.yard.done&&g.aligned,windowLeft:g.level.window&&Math.ceil(g.timer),
        beat:id===6?EchoCampaign.orbitBeat(g.time).id:"",count:Math.ceil(60-g.time)};
      this.previous=now;
      if(!prev||prev.mission!==g){this.distance=0;this.alarm=-10;return;}
      if(g.status==="rewinding"&&g.round!==prev.round)mix.effect("rewind");
      if(prev.state==="playing"&&g.round===prev.round&&g.time>=prev.time){
        if(now.ready&&!prev.ready)mix.effect(id===2?"pump":"surge");
        if(now.impact&&now.impact!==prev.impact)
          mix.effect(now.impact.hit?"sparkle":"bounce",g.shots.includes(now.impact)?0:-.28);
      }
      if(g.status==="won"&&prev.state!=="won")mix.effect("win");
      if(g.status==="caught"&&prev.state!=="caught")mix.effect("fail");
      if(g.status!=="playing"||prev.state!=="playing"||g.round!==prev.round||g.time<prev.time){
        this.distance=0;this.alarm=-10;return;
      }
      if(now.pads&~prev.pads)mix.effect(id===8?"bell":"switch");
      if(now.scan&~prev.scan)mix.effect("scan");
      if(now.dial&&!prev.dial)mix.effect("align");
      if(now.windowLeft>0&&now.windowLeft<=3&&now.windowLeft<prev.windowLeft)mix.effect("windowTick");
      if(now.gates&~prev.gates)mix.effect("gate");
      if(now.lifting&&!prev.lifting)mix.effect("lift");
      if(now.vent&&!prev.vent)mix.effect("vent");
      if(id===1&&now.lifting&&!now.docked&&now.cable>prev.cable)mix.effect("cable");
      if(id===1&&now.docked&&!prev.docked)mix.effect("arrival");
      if(now.window&&!prev.window&&id>=5)mix.effect("first");
      if(now.launch&&now.launch!==prev.launch)mix.effect("portPulse",g.shots.includes(now.launch)?0:-.68);
      if(now.yard&&now.yard!==prev.yard)mix.effect(now.yard.name,now.yard.pan);
      if(now.streak>1&&now.streak>prev.streak)mix.effect("chain");
      if(now.hot&&!prev.hot)mix.effect("overheat");
      if(prev.hot&&!now.hot&&g.shotTarget)mix.effect("charge");
      if(id===7){
        if(now.boost&&!prev.boost)mix.effect("surgeLane");
        if(now.paired&&!prev.paired)mix.effect("relay");
        if(now.docked&&!prev.docked)mix.effect("dock");
        if(now.powerLoss&&!prev.powerLoss)mix.effect("warning");
        if(now.cargo!==prev.cargo)mix.effect(now.cargo==="shelf"?"clamp":prev.cargo==="shelf"?"retrieve":"pickup");
      }
      if(now.pressure&&!prev.pressure)mix.effect("pressure");
      if(id===4&&now.phase>prev.phase)mix.effect(now.phase===1?"relay":"lock");
      if(id===5&&now.phase===2&&prev.phase!==2)mix.effect("airlock");
      if(id===6&&now.phase>prev.phase)mix.effect("orbit");
      if(id===6&&now.beat!==prev.beat&&["first","second","send"].includes(now.beat))mix.effect(now.beat);
      if((now.lasers&~prev.lasers)||g.exposure>.17&&g.time-this.alarm>=1.35){this.alarm=g.time;mix.effect("warning");}
      if(now.count!==prev.count&&now.count>0&&now.count<=5)mix.effect("tick");
      if(!g.player.walking){this.distance=0;return;}
      this.distance+=Math.hypot(now.x-prev.x,now.z-prev.z);
      if(this.distance>=1.19){
        this.distance%=1.19;
        const onGrate=g.player.layer==="lift"||g.player.layer==="ramp"||g.level.bridges?.some(([x1,x2,z1,z2])=>now.x>=x1&&now.x<=x2&&now.z>=z1&&now.z<=z2);
        mix.effect(onGrate?"grateStep":id===1&&g.player.layer==="ground"?"step":"deckStep");
      }
    }
  }
  globalThis.EchoAudio={Mixer,Cues,academyTrack:tracks.length};
})();
