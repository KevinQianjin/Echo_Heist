import {useLayoutEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {GlassButton} from './liquid-glass/glass-button'
import {GlassTabs} from './liquid-glass/glass-tabs'
import {GlassCard} from './liquid-glass/glass-card'

type Patch = number | 'school' | 'custom' | 'none' | 'number'
type Fit = {id:string,front:Patch,back:Patch,size:number,team:boolean,custom:string,remember:boolean}
type Motion = {yaw:number,action:string,burst:number}
type Data = {level:number,places:string[],styles:Record<string,string>,fits:Fit[],pending:boolean}
declare const EchoWardrobe:{
  get(id:number):Fit, initial(id:number):Fit, names:string[], campus:string[],
  studio(canvas:HTMLCanvasElement,id:number,s:Fit,state:Motion):()=>void,
  thumbnail(canvas:HTMLCanvasElement,s:Fit,p:Patch,id:number):()=>void,
  upload(file:File):Promise<string>, release():void
}
const api=EchoWardrobe
const tabs = (values:string[],labels:string[])=>values.map((value,i)=>({value,label:labels[i]}))
const actions=tabs(['idle','walk','back','slide','aim'],['站立','前進','後退','側移','持槍'])
const sides=tabs(['both','front','back'],['兩面','左胸','背後'])
const button={material:'tinted' as const, tint:.38,size:'sm' as const}
const digits=(id:number)=>String(id).padStart(2,'0')

function Icon({fit,patch,level}:{fit:Fit,patch:Patch,level:number}){
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>api.thumbnail(ref.current!,fit,patch,level),[patch,fit.custom,level])
  return <canvas ref={ref} width="96" height="96" aria-hidden />
}

