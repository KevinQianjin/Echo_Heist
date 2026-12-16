/* Describe an echo by what it still does on the last recorded frame. */
(()=>{
  "use strict";
  const clock=t=>t>=59.5?"01:00":"00:"+String(Math.round(t)).padStart(2,"0");
  function role(game,tape,compact=false){
    const id=tape.info?.role??game.heldBy(tape.frames.at(-1));
    if(tape.dockAt!=null)return compact?"交接":"核心交接";
    if(id==="crane")return compact?"A 吊車":"A 吊車操作員";
    if(id==="lock")return compact?"B 門鎖":"B 門鎖操作員";
    const active=Object.keys(game.level.controls).filter(k=>tape.flags[k]);
    if(game.level.expert&&active.length>1)return active.map(k=>k.toUpperCase()).join(" → ");
    if(id&&game.level.controls[id])return game.level.controls[id];
    return game.level.expert&&active.length?active[0].toUpperCase()+" 走位":"路線 "+String(tape.id).padStart(2,"0");
  }
  function stamp(tape){return clock(tape.dockAt??tape.info?.at??tape.duration);}
  function manage(g,body,element,button,perform){
    if(!g.tapes.length&&!g.retaking)return;
    const list=element("div","tape-list");
    list.append(element("small",null,"已保護的分身　"+g.tapes.length+" / 2"));
    for(const t of g.tapes){
      const row=element("div","tape-row");
      const label=role(g,t);
      row.append(element("i","tape-lock"),element("strong",null,label),
        element("span",null,stamp(t)+(t.info?.role?" 就位":" 錄影")));
      if(!g.level.car&&!g.retaking){
        const id=t.info?.role,tag=id==="crane"?" A":id==="lock"?" B":"";
        const b=button("重錄"+tag,()=>perform("retake",t.id));
        b.setAttribute("aria-label","重錄 "+label);row.append(b);
      }
      list.append(row);
    }
    if(g.retaking){
      const t=g.retaking.tapes.find(t=>t.id===g.retaking.id);
      list.append(button("還原舊分身 · "+role(g,t),()=>perform("restore")));
    }
    list.append(element("small",null,g.level.car?"供電及交接錄影會自動保留。":g.retaking?
      "新錄影儲存前可還原，還原後從本輪起點出發。":"重錄會回到本輪起點。舊分身會暫存至新錄影儲存為止。"));
    body.append(list);
  }
  function review(g,body,actions,element,button,perform,restart){
    const r=g.review,full=g.tapes.length===2;
    const good=r.role&&!g.hasOtherRole(r.role)&&!r.late&&!r.partial&&!r.mismatch&&!r.blocked;
    const note=text=>body.append(element("p",null,text));
    if(r.blocked)note("本輪的守衛還未清除。已有分身會保留，重新出發後再試。");
    else if(r.late){
      const box=element("div","late-box");
      box.append(element("span",null,"吊車接通　"+clock(r.at)),element("b",null,"到三樓後約剩 "+r.left.toFixed(1)+" 秒"));
      body.append(box);note("吊車啟動得太晚。建議提早接通 A，給自己多一點時間走到 B。");
    }else if(r.partial)note("錄影結束時你已離開機關。這段分身不會留守，建議回到機關站穩再倒帶。");
    else if(r.mismatch)note("新分身沒有留守原來的機關。可以取消儲存，或還原舊分身。");
    else if(g.retaking&&!r.role&&!g.level.expert)note("新分身還未留守機關，建議先完成指定操作。");
    else if(full)note(g.level.car?"供電和交接已有分身留守，重試會保留兩段錄影。":"兩個位置都已使用。要保留新錄影，請選擇替換哪個分身。");
    else if(r.timeout)note(good?"本輪仍在留守機關，儲存後就能與分身合作。":"本輪沒有新增留守的分身。重試不會覆蓋之前的錄影。");
    if(r.timeout&&!r.late&&g.level.id===1&&g.craneStart!=null&&60-g.craneStart-EchoSim.ASCENT<15){
      note("現有吊車分身啟動過晚。建議點「重錄 A」，下輪可以更早上樓。");
    }
    if(g.retaking)note("儲存後將取代暫存的舊分身。");
    manage(g,body,element,button,perform);
    const retry=button(r.late?"重新錄製 A":"重試本輪",()=>perform("retry"));
    const back=button("取消，繼續本輪",()=>perform("cancel"));
    if(!r.timeout&&!r.late)actions.append(back);
    if(r.late||r.timeout&&(!good||full))actions.append(retry);
    if(!r.blocked){
      if(!full&&g.canChoose(0))actions.append(button(r.late||r.partial?"仍然儲存":"儲存本輪並倒帶",()=>perform("save",0)));
      else if(full&&!g.level.car)for(const t of g.tapes){
        const replace=button("替換 "+role(g,t,true),()=>perform("save",t.id));
        replace.className="swap-echo";actions.append(replace);
      }
    }
    if(r.timeout&&good&&!full)actions.append(retry);
    if(!r.timeout&&r.late)actions.append(back);
    if(r.timeout)actions.append(button("重玩本關",restart));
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
      steps=["登上貨櫃","等吊車升至三樓",b?"等分身接通門鎖":use+"接通 B 門鎖",b?use+"取走時間核心":"留在 B，"+record];
      index=up||aboard&&top?(b?g.door>=.74:p.use==="lock")?3:2:aboard?1:0;
      if(aboard&&!top){
        progress=lift/EchoSim.H;
        if(wait>.05)note="分身再過 "+wait.toFixed(1)+" 秒接通 A";
        else if(lift===0)note="吊車已接通，留在白圈內";
        else note="正前往三樓　"+Math.round(progress*100)+"%";
        voice="wait";
      }else if(!up&&!aboard&&lift>.32){
        note="貨櫃已離地，暫停後重試本輪";voice="late";
      }else if(aboard&&top||up){
        if(!b&&p.use!=="lock"){note="已抵達三樓，前往 B 門鎖台";voice="deck";}
        else if(b&&g.door<.74)note="等待分身打開金庫門";
      }else if(b)voice="final";
      if(a+EchoSim.ASCENT>45&&!up&&!aboard){note="抵達後約剩 "+Math.max(0,60-a-EchoSim.ASCENT).toFixed(1)+" 秒，暫停可重錄 A";voice="late";}
    }
    if(a!=null&&aboard&&!top&&a+EchoSim.ASCENT>45){
      title="到站約剩 "+Math.max(0,60-a-EchoSim.ASCENT).toFixed(1)+" 秒 · 暫停可重錄 A";
    }
    if(station){
      note="留在 "+(p.use==="crane"?"A":"B")+"，"+record;
      if(p.use==="lock")voice="stay";
    }
    if(g.ventTime>0){note="正在穿越維修風管";voice="";}
    return {title:retry+title,steps,index,note:note||steps[index],progress,voice};
  }
  globalThis.EchoLoopUI={manage,review,guide,role,stamp};
})();
