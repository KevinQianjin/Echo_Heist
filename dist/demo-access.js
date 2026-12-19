(() => {
  "use strict";
  const wrongPassword="密碼不正確或已過期，請輸入本小時的密碼。";
  const unavailable="暫時無法驗證密碼，請稍後再試。";
  const fileUnavailable="連線後才可驗證本小時的密碼，也可以選擇「在網站觀看」。";
  const siteOrigin=()=>document.documentElement.getAttribute("data-demo-site")||"";

  async function unlock(password,signal){
    let response;
    try{
      response=await fetch(siteOrigin()+"/api/demo/unlock",{method:"POST",cache:"no-store",credentials:"omit",signal,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
    }catch{throw new Error(siteOrigin()?fileUnavailable:unavailable);}
    if(response.status===401)throw new Error(wrongPassword);
    if(!response.ok)throw new Error(unavailable);
    return response.json();
  }

  function prompt(body,signal,onUnlock,onCancel,quiz,level){
    body.append(document.getElementById("demo-gate-template").content.cloneNode(true));
    const form=body.querySelector("form"),input=form.querySelector("input");
    const submit=form.querySelector('[type="submit"]'),error=form.querySelector("#demo-error");
    const select=form.querySelector("#demo-level");
    for(const {id,title} of [...EchoCampaign.levels,{id:0,title:"從第 1 關開始連播"}]){
      const option=document.createElement("option");
      option.value=String(id);option.textContent=id?"第 "+id+" 關 · "+title:title;
      option.selected=id===level;select.append(option);
    }
    if(siteOrigin()){
      form.querySelector("[data-owner-link]").href=siteOrigin()+"/demo/password";
      const updateLink=()=>form.querySelector("[data-online-demo]").href=siteOrigin()+"/?watch=bot&level="+select.value+(quiz?"&mode=polyu":"");
      select.onchange=updateLink;updateLink();
      form.querySelector("[data-file-note]").hidden=false;
    }
    form.querySelector("[data-cancel]").onclick=onCancel;
    input.oninput=()=>{input.removeAttribute("aria-invalid");error.textContent="";};
    signal.addEventListener("abort",()=>{input.value="";form.remove();},{once:true});
    form.onsubmit=async event=>{
      event.preventDefault();
      if(submit.disabled||signal.aborted)return;
      const password=input.value.trim();
      if(!password){
        error.textContent="請輸入本小時的示範密碼。";
        input.setAttribute("aria-invalid","true");input.focus();return;
      }
      const selected=Number(select.value);
      select.disabled=submit.disabled=true;submit.textContent="驗證中…";error.textContent="";input.removeAttribute("aria-invalid");
      try{
        const model=await unlock(password,signal);
        if(!model?.policies||!model?.answers||!model.policies[selected||1])throw new Error(unavailable);
        if(!signal.aborted)onUnlock(model,selected);
      }catch(failure){
        if(signal.aborted)return;
        const message=failure.message;
        error.textContent=message===wrongPassword||message===fileUnavailable?message:unavailable;
        if(message===wrongPassword){input.value="";input.setAttribute("aria-invalid","true");}
        input.focus();
      }finally{
        if(!signal.aborted){select.disabled=submit.disabled=false;submit.textContent="開始觀看";}
      }
    };
  }
  globalThis.EchoDemoAccess={prompt};
})();
