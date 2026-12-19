/* Built-in exercises are authored for this game. Personal questions stay in local storage. */
(() => {
  "use strict";
  const make=(id,subject,topic,prompt,answer,wrong,why)=>({id,subject,topic,prompt,answers:[answer],wrong,why,source:"practice"});
  const p=(n,...args)=>make("p"+n,"physics",...args),m=(n,...args)=>make("m"+n,"math",...args);
  const practice=[
    p(1,"動量與能量","2 kg 小車以 +3 m/s 行駛，與一輛以 −3 m/s 行駛的 1 kg 小車相撞後黏在一起。忽略外力衝量，損失了多少動能？","12 J",["1.5 J","4.5 J","13.5 J"],"動量守恆給出共同速度 +1 m/s。碰撞前動能 13.5 J，碰撞後 1.5 J，相差 12 J。"),
    p(2,"簡諧運動","質量 0.50 kg、彈簧常數 200 N/m 的無阻尼振子，振幅為 0.12 m。位移為 0.06 m 時，速率最接近哪一項？","2.08 m/s",["1.20 m/s","2.40 m/s","4.32 m/s"],"角頻率 √(k/m) = 20 rad/s。速率為 20√(0.12² − 0.06²)，約 2.08 m/s。"),
    p(3,"阻尼振動","同一彈簧振子每經一個週期，最大振幅變為上次的 80%。三個週期後，在轉折點的機械能約為初始值的多少？","26.2%",["51.2%","64.0%","32.8%"],"轉折點能量為 kA²/2。振幅比為 0.8³，能量比為 0.8⁶ ≈ 0.262。"),
    p(4,"剛體滾動","均勻實心圓柱從靜止開始，無滑動地滾下垂直落差 0.30 m。取 g = 9.8 m/s²，圓柱質心的末速最接近多少？","1.98 m/s",["2.42 m/s","1.40 m/s","3.92 m/s"],"圓柱的 I = mR²/2，且 ω = v/R。因此 mgh = 3mv²/4，解得 v = 1.98 m/s。"),
    p(5,"磁場中的運動","一個非相對論性帶電粒子垂直進入均勻磁場。若動能變為四倍而磁場不變，軌道半徑與迴旋週期如何改變？","半徑變兩倍，週期不變",["半徑變四倍，週期不變","半徑變兩倍，週期減半","半徑不變，週期變兩倍"],"動能變四倍使速率變兩倍。r = mv/(|q|B)，而 T = 2πm/(|q|B) 與速率無關。"),
    p(6,"RC 暫態","2.0 kΩ 電阻與 250 μF 的未充電電容串聯，接上理想直流電源。經過 1.0 s，電容電壓約為電源電壓的多少？","86.5%",["50.0%","63.2%","98.2%"],"時間常數 RC = 0.50 s。充電比例為 1 − exp(−t/RC) = 1 − exp(−2)。"),
    p(7,"電磁感應","50 匝線圈每匝面積 0.020 m²。垂直穿過線圈的均勻磁場在 0.40 s 內由 0.30 T 增至 1.10 T，平均感應電動勢的大小是多少？","2.0 V",["0.040 V","0.80 V","4.0 V"],"由法拉第定律，平均電動勢大小為 NAΔB/Δt = 50 × 0.020 × 0.80 / 0.40 = 2.0 V。"),
    p(8,"理想氣體","1.0 mol 單原子理想氣體等壓升溫 40 K，只有壓強體積功。取 R = 8.31 J/(mol·K)，吸收的熱量最接近多少？","831 J",["332 J","499 J","1163 J"],"等壓莫耳熱容為 5R/2。吸熱量 nCₚΔT = 1 × 2.5 × 8.31 × 40 = 831 J。"),
    p(9,"偏振","強度為 I₀ 的非偏振光依次通過兩片理想偏振片，其透光軸夾角為 60°。輸出強度是多少？","I₀/8",["I₀/4","I₀/2","3I₀/8"],"第一片透出 I₀/2，第二片依馬呂斯定律再乘 cos²60° = 1/4。"),
    p(10,"測量不確定度","以 v = s/t 求速率。s 和 t 的相對標準不確定度分別為 3% 和 4%，兩者獨立且誤差小。v 的相對標準不確定度約是多少？","5%",["1%","7%","12%"],"獨立變量在商中的相對方差相加。√(0.03² + 0.04²) = 0.05。"),
    p(11,"駐波","長 0.85 m 的理想空氣柱一端封閉、一端開放。忽略端部修正，聲速為 340 m/s，由低至高的第三個共振頻率是多少？","500 Hz",["300 Hz","400 Hz","600 Hz"],"基頻 v/(4L) = 100 Hz。只有奇數倍頻，所以前三個共振頻率為 100、300、500 Hz。"),
    p(12,"斜面摩擦","木塊沿傾角 30° 的斜面向下滑動，動摩擦因數為 0.20。取 g = 9.8 m/s²，其沿斜面的加速度最接近多少？","3.20 m/s²",["4.90 m/s²","6.60 m/s²","2.94 m/s²"],"沿斜面向下為正，加速度為 g(sin30° − 0.20 cos30°) ≈ 3.20 m/s²。"),
    m(1,"方向導數","令 f(x,y) = x²y + 3y。在 (1,2) 處沿向量 (3,4) 方向的單位方向導數是多少？","28/5",["28","4","7/5"],"梯度為 (2xy, x²+3)，在該點為 (4,4)。與單位向量 (3/5,4/5) 取內積得到 28/5。"),
    m(2,"廣義積分","求 ∫₀^∞ x exp(−2x) dx。","1/4",["1/2","1","2"],"分部積分取 u=x，dv=exp(−2x)dx。邊界項為零，剩下 (1/2)∫₀^∞exp(−2x)dx = 1/4。"),
    m(3,"特徵向量","矩陣 A 的兩行分別為 (4,1) 和 (1,4)。令 v 為列向量 (1,−1)ᵀ，則 A³v 等於多少？","27v",["3v","64v","125v"],"直接相乘得 Av = 3v，因此 A³v = 3³v。"),
    m(4,"微分方程","y′ + 2y = 6 且 y(0) = 1。求 y(ln 2)。","5/2",["2","7/4","11/4"],"通解為 y=3+Ce^(−2x)，初值給 C=−2。e^(−2 ln 2)=1/4，代入得 5/2。"),
    m(5,"條件概率","某批零件中 2% 有瑕疵。檢測會標出 95% 的瑕疵品，也會誤標 10% 的良品。已知某件被標出，它有瑕疵的概率約是多少？","16.2%",["95.0%","1.9%","83.8%"],"由貝氏定理，概率為 (0.02×0.95)/(0.02×0.95+0.98×0.10) ≈ 0.162。"),
    m(6,"冪級數","exp(x²) cos x 在 x=0 的麥克勞林展開中，x⁴ 的係數是多少？","1/24",["1/2","13/24","−1/24"],"乘開兩個級數，四次項係數為 1/2 − 1/2 + 1/24。"),
    m(7,"向量分析","沿單位圓逆時針走一圈，線積分 ∮ (−y dx + x dy) 是多少？","2π",["0","π","−2π"],"取 x=cos t，y=sin t，被積式化為 (sin²t+cos²t)dt。從 0 積至 2π 得 2π。"),
    m(8,"拉普拉斯變換","對 t ≥ 0，在 Re(s) > −3 時，t exp(−3t) 的拉普拉斯變換是哪一項？","1/(s+3)²",["1/(s−3)²","1/(s+3)","2/(s+3)³"],"t 的變換是 1/s²。時域乘上 exp(−3t)，對應將 s 替換為 s+3。"),
    m(9,"概率分布","元件壽命服從參數 λ = 0.05 min⁻¹ 的指數分布。已正常運作 20 min，再正常運作至少 10 min 的條件概率是多少？","exp(−0.5)",["exp(−1.5)","1 − exp(−0.5)","exp(−1)"],"指數分布具有無記憶性。條件存活概率等於再運作 10 min 的概率 exp(−0.05×10)。"),
    m(10,"約束最值","x、y 均為正數，且 x + 2y = 8。乘積 xy 的最大值是多少？","8",["4","12","16"],"令 x=8−2y，乘積為 8y−2y²。拋物線頂點在 y=2，這時 x=4，乘積為 8。"),
    m(11,"協方差","若 Var(X)=9、Var(Y)=4，求 Cov(X+Y, X−Y)。","5",["13","−5","無法由已知資料決定"],"展開後交叉協方差互相抵消，剩下 Var(X)−Var(Y)=5，無須假設獨立。"),
    m(12,"複數","設 i²=−1。求 (1+i)⁶。","−8i",["8i","−8","8"],"1+i 的模為 √2，幅角為 π/4。六次方的模為 8，幅角為 3π/2，故結果為 −8i。")
  ];
  const subjects={physics:"物理",math:"數學",mixed:"混合"};
  function cleanSettings(input={}){
    return {enabled:input.enabled===true,subject:Object.hasOwn(subjects,input.subject)?input.subject:"mixed",
      source:["practice","mine","all"].includes(input.source)?input.source:"practice",excluded:Array.isArray(input.excluded)?[...new Set(input.excluded.filter(id=>typeof id==="string"))]:[]};
  }
  function validDiagram(s){return typeof s==="string"&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(s);}
  function personal(items){
    return (Array.isArray(items)?items:[]).filter(q=>q&&typeof q.id==="string"&&q.id.startsWith("u-")&&["physics","math"].includes(q.subject)&&typeof q.prompt==="string"&&Array.isArray(q.answers)&&q.answers.length&&q.answers.every(a=>typeof a==="string"&&a.trim())).map(q=>({...q,wrong:[],source:"mine",diagram:validDiagram(q.diagram)?q.diagram:""}));
  }
  function normalize(s){return String(s).trim().normalize("NFC").replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/[−–]/g,"-").replace(/\s+/g,"");}
  function equivalent(a,b){
    const x=normalize(a),y=normalize(b);if(x===y)return true;
    const number=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?)([^\d.+-].*)?$/;
    const l=number.exec(x),r=number.exec(y);if(!l||!r||l[2]!==r[2])return false;
    const u=Number(l[1]),v=Number(r[1]);return Number.isFinite(u)&&Number.isFinite(v)&&Math.abs(u-v)<=Number.EPSILON*8*Math.max(Math.abs(u),Math.abs(v),Number.MIN_VALUE);
  }
  function shuffle(items,rand){
    const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
  }
  const hasAnswer=value=>/[^\s,，、;；|]/u.test(value);
  function readHistory(data){
    const history=new Map();
    for(const row of Array.isArray(data)?data:[]){
      if(!Array.isArray(row))continue;
      const [id,right,total,saved]=row;
      if(typeof id==="string"&&Number.isSafeInteger(right)&&right>=0&&Number.isSafeInteger(total)&&right<=total)
        history.set(id,{right,total,saved:saved===true});
    }
    return history;
  }
  class Library {
    constructor(storage,rand=Math.random){
      this.storage=storage;this.rand=rand;this.key="echo-heist-polyu-v1";
      const data=this.read()||{};
      this.settings=cleanSettings(data.settings||{});
      this.own=personal(data.own);
      this.history=readHistory(data.history);
      this.edits=new Map();this.historyChanges=new Set();this.settingsChanged=false;
      this.remaining=[];this.poolKey="";this.previous=null;
    }
    read(){
      try{return JSON.parse(this.storage?.getItem(this.key)||"{}")||{};}catch{return null;}
    }
    entries(settings=this.settings){
      return [...practice,...this.own].filter(q=>(settings.source==="all"||settings.source===q.source)&&(settings.subject==="mixed"||settings.subject===q.subject));
    }
    pool(settings=this.settings){return this.entries(settings).filter(q=>!settings.excluded.includes(q.id));}
    // Merge only intentional local changes onto the latest bank. An old tab
    // recording an answer must never put a deleted question back into storage.
    sync(){
      if(!this.storage)return;
      const data=this.read();if(!data)return null;
      const bank=new Map(personal(data.own).map(q=>[q.id,q]));
      for(const [id,change] of this.edits){
        if(change==="delete")bank.delete(id);
        else if(change==="add"||bank.has(id))bank.set(id,this.own.find(q=>q.id===id));
      }
      this.own=[...bank.values()];
      const history=readHistory(data.history);
      for(const id of this.historyChanges){
        history.delete(id);
        if(this.history.has(id))history.set(id,this.history.get(id));
      }
      for(const id of history.keys())if(id.startsWith("u-")&&!bank.has(id))history.delete(id);
      this.history=history;
      // Keep the mode of an ongoing run separate from another tab's settings.
      this.settings=this.usable(this.settings);
      return this.usable(cleanSettings(data.settings||{}));
    }
    usable(settings){
      const ids=new Set(this.own.map(q=>q.id));
      const next={...settings,excluded:settings.excluded.filter(id=>!id.startsWith("u-")||ids.has(id))};
      if(next.enabled&&!this.pool(next).length)return {...next,source:"practice",excluded:[]};
      return next;
    }
    persist(){
      if(!this.storage)return false;
      try{
        const latest=this.sync();if(!latest)return false;
        const settings=this.settingsChanged?this.settings:latest;
        this.storage.setItem(this.key,JSON.stringify({settings,own:this.own,history:Array.from(this.history,([id,h])=>[id,h.right,h.total,h.saved])}));
        this.edits.clear();this.historyChanges.clear();this.settingsChanged=false;
        return true;
      }catch{return false;}
    }
    configure(input){
      this.sync();
      const next=cleanSettings(input);if(next.enabled&&!this.pool(next).length)return false;
      this.settings=next;this.settingsChanged=true;this.persist();return true;
    }
    add(subject,prompt,answers,why="",diagram="",id=null){
      if(!["physics","math"].includes(subject))return null;
      const accepted=[...new Set(answers.map(s=>s.trim()).filter(hasAnswer))];if(!prompt.trim()||!accepted.length)return null;
      const index=this.own.findIndex(q=>q.id===id);
      if(id!==null&&index<0)return null;
      const item={id:id??("u-"+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2))),source:"mine",subject,topic:"自選題",prompt:prompt.trim(),answers:accepted,wrong:[],why:why.trim(),diagram:validDiagram(diagram)?diagram:""};
      if(index<0)this.own.push(item);else this.own[index]=item;
      if(this.edits.get(item.id)!=="add")this.edits.set(item.id,index<0?"add":"edit");
      this.settings=this.usable(this.settings);
      return item;
    }
    remove(id){
      const index=this.own.findIndex(q=>q.id===id);
      if(index<0)return false;
      this.own.splice(index,1);this.history.delete(id);this.historyChanges.delete(id);
      this.edits.set(id,"delete");this.settings=this.usable(this.settings);
      this.remaining=this.remaining.filter(key=>key!==id);
      if(this.previous===id)this.previous=null;
      return true;
    }
    next(){
      this.sync();
      const pool=this.pool(),key=pool.map(q=>q.id).join("|");if(!pool.length)return null;
      if(key!==this.poolKey||!this.remaining.length){
        this.poolKey=key;this.remaining=shuffle(pool.map(q=>q.id),this.rand);
        const n=this.remaining.length;
        if(n>1&&this.remaining[n-1]===this.previous)[this.remaining[0],this.remaining[n-1]]=[this.remaining[n-1],this.remaining[0]];
      }
      this.previous=this.remaining.pop();const q=pool.find(item=>item.id===this.previous);
      return {q,options:q.wrong.length?shuffle([q.answers[0],...q.wrong],this.rand):[]};
    }
    record(q,correct){
      this.sync();this.historyChanges.add(q.id);
      const h=this.history.get(q.id)||{right:0,total:0,saved:false};
      this.history.delete(q.id);
      this.history.set(q.id,{right:h.right+Number(correct),total:h.total+1,saved:h.saved||!correct});
      return this.persist();
    }
    bookmark(q,saved){
      this.sync();this.historyChanges.add(q.id);
      const h=this.history.get(q.id)||{right:0,total:0};
      this.history.set(q.id,{...h,saved});return this.persist();
    }
    progress(subject){
      let right=0,total=0;
      for(const q of [...practice,...this.own])if(q.subject===subject){
        const h=this.history.get(q.id);
        if(h){right+=h.right;total+=h.total;}
      }
      return {right,total,percent:total?Math.round(100*right/total):null};
    }
    review(savedOnly=true){
      const bank=new Map([...practice,...this.own].map(q=>[q.id,q]));
      return [...this.history].reverse().filter(([id,h])=>bank.has(id)&&
        (savedOnly?h.saved:h.total>0)).map(([id,h])=>({q:bank.get(id),...h}));
    }
    correct(q,answer){return q.answers.some(v=>equivalent(answer,v));}
  }
  globalThis.EchoQuiz={Library,subjects,practice,hasAnswer};
})();
