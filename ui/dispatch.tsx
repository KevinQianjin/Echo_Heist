// The simulation owns progress, clocks and inputs.
import {useLayoutEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {HugeiconsIcon as Icon} from '@hugeicons/react'
import {
  ArrowDown01Icon, Award01Icon, BookOpen01Icon, ChartColumnIcon, GameController01Icon,
  HelpCircleIcon, MaximizeScreenIcon, Medal01Icon, MinimizeScreenIcon, Mortarboard01Icon,
  PlayCircleIcon, Robot01Icon, VolumeHighIcon, VolumeMute01Icon,
  Building03Icon, UniversityIcon, SunriseIcon, Sun03Icon, SunsetIcon, Moon02Icon,
} from '@hugeicons/core-free-icons'
import {GlassButton} from './liquid-glass/glass-button'
import {GlassButtonGroup, GlassButtonGroupItem as Item, GlassButtonGroupSeparator as Divider} from './liquid-glass/glass-button-group'
import {GlassTabs} from './liquid-glass/glass-tabs'
import {GlassActionButton} from './liquid-glass/glass-action-button'
import {GlassCard} from './liquid-glass/glass-card'

type Mission = {
  id: number, title: string, district: string, english: string, short: string, difficulty: number,
  medal?: string, best?: string, position: [number,number], hour: number | null
}
type View = {
  missions: Mission[], selected: number, completed: number, polyu: boolean, subject: string,
  avatar: string, revision:number, character: string, sound: boolean, muted: boolean, audio: boolean, fullscreen: boolean,
  standalone: boolean, practice: boolean, visited: boolean
}
type Actions = {
  choose(id: number): void, launch(id: number): boolean, selectMode(polyu: boolean): void,
  hour(hour: number): void, chapter(campus: boolean): void, tour(): void,
  map(canvas: HTMLCanvasElement, route: SVGPathElement, dash: SVGPathElement, campus: boolean): void,
  portrait(canvas: HTMLCanvasElement, id: string,level:number): void,
  settings(): void, cast(): void, sound(): void, help(): void, screen(): void, academy(): void,
  demo(): void, medals(): void, ranks(): void, trailer(): void, practice(): void,
}
type Props = {view: View, actions: Actions}
const art = [
  'assets/station-1.webp', 'assets/station-2.webp', 'assets/station-3.webp', 'assets/station-4.webp',
  'assets/station-5.webp', 'assets/station-6.webp', 'assets/station-7.webp',
  'assets/station-8.webp', 'assets/station-9.webp', 'assets/station-10.webp',
  'assets/station-11.webp', 'assets/station-12.webp',
]
const modes = [{value:'normal', label:'普通模式'}, {value:'polyu', label:'PolyU'}] as const
const landmarks = ['assets/landmark-8.webp','assets/landmark-9.webp','assets/landmark-10.webp','assets/landmark-11.webp','assets/landmark-12.webp']
// Each school keeps its original key lighting until a time is selected.
const campusArt:Record<number,string[]> = {
  6: ['assets/campus-8-6.webp',art[8],'assets/campus-10-6.webp','assets/campus-11-6.webp','assets/campus-12-6.webp'],
  12:['assets/campus-8-12.webp','assets/campus-9-12.webp',art[9],'assets/campus-11-12.webp','assets/campus-12-12.webp'],
  18:[art[7],'assets/campus-9-18.webp','assets/campus-10-18.webp',art[10],'assets/campus-12-18.webp'],
  21:['assets/campus-8-21.webp','assets/campus-9-21.webp','assets/campus-10-21.webp','assets/campus-11-21.webp',art[11]],
}
const cover=(m:Mission)=>m.hour?campusArt[m.hour][m.id-8]:art[m.id-1]
const times = [
  {value:'6', label:'清晨', icon:<Icon icon={SunriseIcon}/>, 'aria-label':'清晨 06:00'},
  {value:'12',label:'日間', icon:<Icon icon={Sun03Icon}/>, 'aria-label':'日間 12:00'},
  {value:'18',label:'黃昏', icon:<Icon icon={SunsetIcon}/>, 'aria-label':'黃昏 18:00'},
  {value:'21',label:'夜晚', icon:<Icon icon={Moon02Icon}/>, 'aria-label':'夜晚 21:00'},
]
const number = (id: number) => String(id).padStart(2, '0')
const reveal = (image: HTMLImageElement | null) => {
  if (image?.complete && image.naturalWidth) image.dataset.ready = 'true'
}

function Portrait({view, actions}: Props) {
  const portrait = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (portrait.current) actions.portrait(portrait.current, view.avatar,view.selected)
  }, [actions, view.avatar,view.selected,view.revision])
  return <canvas className="eh-avatar" aria-hidden ref={portrait}><img src="assets/trailer-hero.webp" alt="" /></canvas>
}

