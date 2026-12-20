// The game updates text, progress and visibility through stable element IDs.
// React mounts the instruments once. No reconciliation in the simulation loop.
import {createRoot} from 'react-dom/client'
import {createPortal, flushSync} from 'react-dom'
import {useLayoutEffect, useState} from 'react'
import {HugeiconsIcon as Icon} from '@hugeicons/react'
import {
  Home03Icon, MoreHorizontalIcon, PauseIcon, RefreshCcwIcon, RewindIcon, Timer02Icon,
  ArrowDown01Icon, VolumeHighIcon, VolumeMute01Icon, Mouse01Icon, Layers01Icon,
  MaximizeScreenIcon, UserIcon, HelpCircleIcon, SquareLock01Icon,
  GameController01Icon, Robot01Icon, Award01Icon, BookOpen01Icon, Cancel01Icon,
  Shield01Icon, FlashIcon, Alert02Icon, Target01Icon, PlayIcon, Diamond01Icon,
  Cursor01Icon, ArrowUp02Icon,
} from '@hugeicons/core-free-icons'
import {GlassCard} from './liquid-glass/glass-card'
import {GlassButton} from './liquid-glass/glass-button'
import {GlassButtonGroup as Group, GlassButtonGroupItem as Item, GlassButtonGroupSeparator as Split} from './liquid-glass/glass-button-group'
import {GlassDialog, GlassDialogContent} from './liquid-glass/glass-dialog'
import {GlassLayer} from './liquid-glass/glass-layer'

const optics = {tintColor:'#002348',saturation:1.35}
// A 3D frame must never be baked into the glass. The kit's tinted material
// draws only the lens. Browser compositing below it follows the actual scene,
// including WebGL canvases that discard their drawing buffer after each frame.
const pane = {material:'tinted' as const, tint:.46, blur:3}
const glyphs = {
  home:Home03Icon, play:PlayIcon, pause:PauseIcon, rewind:RewindIcon, screen:MaximizeScreenIcon,
  help:HelpCircleIcon, muted:VolumeMute01Icon, sound:VolumeHighIcon, close:Cancel01Icon,
  timer:Timer02Icon, layers:Layers01Icon, gem:Diamond01Icon, shield:Shield01Icon, person:UserIcon,
  pointer:Cursor01Icon, alert:Alert02Icon, vent:MoreHorizontalIcon, lift:ArrowUp02Icon,
}

function Controls(){
  return <>
    <Group material="tinted" className="fh-tools" size="lg" tint={.39} aria-label="行動控制">
      <Item id="home" aria-label="返回首頁" title="返回首頁，結束本次行動"><Icon icon={Home03Icon}/></Item>
      <Item id="yard-retry" title="暫停並確認重試本輪，保留分身" aria-label="重試本輪" hidden>
        <Icon icon={RefreshCcwIcon}/><span>重試</span><kbd>R</kbd>
      </Item>
      <Split/>
      <Item id="sound" aria-label="開啟音效" aria-pressed="false"><span id="fh-speaker"/></Item>
      <Item id="fh-more" title="視角與選項" aria-label="視角與選項" aria-controls="fh-options" aria-expanded="false"><Icon icon={MoreHorizontalIcon}/></Item>
      <Split/>
      <Item id="pause" title="暫停（Esc）" aria-label="暫停"><Icon icon={PauseIcon}/><span>暫停</span><kbd>Esc</kbd></Item>
    </Group>
    <div id="fh-dismiss" aria-hidden="true" hidden/>
    <div id="fh-options" hidden role="group" aria-label="視角與選項">
      <GlassCard className="fh-menu-glass" {...pane} tint={.66} aria-hidden="true"/>
      <div className="fh-menu-scroll">
        <div className="fh-menu-state" role="status"><Icon icon={PauseIcon}/>時間已暫停</div>
        <div className="fh-views">
          <button data-camera-mode="follow">背後</button><button data-camera-mode="first">第一人稱</button>
          <button data-camera-mode="overhead">俯視</button><button data-camera-mode="isometric">等角</button>
        </div>
        <div className="fh-menu">
          <button id="fh-return"><Icon icon={Home03Icon}/>返回首頁</button>
          <button id="fh-audio"><span id="fh-menu-speaker"/><span id="fh-audio-label">音效</span></button>
          <button id="fh-stick" aria-pressed="false"><Icon icon={GameController01Icon}/><span>開啟搖桿</span></button>
          <button id="fh-cheer" hidden><Icon icon={UserIcon}/>賣萌</button>
          <button id="recenter" hidden><Icon icon={Target01Icon}/>回正</button>
          <button id="duel" hidden><Icon icon={GameController01Icon}/><span>光球對戰</span></button>
          <button id="cast"><Icon icon={UserIcon}/>角色</button>
          <button id="polyu" aria-pressed="false"><Icon icon={BookOpen01Icon}/>PolyU</button>
          <button id="levels"><Icon icon={Layers01Icon}/>選關</button>
          <button id="help"><Icon icon={HelpCircleIcon}/>操作指南</button>
          <button id="screen" aria-label="全螢幕"><Icon icon={MaximizeScreenIcon}/>全螢幕</button>
          <button id="watch-bot"><Icon icon={Robot01Icon}/>機器人示範</button>
          <button id="records"><Icon icon={Award01Icon}/>獎章與排名</button>
        </div>
      </div>
    </div>
  </>
}

