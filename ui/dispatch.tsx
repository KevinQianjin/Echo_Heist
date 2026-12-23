// The simulation owns progress, clocks and inputs.
import {useLayoutEffect, useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {HugeiconsIcon as Icon} from '@hugeicons/react'
import {
  ArrowDown01Icon, Award01Icon, BookOpen01Icon, ChartColumnIcon, GameController01Icon,
  HelpCircleIcon, MaximizeScreenIcon, Medal01Icon, MinimizeScreenIcon, Mortarboard01Icon,
  PlayCircleIcon, Robot01Icon, VolumeHighIcon, VolumeMute01Icon,
} from '@hugeicons/core-free-icons'
import {GlassButton} from './liquid-glass/glass-button'
import {GlassButtonGroup, GlassButtonGroupItem as Item, GlassButtonGroupSeparator as Divider} from './liquid-glass/glass-button-group'
import {GlassTabs} from './liquid-glass/glass-tabs'
import {GlassActionButton} from './liquid-glass/glass-action-button'
import {GlassCard} from './liquid-glass/glass-card'

type Mission = {
  id: number, title: string, district: string, english: string, short: string, difficulty: number,
  medal?: string, best?: string, position: [number,number]
}
type View = {
  missions: Mission[], selected: number, completed: number, polyu: boolean, subject: string,
  avatar: string, character: string, sound: boolean, muted: boolean, audio: boolean, fullscreen: boolean,
  standalone: boolean, practice: boolean
}
type Actions = {
  choose(id: number): void, launch(id: number): boolean, selectMode(polyu: boolean): void,
  map(canvas: HTMLCanvasElement, route: SVGPathElement, dash: SVGPathElement, campus: boolean): void,
  portrait(canvas: HTMLCanvasElement, id: string): void,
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
const number = (id: number) => String(id).padStart(2, '0')
const reveal = (image: HTMLImageElement | null) => {
  if (image?.complete && image.naturalWidth) image.dataset.ready = 'true'
}

function Portrait({view, actions}: Props) {
  const portrait = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (portrait.current) actions.portrait(portrait.current, view.avatar)
  }, [actions, view.avatar])
  return view.avatar === 'nailong'
    ? <span className="eh-avatar eh-badge" aria-hidden>龍<img src="assets/trailer-hero.webp" alt=""
        fetchPriority="high" decoding="sync" ref={reveal} onLoad={e=>reveal(e.currentTarget)}
        onError={e=>{ e.currentTarget.hidden=true }}/></span>
    : <canvas className="eh-avatar" aria-hidden ref={portrait} />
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
        title={'選擇角色 · ' + view.character} aria-label={'選擇角色 · ' + view.character} onClick={actions.cast}>
        <span className="eh-character"><Portrait view={view} actions={actions}/><span><em>角色 · </em>{view.character}</span>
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

function Districts({view, actions}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), line = useRef<SVGPathElement>(null), dash = useRef<SVGPathElement>(null)
  const campus = view.selected > 7
  useLayoutEffect(() => actions.map(canvas.current!, line.current!, dash.current!, campus), [actions, campus])
  return <div className="eh-chart" role="group" aria-label="香港行動立體示意圖，選擇地點預覽關卡">
    <canvas ref={canvas} id="city-islands" aria-hidden />
    <svg className="eh-routes" viewBox="0 0 1000 640" preserveAspectRatio="none" aria-hidden>
      <path ref={line} id="city-line"/><path ref={dash} id="city-dash"/>
    </svg>
    {/* Refract the map and route without capturing the other station labels. */}
    <div id="missions" data-glass-skip="">
      <div className="eh-anchor eh-chapter">
        <GlassButton pull={false} size="md" material="tinted" tint={.46}
          onClick={()=>actions.choose(campus ? 1 : 8)}>
          {campus ? '← 城市篇　01–07' : '校園篇　08–12 →'}
        </GlassButton>
      </div>
      {view.missions.filter(m=>(m.id>7)===campus).map(m => {
        const active = m.id === view.selected, [x,y] = m.position
        return <div key={m.id} className="eh-anchor" style={{left:x/10+'%', top:y/6.4+'%'}}>
          <GlassButton className={active ? 'eh-pin eh-gold' : 'eh-pin'} data-level={m.id} pull={false}
            size="lg" aria-current={active} material={active ? 'tinted' : 'clear'} tint={.42}
            aria-label={'預覽第 '+m.id+' 關 '+m.title+'，'+(m.medal || '可遊玩')}
            onClick={() => actions.choose(m.id)}>
            <span className="eh-pin-text"><b>{number(m.id)}</b><span>{campus ? ['港大','中大','科大','理大','城大'][m.id-8] : m.title}</span>
              {m.medal && <Icon icon={Medal01Icon} aria-label={m.medal}/>}</span>
          </GlassButton>
        </div>
      })}
    </div>
  </div>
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
        {art.map((src, i) => <img key={src} alt="" width="680" height="396" src={src}
          fetchPriority={i+1===m.id?'high':'low'} decoding={i+1===m.id?'sync':'async'} loading="eager"
          data-active={i+1===m.id} ref={reveal} onLoad={e=>reveal(e.currentTarget)}
          onError={e=>{ e.currentTarget.style.display='none' }}/>)}
      </div>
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
  return <div className="eh-hub dark">
    <img className="eh-horizon" alt="" fetchPriority="high" src={art[view.selected-1]} />
    <div className="eh-top"><Tools {...props} /></div>
    <Districts {...props} />
    <MissionCard mission={view.missions[view.selected-1]} actions={props.actions}/>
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