function Tools({view, actions}: Props) {
  const speaker = !view.audio ? '此瀏覽器未支援遊戲音訊' : view.muted ? '解除靜音' : view.sound ? '全部靜音' : '開啟音樂與音效'
  const toggle = view.audio && (view.sound || view.muted)
  const screen = view.fullscreen ? '離開全螢幕' : '全螢幕'
  return <>
    <div className="eh-brand">
      <img src={document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href} alt="" />
      <span>ECHO HEIST</span><b>迴聲劫案</b>
    </div>
    <div className="eh-modes">
      <GlassCard className="rounded-full" tint={.32}>
        <GlassTabs aria-label="遊戲模式" options={modes} size="lg" highlightClassName="bg-cyan-100/20"
          value={view.polyu ? 'polyu' : 'normal'} onValueChange={m => actions.selectMode(m === 'polyu')} />
      </GlassCard>
      <GlassButton id="dispatch-quiz" className="eh-book" size="lg" tint={.30}
        aria-label="PolyU 模式與題庫" title={'PolyU 模式與題庫 · ' + view.subject}
        onClick={actions.settings}><Icon icon={BookOpen01Icon} /></GlassButton>
    </div>
    <div className="eh-tools">
      <GlassButton id="dispatch-cast" size="lg" tint={.30} className="eh-cast"
        title={'奶龍衣櫃 · ' + view.character} aria-label={'奶龍衣櫃 · ' + view.character} onClick={actions.cast}>
        <span className="eh-character"><Portrait view={view} actions={actions}/><span><em>衣櫃 · </em>{view.character}</span>
          <Icon icon={ArrowDown01Icon} /></span>
      </GlassButton>
      <GlassButtonGroup aria-label="遊戲設定" material="clear" size="lg" tint={.30}>
        <Item id="dispatch-sound" aria-label={toggle ? '全部靜音' : speaker} title={speaker+'（M）'} disabled={!view.audio}
          aria-pressed={toggle ? view.muted : undefined} onClick={actions.sound}>
          <Icon icon={view.sound ? VolumeHighIcon : VolumeMute01Icon}/></Item>
        <Item aria-label="操作指南" title="操作指南（H）" onClick={actions.help}><Icon icon={HelpCircleIcon}/></Item>
        <Item aria-label={screen} title={screen} onClick={actions.screen}>
          <Icon icon={view.fullscreen ? MinimizeScreenIcon : MaximizeScreenIcon}/></Item>
      </GlassButtonGroup>
    </div>
  </>
}