function Mission(){
  return <div className="fh-mission">
    <GlassCard className="fh-brief" {...pane}>
      <button id="fh-details" aria-expanded="false" aria-controls="fh-route" title="展開本關步驟">
        <span className="mission-kicker"><span>行動</span> <strong/></span>
        <span id="level-name"/><b id="fh-step"/><Icon icon={ArrowDown01Icon}/>
      </button>
      <div id="fh-directive"/>
      <div id="fh-detail"/>
      <progress id="fh-lift" aria-label="機關進度" max={1} hidden/>
      <button type="button" id="early-fight" hidden>提早迎戰 <kbd>E</kbd></button>
      <div id="fh-route" hidden>
        <p className="premise"/>
        <ol id="objectives"/>
        <div id="loop-steps" hidden><strong/><ol/></div>
      </div>
      <aside id="machines" aria-label="關卡機關狀態" hidden>
        <div id="pressure"><span/><strong/><i><b/></i></div>
        <div id="expert-state" hidden><div id="contacts"/><span id="expert-cue"/></div>
        <div id="pulses" hidden>{[1,2].map(i=><div className="pulse" key={i}><span>雷射 {i}</span><b/></div>)}</div>
      </aside>
    </GlassCard>
  </div>
}

function Timeline(){
  return <GlassCard {...pane} className="fh-timeline" aria-label="本輪已走過的時間與受保護的分身">
    <div className="fh-tapes"><Icon icon={Layers01Icon}/><strong>分身</strong><span id="echo-count"/>
      <div id="slots">{[0,1].map(i=><div key={i} id={'slot'+i}><span/></div>)}</div>
      <span id="track-state"/><span id="fh-protected"><Icon icon={SquareLock01Icon}/>已保護</span>
    </div>
    <div className="fh-track"><div id="recorded"/><div id="progress"/><i id="head"/>
      {[0,1].map(i=><span key={i} id={'fh-event'+i} hidden/>)}
    </div>
    <div className="fh-ticks" aria-hidden>{['00','15','30','45','60'].map(s=><span key={s}>{s}s</span>)}</div>
  </GlassCard>
}

