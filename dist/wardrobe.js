/* Local wardrobe. Only garment identifiers and a square texture ever leave this module.
   The mission recorder, leaderboard and bot API never receive this state. */
(()=>{
  "use strict";
  const key="echo-heist-outfits-v2",styles=["nailong","mint","courier"];
  const names=["叮叮車","紅帆船","洋紫荊","時間核心","蛋撻","沙漏"];
  const campus=["HKU","CUHK","HKUST","PolyU","CityUHK"];
  const swatches=[[0x114c3b,0xffcf67],[0x5f248a,0xffc941],[0x133971,0xffce52],[0xa41637,0xffeaea],[0x292334,0xff388c]];
  const coords=[[260,255],[763,255],[1266,255],[260,759],[762,759],[1266,759]];
  const defaultBadge=[5,0,1,4,2,3,1,5];
  const number=i=>String(i).padStart(2,"0");
  let legacy=null;
  try{legacy=localStorage.getItem("echo-heist-avatar-v1")}catch{}
  function initial(i){
    const mark=i<8?defaultBadge[i]:"school";
    return {id:i>7?"mint":i===0?"courier":"nailong",front:mark,back:i>7?"number":mark,
      size:90,team:i>7,custom:"",remember:false};
  }
  function clean(i,v){
    const s=initial(i);
    if(styles.includes(v?.id))s.id=v.id;
    if(typeof v?.custom==="string"&&v.custom.length<600000&&/^data:image\/(webp|png);base64,[a-zA-Z\d+/=]+$/.test(v.custom)){
      s.custom=v.custom;s.remember=!!v.remember;
    }
    for(const k of ["front","back"]){
      const x=v?.[k];
      if(["none","number"].includes(x)||Number.isInteger(x)&&x>=0&&x<6||x==="school"&&i>=8||
          x==="custom"&&s.custom)s[k]=x;
    }
    if(Number.isFinite(v?.size))s.size=Math.min(110,Math.max(55,v.size));
    if(i>=8&&typeof v?.team==="boolean")s.team=v.team;
    return s;
  }
  let all=Array.from({length:13},(_,i)=>({...initial(i),...(styles.includes(legacy)?{id:legacy}:{})}));
  // Opt-in pictures and the references to them share one transaction. Never
  // persist a file, EXIF data, or a temporary picture. A local-only fallback
  // retains the previous format on browsers that deny IndexedDB (file URLs).
  function restore(saved){
    if(saved?.fits?.length===13)all=saved.fits.map((v,i)=>clean(i,{...v,custom:saved.images?.[v?.custom]}));
  }
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key));restore(saved)}catch{}
  let database,storage;
  try{storage=globalThis.indexedDB}catch{}
  async function connect(){
    if(database)return database;
    return new Promise((resolve,reject)=>{
      const req=storage.open("echo-heist-wardrobe",1);
      const timer=setTimeout(()=>reject(Error("Storage unavailable")),1800);
      req.onupgradeneeded=()=>req.result.createObjectStore("outfits");
      req.onerror=req.onblocked=()=>{clearTimeout(timer);reject(Error("Storage blocked"))};
      req.onsuccess=()=>{
        clearTimeout(timer);
        database=req.result;
        database.onversionchange=()=>{database.close();database=null};
        resolve(database);
      };
    });
  }
  async function transaction(value){
    const db=await connect();
    return new Promise((resolve,reject)=>{
      const t=db.transaction("outfits",value?"readwrite":"readonly");
      const records=t.objectStore("outfits");
      const req=value?records.put(value,"current"):records.get("current");
      t.oncomplete=()=>resolve(req.result);
      t.onabort=t.onerror=()=>reject(t.error);
    });
  }
  const local=value=>{
    try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
  };
  async function persist(value){
    try{
      await transaction(value);
      // Keep only the marker locally. Old opt-in images disappear on migration.
      return local({database:true});
    }catch{return local(value)}
  }
  const ready=(async()=>{
    if(!storage)return;
    if(saved?.database){
      try{restore(await transaction())}catch{}
    }else if(saved?.images?.length&&saved.fits?.length===13){
      await save(all);
    }
    saved=null;
  })();
  function get(i){return {...all[i]}}
  function save(values){
    all=all.map((s,i)=>clean(i,values[i]||s));
    const images=[],fits=all.map(s=>{
      const v={...s,custom:-1};
      if(s.remember&&s.custom){
        if(!images.includes(s.custom))images.push(s.custom);
        v.custom=images.indexOf(s.custom);
      }
      return v;
    });
    const value={fits,images};
    return storage?persist(value):local(value);
  }
  function palette(s,i){
    const school=s.team&&swatches[i-8];
    const [main,trim]=school||(s.id==="mint"?[0xb92434,0xffe8bb]:s.id==="courier"?[0x22314a,0x40f8fe]:[0x18386b,0xfff6da]);
    return {main,trim,cloth:s.id==="mint"?0xffefd8:main};
  }
  const images=new Map();
  function load(src){
    if(!src||typeof Image==="undefined")return null;
    if(!images.has(src)){
      const image=new Image();image.src=src;images.set(src,image);
    }
    return images.get(src);
  }
  const atlas=load("assets/patches.webp");
  const source=(s,mark)=>mark==="custom"?load(s.custom):Number.isInteger(mark)?atlas:null;
  function paint(c,s,mark,x,y,w,h,i){
    if(mark==="none")return;
    const img=source(s,mark);
    c.save();c.translate(x,y);c.scale(w/100,h/100);
    if(img?.naturalWidth){
      if(mark==="custom")c.drawImage(img,-50,-50,100,100);
      else{
        const [u,v]=coords[mark];c.beginPath();c.arc(0,0,50,0,2*Math.PI);c.clip();
        c.drawImage(img,u-227,v-227,454,454,-50,-50,100,100);
      }
    }else if(!img){
      // A campus monogram is deliberately separate from an official university seal.
      const text=mark==="school"?campus[i-8]||number(i):number(i);
      const size=mark==="school"?Math.min(40,146/text.length):78;
      c.textAlign="center";c.textBaseline="middle";c.font="900 "+size+"px Arial,sans-serif";
      c.fillStyle="#fff7d6";c.strokeStyle="#132034";c.lineWidth=5;
      if(mark==="school"){
        c.beginPath();c.arc(0,0,46,0,2*Math.PI);c.fill();
        c.lineWidth=4;c.stroke();c.fillStyle="#122338";
      }else c.strokeText(text,0,3,98);
      c.fillText(text,0,3,mark==="school"?84:98);
    }
    c.restore();
  }
  function thumbnail(canvas,s,mark,i){
    const img=source(s,mark),c=canvas.getContext("2d");
    const draw=()=>{c.clearRect(0,0,96,96);paint(c,s,mark,48,48,94,94,i)};
    draw();
    if(img&&!img.complete)img.addEventListener("load",draw,{once:true});
    return ()=>img?.removeEventListener("load",draw);
  }
  async function upload(file){
    if(file.size>5*1024*1024)throw Error("圖片上限為 5 MB。");
    const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const check=(i,...v)=>v.every((n,j)=>bytes[i+j]===n);
    const mime=check(0,137,80,78,71,13,10,26,10)?"image/png":check(0,255,216,255)?"image/jpeg":
      check(0,82,73,70,70)&&check(8,87,69,66,80)?"image/webp":"";
    if(!mime)throw Error("請選擇 PNG、JPG 或 WebP 圖片。");
    const tmp=URL.createObjectURL(file.slice(0,file.size,mime));
    try{
      const image=new Image();image.src=tmp;
      await image.decode().catch(()=>{throw Error("圖片無法讀取，請換一張。")});
      const w=image.naturalWidth,h=image.naturalHeight;
      if(!w||!h||Math.max(w,h)>4096)throw Error("圖片長邊最多 4096 像素。");
      const scale=288/Math.max(w,h),ctx=DepotArt.surface(288,288);
      ctx.imageSmoothingQuality="high";ctx.drawImage(image,(288-w*scale)/2,(288-h*scale)/2,w*scale,h*scale);
      const url=ctx.canvas.toDataURL("image/webp",.92);
      await load(url).decode();
      return url;
    }finally{URL.revokeObjectURL(tmp)}
  }
  function release(){
    const keep=new Set(all.map(s=>s.custom));
    for(const src of images.keys())if(src.startsWith("data:")&&!keep.has(src))images.delete(src);
  }
  globalThis.EchoWardrobe={ready,get,save,initial,styles,names,campus,palette,paint,thumbnail,source,upload,release};
})();