function Districts({view, actions, hover}: Props & {hover:(id:number|null)=>void}) {
  const canvas = useRef<HTMLCanvasElement>(null), line = useRef<SVGPathElement>(null), dash = useRef<SVGPathElement>(null)
  const campus = view.selected > 7
  useLayoutEffect(() => actions.map(canvas.current!, line.current!, dash.current!, campus), [actions, campus])
  return <section className="eh-atlas" data-campus={campus} aria-label="選擇篇章與地點">
    <div className="eh-destinations">
    <GlassCard className="eh-chapters rounded-full" tint={.36}>
      <GlassTabs aria-label="選擇篇章" size="lg" value={campus?'campus':'city'}
        onValueChange={value=>{hover(null);actions.chapter(value==='campus')}}
        options={[
          {value:'city',icon:<Icon icon={Building03Icon}/>,label:<b>城市篇 <em>01–07</em></b>},
          {value:'campus',icon:<Icon icon={UniversityIcon}/>,label:<b>校園篇 <em>08–12</em>{!view.visited&&<small>NEW</small>}</b>}
        ]}/>
    </GlassCard>
    <GlassButton className="eh-explore" id="dispatch-tour" aria-label="理大 360° 全校漫遊" onClick={actions.tour}>
      <Icon icon={UniversityIcon}/>理大 360°
    </GlassButton>
    </div>
    <div className="eh-chart" role="group" aria-label={campus?'五校立體示意圖，選擇校園預覽關卡':'香港行動立體示意圖，選擇地點預覽關卡'}>
    <canvas ref={canvas} id="city-islands" aria-hidden />
    <svg className="eh-routes" viewBox="0 0 1000 640" preserveAspectRatio="none" aria-hidden>
      <path ref={line} id="city-line"/><path ref={dash} id="city-dash"/>
    </svg>
    {/* Refract the map and route without capturing the other station labels. */}
    <div id="missions" data-glass-skip="">
      {view.missions.filter(m=>(m.id>7)===campus).map(m => {
        const active = m.id === view.selected, [x,y] = m.position
        const choose=()=>{hover(null);actions.choose(m.id)}
        return <div key={m.id} className="eh-anchor" data-active={active} style={{left:x/10+'%', top:y/6.4+'%'}}
          onPointerEnter={e=>{if(campus&&e.pointerType==='mouse')hover(m.id)}} onPointerLeave={()=>hover(null)}>
          {campus&&<img className="eh-landmark" alt="" src={landmarks[m.id-8]} draggable={false} onClick={choose}/>}
          <GlassButton className={active ? 'eh-pin eh-gold' : 'eh-pin'} data-level={m.id} pull={false}
            size="lg" aria-current={active} material={active ? 'tinted' : 'clear'} tint={.42}
            aria-label={'預覽第 '+m.id+' 關 '+m.title+'，'+(m.medal || '可遊玩')}
            onClick={choose}>
            <span className="eh-pin-text"><b>{number(m.id)}</b><span>{campus ? ['港大','中大','科大','理大','城大'][m.id-8] : m.title}</span>
              {m.medal && <Icon icon={Medal01Icon} aria-label={m.medal}/>}</span>
          </GlassButton>
        </div>
      })}
    </div>
    </div>
  </section>
}