function Explore(){
  return <>
    <Mission/>
    <div id="fh-explore">
      <div className="fh-dock">
        <GlassCard {...pane} className="fh-keys">
          <span className="fh-motion-keys">左手平伸　互動<br/>雙手高舉　倒帶</span>
          <div><kbd>WASD</kbd> 移動 <kbd>E</kbd> 互動 <kbd>Alt</kbd> 點選</div>
          <div><Icon icon={Mouse01Icon}/><span className="click-hint">滑鼠轉向</span><kbd>V</kbd><span id="fh-view"/></div>
        </GlassCard>
        <Timeline/>
        <div className="fh-actions">
          <GlassButton material="tinted" id="relay-cheer" size="lg" tint={.39} pull={false} hidden>賣萌 <kbd>C</kbd></GlassButton>
          <GlassButton material="tinted" id="primary" size="lg" tint={.44} pull={false} title="記錄並倒帶（R）">
            <Icon icon={RewindIcon}/><span><span className="fh-record">記錄並</span>倒帶</span><kbd>R</kbd>
          </GlassButton>
          <GlassButton id="touch-use" material="tinted" className="eh-gold" size="lg" pull={false} hidden>互動</GlassButton>
        </div>
      </div>
      <GlassButton material="tinted" id="fast-wait" size="lg" tint={.39} pull={false} hidden><kbd>T</kbd>按住加速等待 <b>×4</b></GlassButton>
      <GlassButton material="tinted" id="station-return" size="lg" tint={.39} pull={false} hidden>返回機關 <kbd>E</kbd></GlassButton>
    </div>
  </>
}

function Battle(){
  return <section id="yard-hud" aria-label="守衛戰狀態" hidden>
    <GlassCard className="fh-opponents" {...pane}>
      <div><Icon icon={SquareLock01Icon}/><strong>區域封鎖</strong><span id="fh-location"/></div>
      <strong id="yard-phase"/>
      <div><span id="yard-count"/><span id="yard-clock"/></div>
      <progress id="fh-armor" aria-label="守衛剩餘耐久"/>
      <button id="yard-return" hidden>返回機關</button>
    </GlassCard>
    <GlassCard {...pane} className="fh-vitals">
      <div><span id="yard-health"/><Icon icon={Shield01Icon}/><span id="yard-shield"/></div>
      <div><Icon icon={FlashIcon}/><progress max="6" id="fh-power" aria-label="招式能量"/><span id="yard-energy"/></div>
    </GlassCard>
    <div className="fh-reticle-call">
      <div id="fh-threat" hidden/><span id="yard-aim" hidden/>
    </div>
    <GlassCard {...pane} tint={.55} className="fh-notice rounded-[22px]">
      <div id="yard-opening" hidden/><div id="yard-alert" aria-live="polite"/>
    </GlassCard>
    <div id="yard-bearing" hidden><i aria-hidden/>後方來球</div>
    <Group material="tinted" className="fh-skills" size="lg" tint={.4} aria-label="戰鬥招式">
      <Item data-yard="jump"><kbd>Space</kbd>跳躍</Item>
      <Item data-yard="roll"><kbd>Z</kbd>翻滾</Item>
      <Item data-yard="reflect"><kbd>X</kbd>反彈</Item>
      <Item data-yard="roar"><kbd>Q</kbd>怒吼 <small>3</small></Item>
      <Item data-yard="super"><kbd>G</kbd>變大 <small>6</small></Item>
    </Group>
    <GlassCard className="fh-ammo" {...pane}>
      <button id="relay-fire" type="button"><Icon icon={Target01Icon}/><span/><kbd>F</kbd></button>
      <div className="fh-charges" aria-hidden="true"><i/><i/><i/></div>
      <progress id="fh-reload" max="1" aria-label="發球冷卻"/>
      <div id="yard-heat"/>
    </GlassCard>
  </section>
}

