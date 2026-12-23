/* Describe an echo by what it still does on the last recorded frame. */
(()=>{
  "use strict";
  const clock=t=>t>=59.5?"01:00":"00:"+String(Math.round(t)).padStart(2,"0");
  function role(game,tape,compact=false){
    const id=tape.info?.role??game.heldBy(tape.frames.at(-1));
    if(tape.dockAt!=null)return compact?"交接":"核心交接";
    if(id==="crane")return compact?"A 吊車":"A 吊車操作員";
    if(id==="lock")return compact?"B 門鎖":"B 門鎖操作員";
    if(tape.info?.releasedAt!=null)return "A 退位";
    if(tape.info?.route)return tape.info.route.join("→").toUpperCase()+(compact?"":" · 第 "+(1+tape.info.beat)+" 圈");
    const active=Object.keys(game.level.controls).filter(k=>tape.flags[k]);
    if(game.level.expert&&active.length>1)return active.map(k=>k.toUpperCase()).join(" → ");
    if(id&&game.level.controls[id])return game.level.controls[id];
    return game.level.expert&&active.length?active[0].toUpperCase()+" 走位":"路線 "+String(tape.id).padStart(2,"0");
  }
  function stamp(tape){return clock(tape.dockAt??tape.info?.at??tape.duration);}
  // Record the same retry, route and ticks as walking to C and waiting.
  // Never fast-forward a charge, a fight or a question.
  function canRetryHub(g){
    return !!(g.level.campus&&g.pair&&(g.status==="caught"||g.status==="review"&&g.review.timeout)
      &&g.lastArrival.info.at+g.level.delay<EchoSim.DURATION);
  }
  function retryHub(run){
    const g=run.game;
    if(!canRetryHub(g))return;
    run.act("retry");
    run.act("mark","hub");
    while(g.status==="playing"&&!g.yard.active&&!g.charge&&(g.route||g.waitSteps))run.step(0,0);
  }
  function manage(g,body,element,button,perform){
    if(!g.tapes.length&&!g.retaking)return;
    const list=element("div","tape-list");
    const options=element("details","tape-options");
    options.append(element("summary",null,"管理分身"));
    list.append(element("small",null,"已保護的分身　"+g.tapes.length+" / 2"));
    for(const t of g.tapes){
      const row=element("div","tape-row");
      const label=role(g,t);
      row.append(element("i","tape-lock"),element("strong",null,label),
        element("span",null,stamp(t)+(t.info?.releasedAt!=null?" 離位":t.info?.role?" 就位":" 錄影")));
      if(!g.level.car&&!g.retaking){
        options.append(button("重錄 "+label,()=>perform("retake",t.id)));
      }
      list.append(row);
    }
    if(g.retaking){
      const t=g.retaking.tapes.find(t=>t.id===g.retaking.id);
      list.append(element("strong",null,"正在重錄 "+role(g,t)));
      list.append(button("還原舊分身 · "+role(g,t),()=>perform("restore")));
      list.append(element("small",null,"新錄影儲存前可還原，還原後從本輪起點出發。"));
    }else if(!g.level.car){
      options.append(element("small",null,"重錄會回到本輪起點。儲存新錄影前可還原舊分身。"));
      list.append(options);
    }
    if(g.level.campus&&g.slowTape&&!g.retaking){
      const t=g.slowTape,label=g.level.labels[t.info.role];
      list.append(element("small",null,label+" 就位偏晚。建議在 20 秒內到達，留時間迎戰。"));
      list.append(button("單獨重錄 "+label,()=>perform("retake",t.id)));
    }
    body.append(list);
    return options;
  }
  function review(g,body,actions,element,button,perform,restart){
    const r=g.review,full=g.tapes.length===2;
    const finalRun=r.timeout&&g.level.id===1&&g.craneStart!=null&&g.lockStart!=null;
    const good=(!g.level.campus||g.readyPad)&&(r.releasedAt!=null||r.role&&!g.hasOtherRole(r.role))&&!r.issue&&!r.late&&!r.partial&&!r.mismatch&&!r.blocked;
    const relay=g.level.id===4;
    const operator=r.role==="c"?"C":r.role==="lock"||r.role==="b"?"B":"A";
    const note=text=>body.append(element("p",null,text));
    if(finalRun){
      note("A、B 分身已就位。等綠圈倒數結束，點「取得時間核心」即可自動前往並拾取。");
    }else if(g.level.campus&&!r.blocked){
      note(full?"兩段錄影都已保留。重試後直接前往 C。":good&&r.slow?
        "分身到 "+clock(r.at)+" 才就位，留給戰鬥的時間較短。建議重試本輪，在 20 秒內到達踏板。":
        good?"已在指定踏板就位，可儲存本輪錄影。":"本輪未完成指定路線。請重試，"+g.instructions().note+"。");
    }else if(r.blocked){
      note("還有 "+(g.yard.roster.count-g.yard.defeated)+" 台守衛，共 "+g.yard.remaining+" 格耐久。重試會保留已有分身。");
      if(g.level.id===4)note("建議先前往 C，留 15 秒迎戰三台守衛。清場後在 C 倒帶。");
      if(g.level.id===5)note("時間軸 00:40 前完成 A 退位與 B 供壓，至少留 20 秒清場、鎖壓和出門。");
    }
    else if(r.issue){
      note({
        handoff:"兩段錄影無法打開東閘。C 清場後，A 要校準 1.4 秒，接著在 4.6 秒內到 B 站穩。",
        release:"你仍在 A 上，內門無法密封。先離開 A，走到「退位」再倒帶。",
        interlock:"B 供壓時 A 還在踏板上。請讓 A 先離開，再踏上 B，避免氣閘互鎖。",
        differentBeat:"分身換位的時間沒有重疊。兩段錄影都從 00:00 播放，請對準同一圈的兩拍。",
        incompleteBeat:"還未錄到完整換位。同一圈內，第一拍先站穩 "+g.from?.toUpperCase()+"，第二拍留在 "+g.to?.toUpperCase()+"。兩拍各需 0.9 秒。"
      }[r.issue]);
    }
    else if(r.late&&relay){
      const box=element("div","late-box");
      box.append(element("span",null,"東閘可通行　約 "+clock(r.gateAt)),
        element("b",null,"開閘後約餘 "+r.left.toFixed(1)+" 秒"));
      body.append(box);
      note("可以保留錄影。下一輪立即點晶片，到東閘前等待，開閘後會自動前進。");
    }
    else if(r.late){
      const box=element("div","late-box");
      const lock=r.role==="lock",pressure=g.level.id===5;
      const label=pressure?(operator==="B"?"B 供壓":"A 退位"):lock?"B 接通":"A 接通";
      box.append(element("span",null,label+"　"+clock(r.at)),
        element("b",null,(pressure?"兩站交接後":lock?"門打開後":"到三樓後")+"約剩 "+r.left.toFixed(1)+" 秒"+(lock?" · 時間較緊":"")));
      body.append(box);
      if(pressure)note("C 有兩波守衛。建議在時間軸 00:40 前先讓 A 退位，再讓 B 供壓，預留 20 秒清場及出門。");
      else if(lock)note(EchoSim.lateCrane(g.craneStart)?"吊車到站較晚。可在「管理分身」先重錄 A，再錄 B。":
        "保留 A，到站後直接點 B 門鎖台，建議在時間軸 00:47 前接通。");
      else note("建議提早接通 A，給自己多一點時間走到 B。");
    }else if(r.partial)note("錄影結束時你已離開機關。這段分身不會留守，建議回到機關站穩再倒帶。");
    else if(r.mismatch)note("新分身沒有留守原來的機關。可以取消儲存，或還原舊分身。");
    else if(g.retaking&&!r.role&&!g.level.expert)note("新分身還未留守機關，建議先完成指定操作。");
    else if(full)note(r.timeout||g.level.car?"兩段錄影已保留，可直接重試本輪。":"如要儲存本輪，可在「管理分身」選擇替換對象。");
    else if(r.timeout)note(r.releasedAt!=null?"A 已退位，儲存後分身會按原時間離開踏板。":good?"本輪仍在留守機關，儲存後就能與分身合作。":"本輪沒有新增留守的分身。重試不會覆蓋之前的錄影。");
    if(g.level.id===1&&g.lockStart>EchoSim.LOCK_BY)note(EchoSim.lateCrane(g.craneStart)?
      "吊車到站較晚。可在「管理分身」先重錄 A，再錄 B。":"開門時間較緊，也可在「管理分身」重錄 B。");
    if(g.level.id===1&&r.timeout&&g.craneStart!=null&&!g.hasOtherRole("lock")&&!r.role){
      const arrival=g.deckAt;
      note("A 接通 "+clock(g.craneStart)+(arrival==null?" · 尚未到站":" · 貨櫃到站 "+clock(arrival))+
        (g.lockTripAt!=null?" · 前往 B "+clock(g.lockTripAt):""));
      note(EchoSim.lateCrane(g.craneStart)?"到站較晚，可在管理分身重錄 A。":
        "保留 A。上貨櫃後可加速等待，到三樓立即點 B 門鎖台。");
    }
    if(relay&&r.timeout&&full)note("重試後立即點晶片。角色會走到東閘前等候，開閘後自動取件。");
    if(g.retaking)note("儲存後將取代暫存的舊分身。");
    const options=manage(g,body,element,button,perform);
    const retry=button(finalRun?"保留 A、B，重試取核心":r.late&&relay&&operator==="B"?"重錄 A → B 交接":r.late?"重新錄製 "+operator:"重試本輪",()=>perform("retry"));
    if(r.timeout)retry.autofocus=true;
    const back=button("取消，繼續本輪",()=>perform("cancel"));
    if(!r.timeout&&!r.late)actions.append(back);
    if(r.late||r.issue||r.timeout&&(!good||full))actions.append(retry);
    if(!r.blocked){
      if(!full&&g.canChoose(0))actions.append(button(r.late&&relay?"保留錄影，先去東閘等":r.late||r.partial||r.issue?"仍然儲存":"儲存本輪並倒帶",()=>perform("save",0)));
      else if(full&&!g.level.car&&!g.level.campus&&!finalRun)for(const t of g.tapes){
        const replace=button("替換 "+role(g,t,true),()=>perform("save",t.id));
        replace.className="swap-echo";options.append(replace);
      }
    }
    if(r.timeout&&good&&!full)actions.append(retry);
    if(!r.timeout&&r.late)actions.append(back);
    if(r.timeout)actions.append(button("重玩本關",restart));
  }
  // Mission messages are shared by the simulation, replay and all input devices.
  function touchMessage(text){
    return text.replace(/按 R(?: 倒帶)?/g,"點「倒帶」").replace(/按 E/g,"點「互動」")
      .replace(/按住 T ?/g,"按住「加速等待」").replace(/按左鍵或 F/g,"點「輔助發球」");
  }
  function completed(g){
    const first=g.level.id===1;
    const total=first?(g.ventUsed?2:5):g.level.tasks.length;
    return {heading:g.level.won,note:first&&g.ventUsed?"秘密通道完成":"行動完成",step:total+" / "+total};
  }
  // Identify the route from live echoes, never from the number printed after LOOP.
  function guide(g,mobile){
    const p=g.player,top=g.liftY>=EchoSim.H-.001,aboard=p.layer==="lift",up=p.layer==="upper";
    const record=mobile?"點倒帶":"按 R 倒帶",use=mobile?"點互動，":"按 E ";
    const a=g.craneStart,b=g.hasOtherRole("lock");
    const lift=g.liftY,wait=a==null?0:Math.max(0,a-g.time);
    const station=p.use==="crane"||p.use==="lock";
    const retry=g.retaking?"重錄中 · ":"";
    let title,steps,index,note="",voice="",progress=null;
    if(g.ventUsed){
      title="秘密通道";steps=["穿過維修風管",use+"取走核心"];index=1;
    }else if(a==null){
      title="吊車操作員";steps=["擊退 A 吊車守衛",use+"接通吊車","留在 A，"+record];
      index=p.use==="crane"?2:g.yard.done?1:0;
    }else{
      title=b?"取走時間核心":"門鎖操作員";
      steps=b?["登上貨櫃","等吊車升至三樓","留在綠圈等開門","避開橙色扇形，進金庫",use+"取走時間核心"]:
        ["登上貨櫃","等吊車升至三樓",use+"接通 B 門鎖","留在 B，"+record];
      index=up||aboard&&top?(b?g.doorWait>0?2:g.near()==="core"?4:3:p.use==="lock"?3:2):aboard?1:0;
      if(aboard&&!top){
        progress=lift/EchoSim.H;
        if(wait>.05)note="分身再過 "+wait.toFixed(1)+" 秒接通 A";
        else if(lift===0)note="吊車已接通，留在白圈內";
        else note="正前往三樓　"+Math.round(progress*100)+"%";
        voice="wait";
      }else if(!up&&!aboard&&lift>.32){
        note="貨櫃已離地，暫停後重試本輪";voice="late";
      }else if(aboard&&top||up){
        if(!b&&p.use!=="lock"){
          const moving=g.route?.action==="lock",left=EchoSim.LOCK_BY-g.time;
          note=moving?"正前往 B，到達後自動接通":"立即點 B 門鎖台 · 避開橙色扇形";
          if(left<=6)note+=left>0?" · 建議 "+Math.ceil(left)+" 秒內接通":" · 接通後檢查時間";
          voice="deck";
        }
        else if(b&&g.doorWait>0){
          note=(aboard?"留在綠圈":"返回貨櫃綠圈")+" · "+g.doorWait.toFixed(1)+" 秒後開門";
          progress=1-g.doorWait/Math.max(.1,g.lockStart+EchoSim.OPEN_DELAY-a-EchoSim.ASCENT);
          progress=EchoSim.clamp(progress,0,1);
        }else if(b){note=g.route?.action==="core"?"正在前往核心，到達後自動拾取":index===4?steps[4]:"門已開！避開橙色扇形，前往核心";voice="final";}
      }else if(b&&g.lockStart>EchoSim.LOCK_BY)note="B 開門較晚 · 暫停可重錄 B";
      if(EchoSim.lateCrane(a)&&!up&&!aboard){note="抵達後約剩 "+Math.max(0,60-a-EchoSim.ASCENT).toFixed(1)+" 秒，暫停可重錄 A";voice="late";}
    }
    if(EchoSim.lateCrane(a)&&aboard&&!top){
      title="到站約剩 "+Math.max(0,60-a-EchoSim.ASCENT).toFixed(1)+" 秒 · 暫停可重錄 A";
    }
    if(station){
      note="留在 "+(p.use==="crane"?"A":"B")+"，"+record;
      if(p.use==="lock"){
        voice="stay";
        if(g.time>EchoSim.LOCK_BY&&g.describeRecording().late)note="B 接通較晚 · "+record+"檢查時間";
      }
    }
    if(g.ventTime>0){note="正在穿越維修風管";voice="";}
    return {title:retry+title,steps,index,note:note||steps[index],progress,voice,
      tone:b&&top&&g.doorWait>0?(aboard?"safe":"warn"):""};
  }
  function reviewTitle(g){
    const r=g.review;
    if(r?.timeout&&g.level.id===1&&g.craneStart!=null&&g.lockStart!=null)return "取核心超時";
    if(r&&g.level.id===4&&(r.late||r.issue==="handoff"))return r.late?"東閘開啟時間較晚":"交接未完成";
    if(r?.late){
      if(g.level.id===5)return "清場時間不足";
      return r.role==="lock"?"金庫開門過晚":"吊車啟動過晚";
    }
    if(r?.issue)return g.level.id===6?"換位未同步":"檢查踏板時間";
    return r?.timeout?"時間耗盡":r?.partial?"分身未能留守":g.retaking?"確認重錄內容":"選擇替換的分身";
  }
  function cue(title,note,tone="",progress=null){return {title,note,tone,progress};}
  function pressure(g){
    const pump=g.level.id===2;
    if(pump&&!g.pressurized){
      const west=g.active("alpha"),east=g.active("beta"),count=Number(west)+Number(east);
      if(count<2)return {label:count?(west?"等候東閘":"等候西閘"):"已接通閘門",value:count+" / 2",fill:count/2};
    }
    return {label:pump?(g.pressurized?"雙閘已供壓":"雙閘壓力"):"踏板同步",value:Math.round(g.charge*100)+"%",fill:g.charge};
  }
  function schedule(g,record){
    const {period,first,firstEnd,second,secondEnd}=EchoCampaign.orbit;
    const from=g.from.toUpperCase(),to=g.to.toUpperCase(),t=g.time;
    const locked=g.sync?.cycle;
    if(g.tapes.length&&!g.sync)return cue("錄影未同步","暫停後重錄換位，兩段須在同一圈完成","warn");
    const cycle=g.targetCycle;
    const base=cycle*period,at=base+first,swap=base+firstEnd,end=base+secondEnd;
    const label="第 "+(cycle+1)+" 圈";
    if(g.tapes.length===2){
      const here=g.near()==="goal",firstAt=g.sync.first.at;
      if(g.phase===2)return cue("兩拍已同步",here?"留在 E 自動發送":"回到 E 等待發送","safe");
      if(g.missed||g.phase===0&&t>swap)return cue("錯過"+label,"暫停後重試本輪，保留兩個分身","warn");
      if(g.phase===1)return cue("第一拍已鎖定","留在 E，等分身換到 C、D","safe");
      const title=label+" · "+clock(firstAt)+" 同步";
      if(g.yard.done)return cue(title,here?"已清場，留在 E 等兩拍同步":"已清場，回到 E 等同步","safe");
      if(g.canEngage)return cue(title,"可先清場，也可等第一拍後迎戰","safe");
      if(cycle===3&&t<40)return cue(title,here?"留在 E · 時間軸 00:40 可提早迎戰":"先到 E · 時間軸 00:40 可提早迎戰");
      return cue(title,here?"留在 E · 第一拍鎖定後迎戰兩波守衛":"沿中橋到 E 站穩，準備迎戰兩波守衛");
    }
    const title=label+" · 錄 "+from+" 換 "+to;
    if(g.secondReached&&g.recordedBeat===cycle)return cue(title,"留在 "+to+"，"+record+(cycle===3?" · 最後一輪可提早迎戰":"，讓分身站穩第二拍"),"safe");
    if(at>=60||t>end-.9||locked!=null&&t>swap&&g.recordedBeat!==cycle)
      return cue("錯過換位","暫停後重試本輪，錄影從 00:00 開始","warn");
    if(t<at)return cue(title,"先站 "+from+"，等到換位提示再走");
    if(t<swap)return cue(title,"留在 "+from+" · "+(swap-t).toFixed(1)+" 秒後換位","", (t-at)/(firstEnd-first));
    return cue(title,"現在去 "+to+"，在 "+(base+second).toFixed(1)+" 秒前站穩");
  }
  // Brief the player while the gate or echo is still moving. Never show opponents early.
  function approach(g,mobile,perspective=false){
    const id=g.level.id,record=mobile?"點倒帶":"按 R 倒帶";
    if(g.yard.running)return null;
    if(g.level.campus)return g.instructions(mobile,perspective);
    if(id===6)return schedule(g,record);
    if(g.yard.done){
      if(id===4&&g.player.use==="c")return cue("載波已穩定","留在 C，"+record,"safe");
      if(id===5){
        if(g.crossed)return cue("已通過外門","繼續前往天橋出口","safe");
        if(g.phase===2)return cue("外門剩 "+g.timer.toFixed(1)+" 秒",g.route?.action==="goal"?"正前往天橋出口":"已自動鎖壓 · 立即點天橋出口",g.timer<2?"warn":"safe",g.timer/g.exitWindow);
        return cue("已清場 · 艙壓 "+Math.round(g.charge*100)+"%",g.returnStation?"回到 C 自動鎖壓":"留在 C 自動鎖壓，準備點天橋出口");
      }
      return null;
    }
    const roster=EchoYard.rosters[id+(g.released?1:0)];
    const count=(roster.waves>1?roster.waves+" 波 · ":"")+roster.count+" 台守衛 · "+roster.hp+" 格耐久";
    const alert="前方封鎖區 · "+(mobile?"輕點守衛":"準備接手")+" · 連發 3 球冷卻 1.5 秒";
    if(id===2&&g.hasOtherRole("alpha")&&!g.hasOtherRole("beta")){
      return cue("B 東閘 · "+count,alert);
    }
    if(id===3&&g.goal()==="entry"){
      const pending=g.tapes.filter(t=>t.info?.role&&t.info.at>g.time&&!g.active(t.info.role)).sort((a,b)=>a.info.at-b.info.at);
      if(pending.length){
        const {role,at}=pending[0].info;
        return cue(g.level.controls[role]+"還有 "+(at-g.time).toFixed(1)+" 秒就位",g.near()==="entry"?"留在入口，雙踏板就位後充能":"先到入口等候，雙踏板就位後充能");
      }
      return cue("入口充能 "+Math.round(g.charge*100)+"% · "+count,"充能後立即迎戰 · "+(mobile?"點輔助發球":"準備發第一球"),"",g.charge);
    }
    if(id===4&&g.hasOtherRole("c")){
      if(g.hasOtherRole("b")){
        if(g.gateOpen[0]>=.77)return cue("東閘已開",g.route?.action==="goal"?"正前往晶片":"點晶片，自動前往取件","safe");
        return cue("分身正在交接",g.route?.action==="goal"?"到東閘前等候，開閘後自動取件":"現在點晶片，先到東閘前等候");
      }
      if(g.phase===2)return cue("B 已接手","留在 B，"+record,"safe");
      if(g.phase===1)return cue("交接剩 "+g.timer.toFixed(1)+" 秒",g.active("b")?"留在 B 站穩":"現在離開 A，點 B 接收",g.timer<2?"warn":"");
      const r=g.readout();
      return cue(r.label+" · "+r.value,r.detail);
    }
    if(id===4&&!g.hasOtherRole("c")){
      if(g.time>45)return cue("C 載波 · "+count,"剩餘不足 15 秒 · 暫停可重試本輪","warn");
      return cue("C 載波 · "+count,g.route?.action==="c"?"前方封鎖區，準備接手 · 倒數繼續":"先去 C，預留 15 秒迎戰 · 倒數繼續");
    }
    if(id===5){
      const limit=60-g.level.reserve;
      if(!g.opener){
        if(g.flags.a&&!g.active("a"))return cue("A 已退位","留在踏板外，"+record);
        return cue("C · "+count,g.active("a")?"留時間進艙，再走到「退位」 · 時間軸 00:40 前換手":"先到 A 開門 · 建議留 20 秒清場及出門",g.time>limit?"warn":"");
      }
      const release=g.opener.info.releasedAt;
      if(!g.supplier){
        if(g.player.use==="b")return cue("B 已供壓","站穩，"+record+"檢查時間");
        if(g.time<release)return cue("A 退位倒數 "+(release-g.time).toFixed(1)+" 秒","先等 A 離開，再上 B · 預留 20 秒清場及出門",release>limit?"warn":"");
        return cue("A 已退位 · 接通 B","時間軸 00:40 前上 B 供壓，至少留 20 秒清場及出門",g.time>limit?"warn":"");
      }
      const supply=g.supplier.info.at;
      if(supply<release-.45)return cue("兩個踏板重疊","暫停可重錄，先讓 A 退位再上 B","warn");
      const left=60-Math.max(release,supply);
      if(left<g.level.reserve)return cue(count,"換手後約剩 "+left.toFixed(1)+" 秒 · 暫停可重錄 "+(release>limit?"A":"B"),"warn");
      return cue("C · "+count,g.phase===1?"留在 C，供壓後迎戰 · 清場後才會進入綠帶":"趁 A 開門進艙，先站 C 等供壓");
    }
    if(id===7&&(g.released||g.cargo==="carried"))return cue("上層 · "+count,
      g.released?g.readout().detail:g.trip?"前方封鎖區，準備接手反擊":"點 B 自動帶路，進區後由你擊退 3 台守衛");
    return null;
  }
  function aimText(mobile,perspective,aim){
    if(aim==="wait")return "金盾擋球 · 先打無盾守衛或等倒數結束";
    if(mobile)return perspective?"輕點守衛，或點「輔助發球」":"輕點守衛或血條 · 可輔助發球";
    if(!perspective)return "游標點守衛或血條 · F 輔助發球";
    return aim==="hit"?"中央準星已變紅 · 左鍵或 F 發球":"移動滑鼠，讓中央準星變紅 · 左鍵或 F 發球";
  }
  globalThis.EchoLoopUI={manage,review,reviewTitle,guide,approach,pressure,aimText,role,stamp,completed,touchMessage,canRetryHub,retryHub};
})();