function MissionCard({mission: m, actions}: {mission: Mission, actions: Actions}) {
  const pending = useRef<number | undefined>(undefined)
  useLayoutEffect(() => () => window.clearTimeout(pending.current), [m.id])
  function start() {
    // Let the kit merge its arrow. A new selection, dialog or route cancels this launch.
    return new Promise<void>((resolve, reject) => {
      pending.current = window.setTimeout(() => {
        if (actions.launch(m.id)) resolve()
        else reject()
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220)
    })
  }
  return <article className="eh-briefing" data-campus={m.id>7} aria-labelledby="area-name">
    <GlassCard className="eh-card rounded-[32px]" blur={3} tint={.38} data-level={m.id}>
      <div className="eh-art" data-district={m.district} data-number={number(m.id)}>
        <img key={cover(m)} alt="" width="680" height="396" src={cover(m)}
          fetchPriority="high" decoding="sync" ref={reveal} onLoad={e=>reveal(e.currentTarget)}
          onError={e=>{ e.currentTarget.style.display='none' }}/>
        {m.id===11&&<GlassButton className="eh-tour-card" onClick={actions.tour}>全校漫遊 ↗</GlassButton>}
        {m.hour&&<span className="eh-hour">{number(m.hour)}:00</span>}
      </div>
      {m.hour&&<div onClickCapture={e=>{
        // Choosing the current school's default explicitly pins it for other schools too.
        if((e.target as Element).closest('[role=radio][aria-checked=true]'))actions.hour(m.hour!)
      }}>
        <GlassTabs aria-label="校園場景時段" className="eh-time" options={times}
          value={String(m.hour)} onValueChange={hour=>actions.hour(Number(hour))}/>
      </div>}
      <div className="eh-copy" aria-live="polite" aria-atomic="true">
        <div className="eh-code"><b>{number(m.id)}　/　{m.english.toUpperCase()}</b><span>{m.district}</span></div>
        <h2 id="area-name">{m.title}</h2>
        <div className="eh-stats">
          <span aria-label={'難度 '+m.difficulty+' / 5'}>難度</span>
          <span className="eh-rating" aria-hidden>{[1,2,3,4,5].map(n=><i key={n} data-active={n<=m.difficulty}/>)}</span>
          <b>{m.difficulty} / 5</b>
          {m.medal && <strong>{m.medal}</strong>}
          {m.best && <span>{m.best}</span>}
        </div>
        <p><span id="dispatch-note" role="status" hidden/><span>{m.short}</span></p>
      </div>
      <GlassActionButton id="launch" aria-label={m.medal?'再次挑戰':'開始行動'} material="tinted" size="lg" className="eh-gold justify-center"
        resetKey={m.id} pendingLabel="準備中" onAction={start}>{m.medal?'再次挑戰':'開始行動'}</GlassActionButton>
    </GlassCard>
  </article>
}

function Menu({view, actions}: Props) {
  return <nav className="eh-dock" aria-label="遊戲選項">
    <GlassButtonGroup aria-label="快捷選單" size="lg" material="clear" tint={.32}>
      <Item id="dispatch-academy" aria-label="00 新手訓練" onClick={actions.academy}>
        <Icon icon={Mortarboard01Icon}/>新手訓練</Item>
      <Divider/>
      <Item id="dispatch-demo" aria-label="機器人示範" onClick={actions.demo}>
        <Icon icon={Robot01Icon}/><span><span className="eh-long">機器人</span>示範</span></Item>
      <Divider/>
      <Item id="dispatch-medals" aria-label="獎章與成就" onClick={actions.medals}>
        <Icon icon={Award01Icon}/><span>獎章<span className="eh-long">與成就</span></span></Item>
      <Divider/>
      <Item id="dispatch-ranks" onClick={actions.ranks}><Icon icon={ChartColumnIcon}/>排行榜</Item>
      {!view.standalone && <><Divider/>
        <Item id="dispatch-trailer" aria-controls="trailer-player" aria-haspopup="dialog" onClick={actions.trailer}
          aria-label="觀看預告片，奶龍香港大作戰，60 秒">
          <Icon icon={PlayCircleIcon}/>預告片<span className="eh-long">01:00</span>
        </Item></>}
      {view.practice && <><Divider/>
        <Item onClick={actions.practice} aria-label="轉運倉練習"><Icon icon={GameController01Icon}/>練習</Item></>}
    </GlassButtonGroup>
  </nav>
}

function Dispatch(props: Props){
  const {view}=props
  const [hovered,hover]=useState<number|null>(null)
  const selected=view.missions[view.selected-1]
  const mission=hovered&&view.selected>7?view.missions[hovered-1]:selected
  return <div className="eh-hub dark">
    <img className="eh-horizon" alt="" fetchPriority="high" src={cover(selected)} />
    <div className="eh-top"><Tools {...props} /></div>
    <Districts {...props} hover={hover} />
    <MissionCard mission={mission} actions={props.actions}/>
    <div className="eh-progress">
      <span>{view.selected>7 ? 'CAMPUS　/　08 – 12' : 'HONG KONG　/　01 – 07'}</span>
      <h1 id="dispatch-title">{view.selected>7?'校園行動':'香港行動'}<span className="sr-only"> 選擇關卡</span></h1>
      <b aria-live="polite">{view.polyu?"PolyU":"普通"}　{view.completed} / {view.missions.length}</b>
    </div>
    <Menu {...props}/>
  </div>
}

export function mount(host: HTMLElement, actions: Actions){
  const root = createRoot(host)
  return (view: View | null) => {
    // Home, tutorial exit and the demonstration restore focus immediately after rendering.
    flushSync(() => root.render(view ? <Dispatch view={view} actions={actions}/> : null))
  }
}

export {mountField, mountPanel} from './field'

export {mountWardrobe} from './wardrobe'

export {showTour} from './polyu'