// Keep the academy's stable DOM targets for its camera, speech and touch handlers.
function AcademyHUD(){
  return <>
    <div className="ac-top">
      <GlassCard {...pane} className="ac-lesson">
        <small id="ac-count"/><h2 id="ac-title"/><div id="ac-progress"/>
      </GlassCard>
      <Group className="ac-tools" material="tinted" size="lg" aria-label="訓練控制">
        <Item id="ac-audio" aria-label="訓練音效"><Icon icon={VolumeHighIcon}/><Icon icon={VolumeMute01Icon}/><span id="ac-audio-state"/></Item>
        <Split/>
        <Item id="ac-controls" aria-label="體感設定">體感</Item>
        <Split/>
        <Item id="ac-pause"><Icon icon={PauseIcon}/>暫停</Item>
        <Split/>
        <Item id="ac-home"><Icon icon={Home03Icon}/>選關</Item>
      </Group>
    </div>
    <GlassCard {...pane} className="ac-lock rounded-full"><span id="ac-lock"/></GlassCard>
    <GlassCard {...pane} className="ac-unlock rounded-full"><span id="ac-unlock" role="status" hidden/></GlassCard>
    <div className="ac-guidance">
      <div id="ac-subtitle"/>
      <GlassCard {...pane} tint={.54} className="ac-brief">
        <b id="ac-hint" role="status"/><div id="ac-keys"/>
      </GlassCard>
    </div>
    <GlassCard {...pane} className="ac-touch-tools"><div id="ac-pad"/></GlassCard>
    <GlassButton id="ac-intro-skip" material="tinted" size="lg" pull={false}>略過開場</GlassButton>
  </>
}

function Field(){
  return <>
    <Controls/>
    <div id="fh-impact" role="status" hidden/>
    <div id="fh-victory" role="status" hidden><small>VICTORIA HARBOUR</small>泡泡王已擊退</div>
    <GlassCard {...pane} className="fh-clock rounded-full">
      <Icon icon={Timer02Icon}/><span>剩餘</span><time id="clock"/><div className="fh-clock-label"><b id="round"/><small id="fh-quiz" role="status" hidden/></div>
    </GlassCard>
    <Explore/>
    <Battle/>
    <GlassCard className="fh-instruction rounded-[22px]" {...pane} tint={.56}>
      <div id="fh-warning" role="alert" hidden><Icon icon={Alert02Icon}/>即將被發現，離開橙色扇形！<progress max="1"/></div>
      <div id="fh-context" hidden><kbd/><span/></div>
      <div id="fh-message" role="status" hidden/>
      <div id="fh-caption" hidden/><div id="fh-tip" role="status" hidden/>
      <div id="fh-mouse" hidden/>
    </GlassCard>
    <Group material="tinted" id="bot-controls" size="lg" tint={.4} aria-label="示範播放控制" hidden>
      <Item id="bot-pause" aria-pressed="false"><span id="fh-bot-state">暫停</span></Item>
      <Item id="bot-speed"><span id="fh-bot-rate">1×</span></Item>
      <Item id="bot-exit">返回遊戲</Item>
    </Group>
    <div id="launch-countdown" role="status" aria-atomic="true" hidden>
      <GlassCard {...pane} className="fh-count">
        <b>行動倒數</b><strong id="launch-seconds"/>
        <progress id="fh-count-progress" max="1" aria-label="行動倒數"/>
        <small id="launch-mouse" hidden>
          <span>{['W','A','S','D'].map(key=><kbd key={key} data-move={'Key'+key}>{key}</kbd>)} 移動　滑鼠轉向</span>
          <span id="launch-lock"/>
        </small>
      </GlassCard>
    </div>
  </>
}

// Other game modes retain their own form controls, audio and pointer capture.
// Each interactive host gets the kit's layer as its first child, inside a
// separate slot so updates to a control's text never overwrite React's canvas.
function LayerSlots({targets}: {targets: HTMLElement[]}){
  return targets.map((node,i)=>createPortal(
    // The engine melts adjacent buttons by screen coordinates, even between
    // stacked dialogs and the map. A stationary lens opts out of that pool.
    <GlassLayer material="tinted" swell={false}/>,node,String(i)))
}

function coat(button:HTMLElement){
  const slot=button.querySelector<HTMLElement>(':scope > .fh-coat')
  if(slot)return slot
  const el=document.createElement('span')
  el.className='fh-coat'
  el.setAttribute('data-glass-host','')
  el.setAttribute('aria-hidden','true')
  button.prepend(el)
  return el
}

