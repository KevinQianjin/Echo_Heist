/* DOM controls for the optional quiz and its locally saved question selection. */
(() => {
  "use strict";
  const {subjects}=EchoQuiz;
  function el(tag,cls,text){
    const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;
  }
  function button(text,work,cls){
    const n=el("button",cls,text);n.type="button";n.onclick=work;return n;
  }
  function field(title,control){const wrap=el("label","quiz-field");wrap.append(el("span","field-label",title),control);return wrap;}
  function select(values,selected,name){
    const control=el("select");control.name=name;
    for(const [value,text] of values){
      const opt=el("option",null,text);opt.value=value;if(value===selected)opt.selected=true;control.append(opt);
    }
    return control;
  }
  async function readDiagram(file){
    const url=URL.createObjectURL(file),img=new Image();
    try{
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
      const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL("image/jpeg",.85);
    }finally{URL.revokeObjectURL(url);}
  }
  function notebook(lib){
    const panel=el("section","study-log"),row=el("div","study-pair");
    for(const key of ["physics","math"]){
      const {right,total,percent}=lib.progress(key),cell=el("div");
      cell.append(el("span",null,subjects[key]+"　"+right+" / "+total),el("b",null,total?percent+"%":"未作答"));
      const bar=el("progress");bar.max=100;bar.value=percent||0;bar.setAttribute("aria-label",subjects[key]+"正確率");
      cell.append(bar);row.append(cell);
    }
    const fold=el("details","quiz-fold"),title=el("summary"),tabs=el("div","record-tabs"),items=el("div");
    const notice=el("p","record-note","只在此瀏覽器儲存。答錯自動收藏，複習不影響闖關成績。");
    const saved=button("錯題收藏",()=>draw(true)),all=button("作答紀錄",()=>draw(false));
    function draw(onlySaved){
      const list=lib.review(onlySaved);
      title.textContent="錯題本與解析 · 已收藏 "+lib.review().length+" 題";
      saved.setAttribute("aria-pressed",String(onlySaved));all.setAttribute("aria-pressed",String(!onlySaved));
      items.replaceChildren();
      if(!list.length)items.append(el("p","record-note",onlySaved?"暫無收藏。答題後可手動收藏解析。":"完成一次作答後可在這裏回顧。"));
      for(const {q,right,total,saved:marked} of list){
        const entry=el("details","study-entry");
        entry.append(el("summary",null,subjects[q.subject]+" · "+q.topic+"　"+right+"/"+total),el("p","quiz-prompt",q.prompt));
        if(q.diagram){const img=el("img");img.src=q.diagram;img.alt="題目附圖";entry.append(img);}
        entry.append(el("strong",null,"答案　"+q.answers.join(" 或 ")),el("p",null,q.why||"這道自訂題尚未提供解題過程。"));
        const toggle=button(marked?"移除收藏":"收藏此題",()=>{
          if(!lib.bookmark(q,!marked))notice.textContent="本機儲存空間不足，變更僅保留至關閉本頁。";
          draw(onlySaved);(onlySaved?saved:all).focus({preventScroll:true});
        },"quiz-secondary");
        entry.append(toggle);items.append(entry);
      }
    }
    tabs.append(saved,all);fold.append(title,tabs,notice,items);draw(true);panel.append(row,fold);return panel;
  }
  // Native form messages follow the browser locale. Keep the error beside
  // the offending field and announce it even when the form is scrolled.
  function validation(form){
    form.noValidate=true;
    const message=el("div","quiz-issue");message.setAttribute("role","alert");
    let target,detail;
    function clear(){
      target?.removeAttribute("aria-invalid");target?.removeAttribute("aria-describedby");
      if(detail!==message)detail?.remove();
      target=detail=null;message.textContent="";
    }
    function fail(control,text){
      clear();target=control;
      detail=form.classList.contains("quiz-editor")?el("span","quiz-error",text):message;
      detail.id="error-"+(control.name||"diagram");
      control.setAttribute("aria-invalid","true");control.setAttribute("aria-describedby",detail.id);
      if(detail!==message)(control.closest(".quiz-field")||control).after(detail);
      message.textContent=text;control.focus({preventScroll:true});control.scrollIntoView({block:"center"});
    }
    form.addEventListener("input",clear);
    return {message,clear,fail};
  }
  function editor(subject,onSave){
    const mine=el("details","quiz-fold"),title=el("summary",null,"新增我的題目"),form=el("form","quiz-editor");
    mine.append(title,form);
    const check=validation(form),ownSubject=select([["physics","物理"],["math","數學"]],subject.value==="math"?"math":"physics","own-subject");
    const prompt=el("textarea");prompt.name="own-prompt";prompt.rows=3;prompt.placeholder="輸入題幹，或附上題目圖片";
    const photo=el("input");photo.type="file";photo.name="own-diagram";photo.accept="image/png,image/jpeg,image/webp";photo.hidden=true;
    const pick=button("選擇圖片",()=>photo.click(),"quiz-secondary"),fileName=el("span","quiz-file-name");
    fileName.setAttribute("role","status");
    const clearPhoto=button("移除圖片",()=>{setImage("");pick.focus();},"quiz-secondary");
    const preview=el("img","quiz-photo");preview.alt="題目附圖預覽";
    const files=el("div","quiz-tools");files.append(pick,fileName,clearPhoto,photo);
    const answers=el("textarea");answers.name="own-answers";answers.rows=2;answers.required=true;answers.placeholder="例如 9.8 m/s²";
    const why=el("textarea");why.name="own-why";why.rows=2;
    const add=el("button","quiz-secondary","儲存並選用這題");add.type="submit";
    const cancel=button("取消編輯",()=>{reset();title.focus();},"quiz-secondary");
    const commands=el("div","quiz-tools");commands.append(add,cancel);
    const note=el("span","quiz-note");note.hidden=true;
    form.append(field("科目",ownSubject),field("題目",prompt),files,preview,field("可接受的答案（每行一個）",answers),
      field("解題過程（選填）",why),note,check.message,commands);
    let editing=null,diagram="",request=0;
    function setImage(data,name){
      request++;diagram=data;photo.value="";check.clear();add.disabled=false;
      preview.hidden=clearPhoto.hidden=!data;
      if(data)preview.src=data;else preview.removeAttribute("src");
      fileName.textContent=data?(name||"已保留原圖"):"尚未選擇圖片";
    }
    photo.onchange=async()=>{
      const file=photo.files?.[0];if(!file)return;
      const task=++request;
      add.disabled=true;fileName.textContent="正在載入附圖…";
      try{
        if(!photo.accept.split(",").includes(file.type))throw Error();
        const data=await readDiagram(file);
        if(task===request)setImage(data,file.name);
      }catch{
        if(task!==request)return;
        setImage(diagram);check.fail(pick,"無法讀取圖片，請選用 PNG、JPEG 或 WebP。");
      }
    };
    function reset(q=null){
      editing=q;title.textContent=q?"編輯我的題目":"新增我的題目";
      ownSubject.value=q?.subject||(subject.value==="math"?"math":"physics");
      prompt.value=q?.prompt||"";answers.value=q?.answers.join("\n")||"";why.value=q?.why||"";
      setImage(q?.diagram||"");add.textContent=q?"儲存修改":"儲存並選用這題";
      cancel.hidden=!q;mine.open=!!q;note.hidden=!q;
      note.textContent=q?"保留這題的收藏與作答紀錄。":"";
    }
    form.onsubmit=e=>{
      e.preventDefault();if(add.disabled)return;
      check.clear();
      const caption=prompt.value.trim()||(diagram?"依附圖作答。":"");
      if(!caption)return check.fail(prompt,"請輸入題目或選擇一張圖片。");
      const rows=answers.value.split(/\r?\n/);
      if(!rows.some(EchoQuiz.hasAnswer))return check.fail(answers,"請輸入至少一個答案，每行一個。");
      if(onSave(editing,ownSubject.value,caption,rows,why.value,diagram))reset();
    };
    reset();
    return {mine,edit(q,warn){
      reset(q);
      if(warn)note.textContent+=" 更改科目後，現行題庫若無題可抽，將改用同科內建練習。";
      prompt.focus({preventScroll:true});title.scrollIntoView({block:"start"});
    },forget(id){if(editing?.id===id)reset();}};
  }
  function settings({lib,body,actions,apply,close,enable=false}){
    lib.sync();
    const draft={...lib.settings,excluded:[...lib.settings.excluded]};
    if(enable)draft.enabled=true;
    const enabled=el("input");enabled.type="checkbox";enabled.checked=draft.enabled;enabled.name="quiz-enabled";
    const toggle=el("label","quiz-switch"),toggleText=el("span"),pending=el("small","quiz-draft","尚未套用");
    pending.setAttribute("role","status");
    toggleText.append(el("strong",null,"啟用 PolyU 模式"),el("small",null,"首次倒帶與通關各答對一題。作答時，關卡和分身會一起暫停。"),pending);
    toggle.append(enabled,toggleText);
    const subject=select([["mixed","混合物理與數學"],["physics","物理"],["math","數學"]],draft.subject,"quiz-subject");
    const source=select([["practice","內建原創練習"],["mine","我的題庫"],["all","全部題庫"]],draft.source,"quiz-source");
    const filters=el("div","quiz-filters");filters.append(field("科目",subject),field("題目來源",source));
    const bank=el("details","quiz-fold"),bankTitle=el("summary"),list=el("div","question-list");
    bank.append(bankTitle,list);
    const notice=el("div","quiz-note");notice.setAttribute("role","status");notice.tabIndex=-1;
    const count=el("p","quiz-count");count.setAttribute("aria-live","polite");
    const save=button("套用設定",()=>{if(lib.configure(draft))apply();else rebuild();});
    let log=notebook(lib);
    function counts(){
      const n=lib.pool(draft).length;
      const editable=lib.entries(draft).some(q=>q.source==="mine");
      bankTitle.textContent="選擇個別題目（已選 "+n+" 題）"+(editable?" · 編輯或刪除":"");
      count.textContent=n?"本次可抽 "+n+" 題。同一組題目會先抽完一遍。":draft.source==="mine"&&!lib.own.length?"我的題庫目前是空的。可以在下方新增題目，或選用內建練習。":"目前沒有符合條件的題目。請勾選題目或更換科目。";
      save.disabled=draft.enabled&&!n;
      pending.hidden=["enabled","source","subject"].every(k=>draft[k]===lib.settings[k])&&
        draft.excluded.length===lib.settings.excluded.length&&draft.excluded.every(id=>lib.settings.excluded.includes(id));
    }
    function refresh(message){
      const updated=notebook(lib);log.replaceWith(updated);log=updated;
      rebuild();notice.textContent=message;notice.focus({preventScroll:true});notice.scrollIntoView({block:"nearest"});
    }
    const form=editor(subject,(editing,...fields)=>{
      lib.sync();
      const item=lib.add(...fields,editing?.id??null);
      if(!item){refresh("題目已在其他分頁刪除，請重新選題。");return true;}
      const stored=lib.persist();
      if(!editing)draft.source=source.value="mine";
      if(draft.subject!=="mixed")draft.subject=subject.value=item.subject;
      refresh(stored?(editing?"已儲存修改，作答紀錄已保留。":"已存入我的題庫。套用設定後即可抽到。"):
        "本機儲存空間不足或無法使用，變更只在本頁生效。");
      return true;
    });
    function lastActive(q){const pool=lib.pool();return lib.settings.enabled&&pool.length===1&&pool[0].id===q.id;}
    function toolsFor(q){
      const group=el("div","quiz-tools");
      const edit=button("編輯",()=>form.edit(q,lastActive(q)),"quiz-secondary");
      const remove=button("刪除",()=>{
        const note=el("span","quiz-confirm","同時刪除這題的收藏與作答紀錄？"+(lastActive(q)?" 目前啟用的題庫將改用同科內建練習。":""));
        const confirm=button("確認刪除",()=>{
          form.forget(q.id);lib.remove(q.id);
          draft.excluded=draft.excluded.filter(id=>id!==q.id);
          refresh(lib.persist()?"已刪除題目和相關紀錄。":"本頁已移除題目，但瀏覽器未能儲存變更。");
        },"quiz-secondary quiz-remove");
        const cancel=button("取消",()=>{group.replaceChildren(edit,remove);remove.focus();},"quiz-secondary");
        group.replaceChildren(note,cancel,confirm);cancel.focus();
      },"quiz-secondary quiz-remove");
      group.append(edit,remove);return group;
    }
    function rebuild(){
      const all=lib.entries(draft);list.replaceChildren();
      for(const q of all){
        const label=el("label","quiz-row"),check=el("input");check.type="checkbox";check.checked=!draft.excluded.includes(q.id);check.dataset.question=q.id;
        check.onchange=()=>{draft.excluded=draft.excluded.filter(id=>id!==q.id);if(!check.checked)draft.excluded.push(q.id);counts();};
        label.append(check,el("span",null,subjects[q.subject]+" · "+q.prompt));
        if(q.source==="mine"){
          const row=el("div","quiz-item");row.append(label,toolsFor(q));list.append(row);
        }else list.append(label);
      }
      if(!all.length)list.append(el("span","quiz-note","這個來源目前沒有此科目的題目。"));
      counts();
    }
    source.onchange=()=>{draft.source=source.value;if(draft.source==="mine"&&!lib.own.length)form.mine.open=true;rebuild();};
    subject.onchange=()=>{draft.subject=subject.value;rebuild();};
    enabled.onchange=()=>{draft.enabled=enabled.checked;counts();};
    body.append(toggle,log,filters,count,bank,form.mine,notice);actions.append(save,button("返回",close));rebuild();
  }
  function ask({lib,body,actions,goHome,checkpoint,resume,grade,advance}){
    function drawQuestion(){
      body.replaceChildren();actions.replaceChildren();body.scrollTop=0;
      const selected=lib.next();if(!selected)return;
      const {q,options}=selected,source=q.source==="mine"?"我的題庫":"內建原創練習";
      const meta=el("div","quiz-meta");meta.append(el("b",null,subjects[q.subject]),el("span",null,q.topic+" · "+source));
      const prompt=el("p","quiz-prompt",q.prompt),optionsEl=el("div","quiz-options"),entry=el("form","quiz-answer");
      const feedback=el("div","quiz-feedback");feedback.hidden=true;feedback.setAttribute("role","status");
      const home=button("返回首頁",goHome,"quiz-home");
      let answered=false;
      function submit(answer,clicked){
        if(answered||!answer.trim())return;answered=true;
        const ok=lib.correct(q,answer);grade(ok);feedback.hidden=false;feedback.dataset.result=ok?"right":"wrong";
        feedback.append(el("strong",null,ok?"答對了":"這次答錯了"),el("span",null,"正確答案為 "+q.answers[0]+(q.why?"。"+q.why:"。")));
        const stored=lib.record(q,ok);
        const toggle=button("",()=>{
          const persisted=lib.bookmark(q,!lib.history.get(q.id)?.saved);
          label();if(!persisted)warn.hidden=false;
        },"quiz-secondary");
        function label(){
          const saved=!!lib.history.get(q.id)?.saved;
          toggle.disabled=q.source==="mine"&&!lib.own.some(item=>item.id===q.id);
          if(toggle.disabled){toggle.textContent="本題已在其他分頁刪除";return;}
          toggle.textContent=saved?"已收藏 · 移除":"收藏解析";
          toggle.setAttribute("aria-pressed",String(saved));
        }
        const warn=el("small",null,"本機無法儲存，紀錄僅保留至關閉本頁。");warn.hidden=stored;
        label();feedback.append(toggle,warn);
        for(const choice of optionsEl.querySelectorAll("button")){
          choice.disabled=true;if(lib.correct(q,choice.dataset.answer))choice.dataset.result="right";else if(choice===clicked)choice.dataset.result="wrong";
        }
        for(const control of entry.querySelectorAll("input,button"))control.disabled=true;
        const next=button(ok?(resume==="rewind"?"繼續倒帶":checkpoint==="rewind"?"進入通關題":"完成關卡"):"再答一題",ok?advance:()=>{
          drawQuestion();body.focus({preventScroll:true});
        });
        actions.replaceChildren(next,home);
        feedback.scrollIntoView({block:"nearest"});next.focus?.({preventScroll:true});
      }
      if(options.length){
        for(const [i,answer] of options.entries()){
          const choice=button("",()=>submit(answer,choice),"quiz-choice");choice.dataset.answer=answer;
          choice.append(el("b",null,String.fromCharCode(65+i)),el("span",null,answer));optionsEl.append(choice);
        }
      }else{
        const input=el("input");input.name="response";input.type="text";input.required=true;input.autocomplete="off";
        const submitBtn=el("button","quiz-secondary","提交答案");submitBtn.type="submit";
        const check=validation(entry);
        entry.append(field("你的答案（依題目單位作答）",input),check.message,submitBtn);
        entry.onsubmit=e=>{
          e.preventDefault();
          if(!EchoQuiz.hasAnswer(input.value))return check.fail(input,"請先輸入答案。");
          check.clear();submit(input.value);
        };
      }
      body.append(meta,prompt);
      if(q.diagram){
        const figure=el("figure","quiz-diagram"),img=el("img");img.src=q.diagram;img.alt=q.prompt==="依附圖作答。"?"自選題目圖片":q.prompt;
        figure.append(img);body.append(figure);
      }
      const paused=el("span","quiz-paused","第 "+(checkpoint==="finish"?2:1)+" / 2 題 · 時間已暫停");
      body.append(options.length?optionsEl:entry,feedback);
      actions.append(paused,home);
    }
    drawQuestion();
  }
  globalThis.EchoQuizUI={settings,ask};
})();
