(() => {
  "use strict";
  const R=EchoRecords;
  const live="https://echo-heist-loop-vault.kevinqjchen.chatgpt.site";
  const online=()=>!document.documentElement.hasAttribute("data-standalone")&&/^https?:$/.test(window.location?.protocol||"");
  function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
  function button(text,action,cls="record-button"){const node=el("button",cls,text);node.type="button";node.onclick=action;return node;}
  function badge(tier){
    const mark=el("span","medal-mark");mark.dataset.medal=tier||"empty";mark.setAttribute("aria-hidden","true");
    mark.append(el("b",null,({gold:"I",silver:"II",bronze:"III"})[tier]||"–"));return mark;
  }
  function tabs(body,section,open){
    const nav=el("nav","record-tabs");nav.setAttribute("aria-label","行動紀錄");
    for(const [id,label] of [["levels","關卡"],["awards","成就"],["ranks","排行榜"]]){
      const b=button(label,()=>open(id));b.dataset.section=id;if(id===section)b.setAttribute("aria-current","page");nav.append(b);
    }
    body.append(nav);
  }
  function target(level){
    const [gold,silver]=R.limits[level-1];return "戰鬥中倒帶會重試本輪，保留已錄好的分身。金章需零重試並在 "+gold+" 秒內通關。銀章限時 "+silver+" 秒，完成即可取得銅章。";
  }
  function result(body,r){
    const card=el("div","medal-result"),copy=el("div");
    card.dataset.medal=r.medal;copy.append(el("strong",null,R.medals[r.medal].name),el("small",null,r.personalBest?"本機最佳紀錄":"本次通關"));
    card.append(badge(r.medal),copy);body.append(card);
    const stats=el("div","result-stats");
    for(const [label,value] of [["總行動時間",R.duration(r.ticks)],["重試次數",String(r.retries)],["模式",R.modes[r.mode]+(r.motion?" · 體感":"")]]){
      const item=el("div");item.append(el("strong",null,value),document.createTextNode(label));stats.append(item);
    }
    body.append(stats,el("p","record-note",target(r.level)));
    if(r.level===7){
      body.append(el("p","record-note","機器人擊破 "+r.tags+"　分身命中 "+r.echoHits+"　戰鬥倒帶 "+r.returns+" 次"));
      const style=r.hits?"光球 "+r.points+" 分 · 最高連擊 ×"+r.combo+" · 命中 "+r.hits+"/"+(r.hits+r.misses):
        r.misses?"光球未命中":"反彈與分身協作";
      body.append(el("p","record-note",style+(r.paired?" · 光橋已接通":"")));
    }else body.append(el("p","record-note",(r.motion?"體感控制榜 · ":"反擊時刻榜 · ")+(r.misses?"失手 "+r.misses+" 次":"全數命中")));
    if(online()){
      const position=el("p","my-rank","正在比對線上排名…");position.setAttribute("aria-live","polite");body.append(position);
      fetch("/api/standings?level="+r.level+"&mode="+r.mode+"&ticks="+r.ticks+"&retries="+r.retries+(r.motion?"&motion=1":""),{credentials:"same-origin",cache:"no-store"})
        .then(response=>{if(!response.ok)throw new Error();return response.json();})
        .then(data=>{position.textContent="本次成績試排第 "+data.placement+" 名。點「查看排名」可用暱稱登榜。";})
        .catch(()=>{position.textContent="排名暫時無法連線，本機成績已保留。";});
    }
    if(r.added.length){
      const list=el("div","new-awards");list.append(el("b",null,"解鎖成就"));
      for(const a of R.achievements.filter(a=>r.added.includes(a.id)))list.append(el("span",null,a.name));
      body.append(list);
    }
  }
  function awards(body,book,completed,level,mode,polyuCompleted){
    const rule=el("p","record-note");rule.setAttribute("aria-live","polite");
    const headingMode=el("h3","record-heading",R.modes[mode]+"模式 · 各關獎章");
    function choose(l){
      for(const item of shelf.children)item.setAttribute("aria-pressed",String(Number(item.dataset.level)===l.id));
      const [gold,silver]=R.limits[l.id-1];
      rule.textContent=l.title+"　金章 ≤ "+gold+" 秒、零重試　銀章 ≤ "+silver+" 秒　通關即可獲銅章";
    }
    const shelf=el("div","medal-shelf");shelf.setAttribute("aria-label","每關最高獎章");
    for(const l of EchoCampaign.levels){
      const m=book.medal(l.id,mode)||(mode==="polyu"&&polyuCompleted.has(l.id)?"bronze":null);
      const slot=button("",()=>choose(l),"medal-slot");slot.dataset.level=l.id;
      slot.title=l.title+" · "+(m?R.medals[m].name:"未取得");
      slot.setAttribute("aria-label",slot.title);slot.append(badge(m),el("small",null,"第 "+l.id+" 關"));shelf.append(slot);
    }
    choose(EchoCampaign.levels[level-1]);
    body.append(headingMode,shelf,rule);
    const legacy=[...completed].filter(id=>!book.medal(id,"classic")&&!book.medal(id,"polyu")&&!polyuCompleted.has(id));
    if(legacy.length)body.append(el("p","record-note","舊版已完成第 "+legacy.join("、")+" 關，未標記模式。"));
    const earned=book.earned(completed),heading=el("h3","record-heading","跨模式成就 "+earned.size+" / "+R.achievements.length);
    const list=el("ul","achievement-list");
    for(const a of R.achievements){
      const li=el("li"),yes=earned.has(a.id);li.dataset.earned=String(yes);
      const hidden=!yes&&(a.id==="secret"||a.id==="vent"&&!book.read("vent/unlocked"));
      const hard=a.id==="secret";
      const title=hard?"隱藏成就 · 無痕":"隱藏成就 · 捷徑";
      const clue=hard?"不重試，試著省下一個門鎖分身。":"在彩虹邨尋找通往金庫的另一條路。";
      const text=el("div");text.append(el("strong",null,hidden?title:a.name),el("small",null,hidden?clue:a.hint));
      li.append(text,el("b",null,yes?"已獲得":"未獲得"));list.append(li);
    }
    body.append(heading,list);
    const earnedTraining=EchoAcademy.awards.filter(([key])=>book.read("academy/"+key));
    const training=el("ul","achievement-list");
    for(const [id,name,hint] of EchoAcademy.awards){
      const li=el("li"),text=el("div"),yes=!!book.read("academy/"+id);
      li.dataset.earned=String(yes);
      text.append(el("strong",null,name),el("small",null,hint));
      li.append(text,el("b",null,yes?"已獲得":"未獲得"));training.append(li);
    }
    body.append(el("h3","record-heading","特工學院 "+earnedTraining.length+" / 3"),training);
  }
  function filter(label,name,options,value){
    const wrap=el("label","board-filter"),select=el("select");select.name=name;
    for(const [id,title] of options){const opt=el("option",null,title);opt.value=String(id);opt.selected=String(id)===String(value);select.append(opt);}
    wrap.append(el("span",null,label),select);return {wrap,select};
  }
  function board(body,book,initialLevel,initialMode,motion=false){
    const controls=el("div","board-filters");
    const stage=filter("關卡","rank-level",EchoCampaign.levels.map(l=>[l.id,l.id+" · "+l.title]),initialLevel);
    const mode=filter("模式","rank-mode",Object.entries(R.modes),initialMode);
    const edition=filter("玩法","rank-edition",[["current","反擊時刻"],["guard","守衛行動 · 舊版"],["yard","貨櫃對戰 · 舊版"],["bridge","雙色光橋 · 舊版"],["relay","光球接力 · 舊版"],["legacy","原版紀錄"],["motion","體感控制"]],motion&&initialLevel===1?"motion":"current");
    const content=el("div","board-content");content.setAttribute("aria-live","polite");
    controls.append(stage.wrap,mode.wrap,edition.wrap);
    body.append(controls,el("p","record-note","每人每關保留一筆最佳成績。總行動時間越短排名越前，同時則比較重試次數，兩者相同並列。暫停和答題不計時。"),content);
    let generation=0;
    const hosted=online();
    function personal(best,motion=false){
      if(motion)content.append(el("p","record-note","體感榜包括上半身、全身和中途轉用其他控制的體感場次。只驗證遊戲操作紀錄，不收集影像。"));
      if(!best)return;
      const row=el("div","personal-record");
      row.append(badge(best.medal),el("strong",null,"本機最佳"),el("span",null,R.duration(best.ticks)+" · "+best.retries+" 次重試"));
      content.append(row);
    }
    function table(data,legacy=false){
      if(!data.entries.length){content.append(el("p","board-empty",legacy?"此版本尚無上榜紀錄。":"此榜尚無成績。完成這一關就有機會率先上榜。"));return;}
      const table=el("table","rank-table"),head=el("thead"),headers=el("tr"),rows=el("tbody");
      for(const title of ["名次","玩家","行動時間","重試"]){const th=el("th",null,title);th.scope="col";headers.append(th);}
      head.append(headers);
      for(const item of data.entries){
        const tr=el("tr");tr.dataset.mine=String(!!item.mine);
        const name=el("td",null,item.nickname);if(item.mine)name.append(el("small",null,"你"));
        tr.append(el("td",null,"#"+item.rank),name,el("td",null,R.duration(item.ticks)),el("td",null,String(item.retries)));rows.append(tr);
      }
      table.append(head,rows);content.append(table);
    }
    async function render(){
      const ticket=++generation,level=Number(stage.select.value),selected=mode.select.value;
      const [current,,yard,bridge]=edition.select.children;
      yard.hidden=bridge.hidden=level!==7;
      if(level!==7&&["yard","bridge"].includes(edition.select.value))current.selected=true;
      const motionOption=edition.select.querySelector('option[value="motion"]');
      motionOption.hidden=level!==1;
      if(level!==1&&motionOption.selected)current.selected=true;
      const value=edition.select.value;
      const legacy=value==="legacy"?true:value!=="current"?value:false;
      const best=book.best(level,selected,legacy);
      content.replaceChildren();personal(best,value==="motion");
      if(!hosted){
        const link=el("a","record-button","開啟線上版");link.href=live+"/?ranks="+level+"&mode="+selected+(legacy==="motion"?"&motion=1":"");
        content.append(el("p","record-note","離線版的獎章與成就儲存在本機。到線上版遊玩，即可與其他裝置的玩家同榜。"),link);return;
      }
      const status=el("p","record-note","正在讀取線上排名…");content.append(status);
      try{
        const response=await fetch("/api/standings?level="+level+"&mode="+selected+(legacy==="motion"?"&motion=1":legacy==="guard"?"&legacy=5":legacy==="yard"?"&legacy=4":legacy==="bridge"?"&legacy=3":legacy==="relay"?"&legacy=2":legacy?"&legacy=1":""),{credentials:"same-origin",cache:"no-store"});
        if(!response.ok)throw new Error();
        const data=await response.json();if(ticket!==generation||!content.isConnected)return;
        status.remove();table(data,legacy);
        if(data.mine)content.append(el("p","my-rank","你的線上排名　#"+data.mine.rank+"　"+R.duration(data.mine.ticks)));
        if((legacy&&legacy!=="motion")||!best)return;
        if(!data.signedIn){
          const link=el("a","record-button","登入後上榜");link.target="_top";link.href="/signin-with-chatgpt?return_to="+encodeURIComponent("/?ranks="+level+"&mode="+selected+(legacy==="motion"?"&motion=1":""));
          content.append(link);return;
        }
        const form=el("form","rank-entry"),label=el("label","board-filter"),input=el("input");
        input.name="rank-nickname";input.maxLength=16;input.required=true;input.autocomplete="nickname";
        input.value=book.read("nickname")||data.mine?.nickname||"";input.placeholder="1 至 16 個字";
        const submit=el("button","record-button","提交本機最佳");submit.type="submit";
        const note=el("p","record-note");note.setAttribute("role","status");
        label.append(el("span",null,"榜上暱稱"),input);form.append(label,submit);content.append(form,note);
        form.onsubmit=async event=>{
          event.preventDefault();const name=input.value.trim();if(!name||submit.disabled)return;
          submit.disabled=true;note.textContent="正在驗證通關紀錄…";
          try{
            const posted=await fetch("/api/scores",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname:name,proof:best.proof})});
            const reply=await posted.json();if(ticket!==generation||!content.isConnected)return;
            if(!posted.ok){
              note.textContent=({"nickname":"請使用 1 至 16 個可顯示的字。","invalid-run":"這筆通關紀錄未能通過驗證，可重玩本關再提交。","too-large":"這段錄影過長，可再挑戰一次。","sign-in":"登入已過期，請重新登入。"})[reply.error]||"暫時無法上榜，本機最佳已保留。";
              if(posted.status===401)content.append(button("重新整理",render));return;
            }
            book.write("nickname",name);content.replaceChildren();personal(best,value==="motion");table(reply);
            content.append(el("p","my-rank","個人最佳已登榜　#"+reply.mine.rank+"　"+R.duration(reply.mine.ticks)));
          }catch{note.textContent="暫時無法連線，本機最佳已保留，可再次提交。";}
          finally{submit.disabled=false;}
        };
      }catch{
        if(ticket!==generation||!content.isConnected)return;
        status.textContent="暫時無法讀取線上排行榜。";content.append(button("重新整理",render));
      }
    }
    stage.select.onchange=mode.select.onchange=edition.select.onchange=render;render();
  }
  globalThis.EchoRecordsUI={tabs,badge,target,result,awards,board};
})();