function PanelButtons({active}: {active:boolean}){
  const [nodes,setNodes]=useState<HTMLElement[]>([])
  useLayoutEffect(()=>{
    if(!active){setNodes([]);return}
    const actions=document.getElementById('panel-actions')!
    const update=()=>setNodes(Array.from(actions.querySelectorAll('button'),coat))
    update()
    const observer=new MutationObserver(update)
    observer.observe(actions,{childList:true})
    return ()=>observer.disconnect()
  },[active])
  return <LayerSlots targets={nodes}/>
}

export function mountField(host:HTMLElement){
  const root=createRoot(host)
  // Reuse the game's academy, training-arena and video markup and event handlers.
  const cards=Array.from(document.querySelectorAll<HTMLElement>(
    '.mc-sheet,#motion-live,.ac-ticket,.ac-dialog,#port-card,.port-board,.port-tools,.port-power,.trailer-top'
  ))
  const academyActions=Array.from(document.querySelectorAll<HTMLElement>('#academy .ac-main,#mc-enable'),coat)
  flushSync(()=>root.render(<>
    <Field/>
    <LayerSlots targets={academyActions}/>
    {createPortal(<AcademyHUD/>,document.getElementById("ac-hud")!)}
    <div id="fh-glyphs" hidden>{Object.entries(glyphs).map(([name,icon])=>
      <span key={name} data-symbol={name}><Icon icon={icon} size={22}/></span>)}</div>
    {cards.map((host,i)=>createPortal(<GlassCard {...pane} className="fh-backplate dark"/>,host,i))}
  </>))
  // Only measure when the actual layout changes, never read geometry per frame.
  const panels=Array.from(host.querySelectorAll<HTMLElement>(
    '.fh-mission,.fh-clock,.fh-tools,.fh-opponents,.fh-timeline,.fh-actions,.fh-instruction,.fh-keys,#station-return,#fast-wait'
  ))
  // The touch joystick lives beside the React mount, but also blocks taps.
  const stick=document.getElementById('touch-move')
  if(stick)panels.push(stick)
  let bounds:DOMRect[]=[]
  const observer=new ResizeObserver(()=>{
    bounds=Array.from(panels,node=>node.getBoundingClientRect()).filter(r=>r.width&&r.height)
  })
  observer.observe(host)
  panels.forEach(node=>observer.observe(node))
  return ()=>bounds
}

export function mountPanel(host:HTMLElement,panel:HTMLElement,dismiss:()=>void){
  const root=createRoot(host)
  let active=false
  // Preserve the original controls and their input state, including the quiz,
  // replay scrubber, and form-specific focus. UI SDK manages modality and Escape.
  const attach=(slot:HTMLDivElement|null)=>{if(slot)slot.append(panel)}
  const focus=()=>panel.querySelector<HTMLElement>('[autofocus], #demo-password') ??
    panel.querySelector<HTMLElement>('#close-panel:not([hidden]), #panel-actions button')
  function render(open:boolean, outside=false, dismissible=true){
    active=open
    panel.toggleAttribute('open',open)
    // Remove the backdrop as soon as controls return. The sheet can still
    // animate out without swallowing the next click on another menu.
    panel.hidden=!open
    flushSync(()=>root.render(
      <GlassDialog open={open} dismissible={dismissible} closeOnOutsidePress={outside}
        onOpenChange={value=>{if(!value&&active)dismiss()}}>
        <GlassDialogContent keepMounted initialFocus={focus} aria-labelledby="panel-title"
          className="fh-sheet dark" tint={.64} optics={optics} blur={7} dim={open ? panel.dataset.mode==='pause' ? .52 : .34 : 0}>
          <div className="fh-scroll" ref={attach}/>
          <PanelButtons active={open}/>
        </GlassDialogContent>
      </GlassDialog>
    ))
    if(open)panel.parentElement!.scrollTop=0
  }
  render(false)
  return {get open(){return active},show:(outside:boolean,dismissible:boolean)=>render(true,outside,dismissible),hide:()=>render(false)}
}
