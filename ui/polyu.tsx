import {useLayoutEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {HugeiconsIcon as Icon} from '@hugeicons/react'
import {ArrowLeft01Icon, Camera01Icon, Cancel01Icon, DroneIcon, Location01Icon, MapsIcon,
  MaximizeScreenIcon, UserIcon, ViewIcon, ArrowUp01Icon, ArrowDown01Icon} from '@hugeicons/core-free-icons'
import {GlassCard} from './liquid-glass/glass-card'
import {GlassButton} from './liquid-glass/glass-button'
import {GlassTabs} from './liquid-glass/glass-tabs'

interface Place {code:string;name:string;en:string;x:number;z:number}
interface State {mode:string;hour:number;loading:boolean;code:string;message:string;error:boolean;hideUI:boolean}
interface Driver {
  mode(id:string):void; jump(code:string):void; overview(map:HTMLCanvasElement|null):void
  time(h:number):void; stop():void; lift(dir:number):void; pressPhoto():void; fullView():void
}
interface Options {
  sites:Place[];hour:number;close():void;launch():void
  open(ui:{sky:HTMLCanvasElement;canvas:HTMLCanvasElement;mini:HTMLCanvasElement;pad:HTMLElement
    notify:(s:Partial<State>)=>void;closeMap():void;showMap():void},options:Options):Driver
}
const modes=[
  {value:"fly",label:"航拍",icon:<Icon icon={DroneIcon}/>},
  {value:"first",label:"步行",icon:<Icon icon={ViewIcon}/>},
  {value:"third",label:"奶龍",icon:<Icon icon={UserIcon}/>},
  {value:"look",label:"定點",icon:<Icon icon={Location01Icon}/>}
]
const hours=[6,12,18,21].map((h,i)=>({value:String(h),label:['晨光','日間','黃昏','夜景'][i],'aria-label':h+' 時'}))
function Walk({options:o}:{options:Options}){
  const mini=useRef<HTMLCanvasElement>(null),world=useRef<HTMLCanvasElement>(null),sky=useRef<HTMLCanvasElement>(null)
  const driver=useRef<Driver|null>(null),pad=useRef<HTMLElement>(null),big=useRef<HTMLCanvasElement>(null)
  const [s,set]=useState<State>({mode:"fly",hour:o.hour,loading:true,code:"V",message:"",error:false,hideUI:false})
  const [show,setShow]=useState(false)
  const active=o.sites.find(a=>a.code===s.code) || o.sites[0]
  const jump=(id:string)=>{driver.current?.jump(id);setShow(false);world.current?.focus()}
  useLayoutEffect(()=>{
    const d=driver.current=o.open({canvas:world.current!,sky:sky.current!,pad:pad.current!,mini:mini.current!,
      notify:patch=>set(v=>({...v,...patch})),showMap:()=>setShow(true),closeMap:()=>setShow(false)},o)
    world.current!.focus()
    return ()=>d.stop()
  },[o])
  useLayoutEffect(()=>{driver.current?.overview(big.current);if(!show)world.current?.focus()},[show])
  useLayoutEffect(()=>{
    if(!s.message)return
    const id=setTimeout(()=>set(v=>({...v,message:""})),2700)
    return ()=>clearTimeout(id)
  },[s.message])
  return <div className="poly-screen dark" data-mode={s.mode} data-clean={s.hideUI}>
    <canvas ref={sky} className="poly-layer" aria-hidden/>
    <canvas ref={world} className="poly-layer poly-world" tabIndex={0} aria-label="理大主校園 3D 場景，拖曳環顧，WASD 移動"/>
    <div hidden={s.hideUI||show} className="poly-controls">
      <div className="poly-top">
        <GlassButton aria-label="返回選關" title="返回選關" size="lg" icon={<Icon icon={ArrowLeft01Icon}/>} onClick={o.close}>選關</GlassButton>
        <GlassCard className="poly-hours rounded-full" tint={.36}>
          <GlassTabs options={hours} aria-label="漫遊時段" value={String(s.hour)}
            onValueChange={value=>driver.current?.time(Number(value))}/>
        </GlassCard>
        <div className="poly-actions">
          <GlassButton aria-label="下載無介面相片" title="拍照 P" onClick={()=>driver.current?.pressPhoto()}><Icon icon={Camera01Icon}/></GlassButton>
          <GlassButton aria-label="隱藏介面" title="隱藏介面 H" onClick={()=>driver.current?.fullView()}><Icon icon={MaximizeScreenIcon}/></GlassButton>
        </div>
      </div>
      <div className="poly-place">
        <span>POLYU　360°　 /　{String(s.hour).padStart(2,"0")}:00</span>
        <h1>{s.mode==='fly'?'紅磡主校園':active.name}</h1>
        <p>{s.mode==='fly'?'The Hong Kong Polytechnic University':active.en}</p>
      </div>
      <div className="poly-foot">
        <button className="poly-map" aria-label="開啟全校地圖與地標" onClick={()=>setShow(true)}>
          <canvas width={246} height={246} ref={mini}/><b>Ｎ</b>
          <span><Icon icon={MapsIcon}/>地標</span>
        </button>
        <GlassCard className="poly-modes rounded-[30px]" tint={.32}>
          <GlassTabs options={modes} aria-label="探索視角" value={s.mode}
            onValueChange={value=>{driver.current?.mode(value);world.current?.focus()}}/>
          <div className="poly-keys">拖曳環顧　WASD 移動　{s.mode==='fly'?'Q / E 升降':'Shift 加速'}　M 地圖</div>
        </GlassCard>
        <GlassButton className="poly-mission" onClick={o.launch} size="lg">挑戰第 11 關</GlassButton>
      </div>
      <div className="poly-stick"><i ref={pad}/></div>
      {s.mode==="fly"&&<div className="poly-height">
        {[1,-1].map(dir=><GlassButton key={dir} pull={false} aria-label={dir===1?'升高':'下降'}
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);driver.current?.lift(dir)}}
          onLostPointerCapture={()=>driver.current?.lift(0)} onPointerUp={()=>driver.current?.lift(0)}>
          <Icon icon={dir===1?ArrowUp01Icon:ArrowDown01Icon}/></GlassButton>)}
      </div>}
      <small className="poly-source">校園景觀模擬　·　<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></small>
    </div>
    {s.hideUI&&<button className="poly-resume" onClick={()=>driver.current?.fullView()}>顯示介面</button>}
    {show&&<section className="poly-atlas" aria-label="校園導覽">
      <GlassCard className="poly-guide rounded-[32px]" tint={.47}>
        <div className="poly-guide-title">
          <h2>校園地標 <em>{o.sites.length}</em></h2>
          <GlassButton onClick={()=>setShow(false)} aria-label="收起地圖" autoFocus><Icon icon={Cancel01Icon}/></GlassButton>
        </div>
        <div className="poly-detail">
          <div className="poly-locator">
            <div><canvas width={940} height={1610} ref={big}/>
            {o.sites.map((t,i)=><button key={t.code} aria-label={t.name} title={t.name} onClick={()=>jump(t.code)}
              style={{left:(257+t.x)/4.7+'%',top:(309+t.z)/8.05+'%'}}>{i+1}</button>)}</div>
          </div>
          <div className="poly-list">
            <button onClick={()=>{driver.current?.mode("fly");setShow(false)}}><Icon icon={DroneIcon}/><b>航拍全景</b></button>
            {o.sites.map((t,i)=><button key={t.code} aria-current={s.code===t.code} onClick={()=>jump(t.code)}>
              <em>{String(i+1).padStart(2,"0")}</em><span><b>{t.name}</b><small>{t.en}</small></span></button>)}
          </div>
        </div>
        <p>選擇地標到達觀景點，拖曳環顧。模型僅供遊戲探索，不作實地導航。</p>
      </GlassCard>
    </section>}
    {(s.loading||s.error)&&<div className="poly-load" role="status">
      <strong>POLYU 360°</strong>
      <span>{s.error?"場景未能啟動，請重新開啟":"正在準備紅磡校園…"}</span>
      <GlassButton onClick={o.close}>返回選關</GlassButton>
    </div>}
    {s.message&&<div role="status" className="poly-note">{s.message}</div>}
  </div>
}
export function showTour(host:HTMLDialogElement,options:Options){
  const root=createRoot(host)
  host.showModal()
  root.render(<Walk options={options}/>)
  return ()=>{root.unmount();host.close()}
}