function Wardrobe({data}:{data:Data}){
  const [level,choose]=useState(data.level)
  const [s,set]=useState(data.fits[level])
  const [side,place]=useState(level>7?'back':'both')
  const [action,move]=useState('idle')
  const [notice,note]=useState('')
  const [undo,backup]=useState<Fit[]|null>(null)
  const canvas=useRef<HTMLCanvasElement>(null),file=useRef<HTMLInputElement>(null)
  const preview=useRef({yaw:-.38,action,burst:-Infinity}),drag=useRef<number|null>(null),job=useRef(0)
  const campus=level>=8
  const pick=(patch:Patch)=>side==='both'?s.front===patch&&s.back===patch:side==='front'?s.front===patch:s.back===patch
  function update(part:Partial<Fit>){
    const next={...data.fits[level],...part}
    data.fits[level]=next;set(next);note('')
  }
  function turn(yaw:number){preview.current.yaw=yaw}
  function show(action:string){
    move(action);preview.current.action=action;preview.current.burst=-Infinity
    if(action==='aim')turn(1.17)
    else if(action==='inspect')turn(-1.25)
    else if(action==='walk'||action==='back')turn(.89)
    else turn(0)
  }
  function patch(mark:Patch,changes:Partial<Fit>={}){
    if(action==='inspect')show('idle')
    update({...changes,...(side!=='back'?{front:mark}:{}),...(side!=='front'?{back:mark}:{})})
    if(side!=='front')turn(Math.PI)
    else turn(-.16)
  }
  useLayoutEffect(()=>api.studio(canvas.current!,level,s,preview.current),[level,s.id,s.front,s.back,s.custom,s.size,s.team])
  useLayoutEffect(()=>()=>{job.current++;data.pending=false},[])
  function switchStage(i:number){
    show('idle');choose(i);set(data.fits[i]);place(i>=8?'back':'both');note('');turn(-.35)
    ++job.current;data.pending=false
  }
  async function load(image:File){
    const ticket=++job.current
    data.pending=true;note('正在本機讀取圖片…')
    try{
      const url=await api.upload(image)
      if(ticket===job.current){patch('custom',{custom:url});note('已套用圖片。勾選下方選項可在本機保留。')}
    }catch(e){if(ticket===job.current)note((e as Error).message)}
    finally{if(ticket===job.current)data.pending=false}
  }
  function copy(){
    backup(data.fits.slice(0,8))
    for(let i=0;i<8;i++){
      const v={...s,team:false}
      if(v.front==='school')v.front='number'
      if(v.back==='school')v.back='number'
      if(v.front!=='custom'&&v.back!=='custom'){
        v.custom=data.fits[i].custom;v.remember=data.fits[i].remember
      }
      data.fits[i]=v
    }
    set(data.fits[level]);note('已套用至特工學院及城市七關。')
  }
  return <div className="wd-layout dark">
    <GlassCard className="wd-model" material="tinted" tint={.32} blur={4}>
      <div className="wd-top"><strong>{action==='inspect'?'泡泡發射器':data.styles[s.id]}</strong><span>{action==='aim'||action==='inspect'?'白鯨 • 03':campus?api.campus[level-8]:'ECHO • '+digits(level)}</span></div>
      <canvas ref={canvas} className="wd-canvas" aria-label={action==='inspect'?'白鯨泡泡槍，左右拖曳或按方向鍵旋轉':'奶龍 3D 試穿，左右拖曳或按方向鍵轉身'} tabIndex={0}
        onPointerDown={e=>{drag.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
        onPointerMove={e=>{if(drag.current!==null){preview.current.yaw+=(e.clientX-drag.current)*.019;drag.current=e.clientX}}}
        onKeyDown={e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();preview.current.yaw+=e.key==='ArrowRight'?.22:-.22}}}
        onLostPointerCapture={()=>drag.current=null}/>
      <div className="wd-rotate">
        {action==='aim'||action==='inspect'?<>
          <GlassButton {...button} onClick={()=>show(action==='aim'?'inspect':'aim')}>{action==='aim'?'近看白鯨':'返回持槍'}</GlassButton>
          <small>拖曳旋轉</small>
          <GlassButton {...button} onClick={()=>{preview.current.burst=performance.now()}}>試射三發</GlassButton>
        </>:<>
          <GlassButton {...button} onClick={()=>turn(0)}>正面</GlassButton>
          <GlassButton {...button} aria-pressed={action==='signature'} onClick={()=>show(action==='signature'?'idle':'signature')}>
            {action==='signature'?'收起動作':s.id==='mint'?'壓帽揮手':s.id==='courier'?'輕碰耳機':'扶正水手帽'}
          </GlassButton>
          <GlassButton {...button} onClick={()=>turn(Math.PI)}>背面</GlassButton>
        </>}
      </div>
      <GlassTabs aria-label="預覽動作" value={action==='inspect'?'aim':action==='signature'?'idle':action} size="md" options={actions} onValueChange={show}/>
    </GlassCard>
    <div className="wd-options">
      <div className="wd-line"><label htmlFor="wd-level">試穿關卡</label>
      <select id="wd-level" value={level} onChange={e=>switchStage(Number(e.target.value))}>
        {data.places.map((title,id)=><option value={id} key={id}>{digits(id)}　{title}</option>)}
      </select></div>
      <GlassTabs aria-label="服裝" value={s.id} options={tabs(Object.keys(data.styles),Object.values(data.styles))}
        size="lg" highlightClassName="bg-cyan-100/20" onValueChange={id=>{if(action==='inspect')show('idle');update({id})}}/>
      {campus&&<div className="wd-line">
        <label><input type="checkbox" checked={s.team} onChange={e=>update({team:e.target.checked})}/> 校園配色</label>
        <GlassButton {...button} aria-pressed={s.front==='school'} onClick={()=>{if(action==='inspect')show('idle');update({front:'school',team:true});place('back');turn(-.12)}}>左胸校名章</GlassButton>
      </div>}
      <div className="wd-line"><b>圖章位置</b><GlassTabs aria-label="圖章位置" value={side} size="md" options={sides}
        onValueChange={v=>{if(action==='inspect')show('idle');place(v);turn(v==='back'?Math.PI:-.1)}}/></div>
      <div className="wd-grid">
        {api.names.map((name,i)=><GlassButton {...button} className="wd-patch" key={i} aria-label={name}
            aria-pressed={pick(i)} onClick={()=>patch(i)}>
          <Icon fit={s} patch={i} level={level}/><span>{name}</span>
        </GlassButton>)}
      </div>
      <div className="wd-tools">
        <GlassButton {...button} aria-pressed={pick('number')} onClick={()=>patch('number')}>編號 {digits(level)}</GlassButton>
        <GlassButton {...button} aria-pressed={pick('none')} onClick={()=>patch('none')}>無章</GlassButton>
        <GlassButton {...button} id="wd-upload" onClick={()=>file.current?.click()}>＋ 自選圖片</GlassButton>
        <input hidden type="file" ref={file} accept="image/png,image/jpeg,image/webp" onChange={e=>{
          const image=e.target.files?.[0];e.target.value='';if(image)void load(image)
        }}/>
      </div>
      {s.custom&&<div className="wd-line wd-personal">
        <GlassButton {...button} aria-pressed={pick('custom')} onClick={()=>patch('custom')}><Icon fit={s} patch="custom" level={level}/>我的圖</GlassButton>
        <label><input type="checkbox" checked={s.remember} onChange={e=>update({remember:e.target.checked})}/> 留在此裝置</label>
        <GlassButton {...button} onClick={()=>{update({custom:'',front:s.front==='custom'?'none':s.front,back:s.back==='custom'?'none':s.back,remember:false});note('已移除本關的圖片。')}}>移除</GlassButton>
      </div>}
      <div className="wd-line"><label htmlFor="wd-scale">圖章大小</label>
        <input id="wd-scale" type="range" value={s.size} onChange={e=>update({size:+e.target.value})} min={55} max={110} step={5}/>
        <output>{s.size}%</output></div>
      <small role="status">{notice||'PNG、JPG 或 WebP，最大 5 MB。圖片只在本機使用。'}</small>
      <div className="wd-tools">
        <GlassButton {...button} onClick={copy}>套用至 00–07</GlassButton>
        {undo&&<GlassButton {...button} onClick={()=>{data.fits.splice(0,8,...undo);backup(null);set(data.fits[level]);note('已復原整批套用。')}}>復原</GlassButton>}
        <GlassButton {...button} onClick={()=>{++job.current;data.pending=false;update(api.initial(level));turn(-.38)}}>還原本關</GlassButton>
      </div>
    </div>
  </div>
}

export function mountWardrobe(host:HTMLElement,level:number,places:string[],styles:Record<string,string>,link?:string){
  const root=createRoot(host)
  const data={level,places,styles,fits:places.map((_,i)=>api.get(i)),pending:false}
  if(link&&styles[link])data.fits[level].id=link
  flushSync(()=>root.render(<Wardrobe data={data}/>))
  return {data,close:()=>{root.unmount();api.release()}}
}
