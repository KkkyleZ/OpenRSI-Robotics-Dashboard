import { SectionMark } from './Signature'
import { memo, useRef, useState, useEffect, useLayoutEffect } from 'react'
import {
  Columns2,
  Blend,
  ChevronsLeftRight,
  SplitSquareHorizontal,
  Play,
  Pause,
  Maximize,
  Minimize,
  X,
  ChevronDown,
} from 'lucide-react'
import { media, type Task } from './archive'
import { Demos } from './Demos'
import { file, pairOf, pairs, shape, type Pair } from './clips'
import { useEntrance } from './entrance'
import { sweep, tick } from './audio'
import { coverPair } from './Handoff'
import './comparison.css'

// Pairs, their frame counts and bookmarks come from src/data/demos.json.
// The cover replay opens on the first bookmark of its pair.
const handoffStart = (coverPair.pair.cues?.[0]?.[0] ?? 0) / (coverPair.pair.fps ?? 30)
// A moment just inside a frame. Asked for the exact start of a frame, a browser may round
// down and show the frame before it.
const inside = (index: number, fps: number) => (index + 0.01) / fps
const modes = [
  { id: 'side', label: 'Side by side', Icon: Columns2 },
  { id: 'wipe', label: 'Wipe', Icon: SplitSquareHorizontal },
  { id: 'blend', label: 'Blend', Icon: Blend },
] as const
type Mode = (typeof modes)[number]['id']

const clock = (v: number) => Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2, '0')
function precise(seconds: number) {
  const centiseconds = Math.round(seconds * 100)
  return clock(centiseconds / 100) + '.' + String(centiseconds % 100).padStart(2, '0')
}

// Only rebuild the graduations when the recording or available space changes.
const Scale = memo(function Scale({ duration }: { duration: number }) {
  const ruler = useRef<HTMLDivElement>(null)
  const [interval, setTickInterval] = useState(5)
  useLayoutEffect(() => {
    const resize = new ResizeObserver(([entry]) => {
      const min = (duration * 45) / entry.contentRect.width
      setTickInterval([1, 2, 5, 10, 15, 20, 30, 60, 120].find((step) => step >= min) ?? 180)
    })
    resize.observe(ruler.current!)
    return () => resize.disconnect()
  }, [duration])
  const divisions = duration / interval
  return (
    <div className="time-scale" ref={ruler} aria-hidden="true">
      {Array.from({ length: Math.ceil(divisions * 10) }, (_, i) => (
        <i
          key={i}
          className={i % 10 === 0 ? 'major' : i % 5 === 0 ? 'half' : undefined}
          style={{ left: (i * 10) / divisions + '%' }}
        >
          {i % 10 === 0 && i < divisions * 10 - 2.5 && <span>{clock((i / 10) * interval)}</span>}
        </i>
      ))}
    </div>
  )
})

// Ruler previews use nearest archived samples. Only the main videos seek.
const samples = Array.from({ length: 24 }, (_, i) => i)
const Filmstrip = memo(function Filmstrip() {
  return (
    <div className="time-film" aria-hidden="true">
      {samples.map((i) => (
        <i key={i} style={{ backgroundPosition: (i / 23) * 100 + '% 0%' }} />
      ))}
    </div>
  )
})
// On a phone a bookmark closer to a kept one than this share of the clip would touch it.
// Those are left out there, the opening bookmark first in line to stay.
function crowd(cues: [number, string][], frames: number, keep?: number) {
  const kept: number[] = []
  const out = new Set<number>()
  for (const [index] of [...cues].sort((a, b) => +(b[0] === keep) - +(a[0] === keep)))
    if (kept.some((k) => Math.abs(k - index) < 0.065 * frames)) out.add(index)
    else kept.push(index)
  return out
}
function TimeRuler({
  paired,
  sheet,
  ratio,
  fps,
  time,
  duration,
  seek,
  cues,
  keep,
  jump,
}: {
  paired: boolean
  // Sheet of matched frame pairs. A pair without one keeps the plain time preview.
  sheet?: string
  // Width over height of one frame on the sheet.
  ratio: number
  fps: number
  time: number
  duration: number
  seek: (seconds: number) => void
  cues?: [number, string][]
  // Frame of the bookmark the pair opens on. It is never the one thinned out.
  keep?: number
  jump: (frame: number) => void
}) {
  const preview = useRef<HTMLSpanElement>(null)
  const progress = Math.min(1, time / duration)
  const crowded = crowd(cues ?? [], duration * fps, keep)
  return (
    <div
      className={'time-ruler' + (paired ? ' paired-time' : '') + (paired && !sheet ? ' bare' : '')}
      style={
        sheet
          ? ({
              '--poster': 'url("' + new URL(sheet, document.baseURI).href + '")',
            } as React.CSSProperties)
          : undefined
      }
    >
      {sheet && <Filmstrip />}
      <Scale duration={duration} />
      <div aria-hidden="true" className="time-elapsed" style={{ transform: `scaleX(${progress})` }} />
      <div aria-hidden="true" className="time-head" style={{ left: progress * 100 + '%' }} />
      <input
        type="range"
        aria-label="Seek video"
        aria-valuetext={precise(time) + ' of ' + precise(duration)}
        min="0"
        max={duration}
        step="any"
        value={time}
        onChange={(e) => seek(+e.target.value)}
        onPointerMove={(e) => {
          const { left, width } = e.currentTarget.getBoundingClientRect()
          const ratio = Math.min(1, Math.max(0, (e.clientX - left) / width))
          const tag = preview.current!
          if (sheet) {
            const cell = Math.min(23, Math.floor(ratio * 24))
            tag.style.setProperty('--sample', (cell / 23) * 100 + '%')
            const sample = Math.floor(((cell + 0.5) * Math.round(duration * fps)) / 24)
            tag.querySelector('b')!.textContent = precise(sample / fps)
          } else tag.textContent = precise(ratio * duration)
          const edge = Math.min(width / 2, sheet ? 11 + 85 * ratio : 31)
          tag.style.left = Math.max(edge, Math.min(width - edge, ratio * width)) + 'px'
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            const delta = e.key === 'ArrowRight' ? 1 : -1
            if (cues) jump(Math.floor(time * fps + 0.0001) + delta * (e.shiftKey ? fps : 1))
            else seek(time + delta * (e.shiftKey ? 1 : 0.1))
          }
        }}
      />
      <span className="time-preview" ref={preview} aria-hidden="true">
        {sheet && (
          <>
            <i>Real</i>
            <i>Sim</i>
            <b />
          </>
        )}
      </span>
      {cues?.map(([index, label]) => (
        <button
          className="time-cue"
          data-label={label}
          data-passed={time >= index / fps}
          data-tight={crowded.has(index) || undefined}
          key={index}
          aria-label={`Jump to ${label}, frame ${index}`}
          style={{ left: (index / fps / duration) * 100 + '%' }}
          onClick={() => jump(index)}
        >
          <span>
            {label} · {precise(index / fps)}
          </span>
        </button>
      ))}
    </div>
  )
}
export function Player({
  id,
  pair,
  auto = false,
  start = 0,
}: {
  // A Work clip by task id, or a real and simulated pair from the demo list.
  id: string
  pair?: Pair
  auto?: boolean
  start?: number
}) {
  const paired = !!pair
  // The stage takes the shape of the picture. A wide pair stacks its side view on a narrow screen.
  const ratio = pair ? shape(pair) : 1
  const fps = pair?.pair.fps ?? 30
  const cues = pair?.pair.cues ?? []
  const source = (sim: boolean) => (pair ? file(sim ? pair.pair.sim : pair.pair.real) : media(id, 'mp4'))
  function still(sim: boolean) {
    if (!pair) return media(id)
    const poster = sim ? pair.pair.simPoster : pair.poster
    return poster && file(poster)
  }
  const stage = useEntrance<HTMLDivElement>(0.24)
  const front = useRef<HTMLVideoElement>(null),
    back = useRef<HTMLVideoElement>(null),
    player = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>(pair?.pair.view ?? 'side'),
    [opacity, setOpacity] = useState(50),
    [percent, setPercent] = useState(pair?.pair.divider ?? 50)
  const [pending, setPending] = useState(start > 0)
  const prepared = useRef(new Set<HTMLVideoElement>())
  const [time, setTime] = useState(start),
    [duration, setDuration] = useState(0),
    [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1),
    [error, setError] = useState(''),
    [full, setFull] = useState(false)
  const wipe = mode === 'wipe'
  const blend = mode === 'blend'
  // Frame stepping needs a known frame count. Without one the pair steps by time.
  const count = pair?.pair.frames ?? 0
  const frame = Math.min(count - 1, Math.floor(time * fps + 0.0001))
  const ModeIcon = modes.find((m) => m.id === mode)!.Icon
  const landmark = count ? cues.find(([index]) => frame >= index && frame < index + fps)?.[1] : null
  const videos = () => [front.current, back.current].filter((v): v is HTMLVideoElement => !!v)
  function pause() {
    videos().forEach((v) => v.pause())
    setPlaying(false)
  }
  function seek(seconds: number) {
    const t = Math.max(0, Math.min(seconds, duration))
    videos().forEach((v) => (v.currentTime = t))
    setTime(t)
  }
  async function play() {
    const a = front.current
    if (!a) return
    if (a.ended) seek(0)
    if (back.current && back.current.currentTime !== a.currentTime)
      back.current.currentTime = a.currentTime
    try {
      await Promise.all(videos().map((v) => v.play()))
      setPlaying(true)
    } catch (e) {
      pause()
      if (e instanceof Error && e.name !== 'AbortError' && e.name !== 'NotAllowedError')
        setError('Playback unavailable. Open the MP4 files directly.')
    }
  }
  function toggle() {
    tick()
    if (playing) pause()
    else void play()
  }
  // Keep the poster visible until both decoders have reached the selected moment.
  function prepare(video: HTMLVideoElement) {
    if (video === front.current) setDuration(video.duration)
    if (!pending) return
    const target = Math.min(start, Math.max(0, video.duration - 1 / fps))
    if (video === front.current) setTime(target)
    video.currentTime = target
  }
  function preparedFrame(video: HTMLVideoElement) {
    prepared.current.add(video)
    if (prepared.current.size === (paired ? 2 : 1)) setPending(false)
  }
  useEffect(() => {
    if (auto && !pending) void play()
  }, [pending])
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === player.current)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  useEffect(() => {
    if (!playing) return
    let frame = 0
    function sync() {
      const a = front.current,
        b = back.current
      if (a) {
        setTime(a.currentTime)
        if (b && !b.seeking && Math.abs(a.currentTime - b.currentTime) > 0.065)
          b.currentTime = a.currentTime
      }
      frame = requestAnimationFrame(sync)
    }
    sync()
    return () => cancelAnimationFrame(frame)
  }, [playing])
  function jump(dt: number) {
    pause()
    seek(time + dt)
  }
  function showFrame(index: number) {
    pause()
    seek(inside(Math.max(0, Math.min(index, count - 1)), fps))
  }
  const missing = () => {
    pause()
    setError('Video unavailable. Check the local media files.')
  }
  const view = (sim: boolean) => (
    <div
      className={'view ' + (sim ? 'sim' : 'real')}
      style={{
        ...(pending && {
          background: still(sim) ? `white url("${still(sim)}") center / contain no-repeat` : 'white',
        }),
        ...(blend && sim && { opacity: opacity / 100 }),
        ...(wipe && sim && { clipPath: 'inset(0 0 0 calc(' + percent + '% + var(--offset)))' }),
      }}
    >
      <video
        muted
        playsInline
        preload={start > 0 ? 'auto' : 'metadata'}
        style={pending ? { visibility: 'hidden' } : undefined}
        ref={sim ? back : front}
        src={source(sim)}
        poster={still(sim)}
        onError={missing}
        onEnded={
          sim
            ? undefined
            : () => {
                pause()
                setTime(duration)
              }
        }
        onLoadedMetadata={(e) => prepare(e.currentTarget)}
        onSeeked={pending ? (e) => preparedFrame(e.currentTarget) : undefined}
      />
      {!blend && (!wipe || (sim ? percent < 69 : percent > 31)) && (
        <span>{sim ? 'Simulation' : 'Real world'}</span>
      )}
    </div>
  )
  return (
    <div
      ref={player}
      className={'player panel' + (full ? ' full' : '') + (!paired ? ' single' : '')}
      style={ratio !== 1 ? ({ '--ratio': ratio } as React.CSSProperties) : undefined}
      data-wide={ratio > 1.3 || undefined}
      data-playing={playing}
      inert={pending && !error}
      aria-busy={pending && !error}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          jump(e.key === 'ArrowLeft' ? -0.5 : 0.5)
        }
        if (e.key === ' ' && e.target === player.current) {
          e.preventDefault()
          toggle()
        }
      }}
      tabIndex={0}
    >
      {paired && (
        <div className="compare-bar">
          <label className="comparison-choice">
            <ModeIcon size={15} />
            <select
              value={mode}
              aria-label="Comparison view"
              onChange={(e) => {
                sweep()
                stage.current?.classList.remove('dragging')
                setMode(e.target.value as Mode)
              }}
            >
              {modes.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
          {blend && (
            <label className="blend-control">
              Real world
              <input
                type="range"
                min="0"
                max="100"
                value={opacity}
                aria-label="Simulation opacity"
                aria-valuetext={opacity + '% simulation'}
                onChange={(e) => setOpacity(+e.target.value)}
              />
              Simulation <b>{opacity}%</b>
            </label>
          )}
          {count > 0 && (
            <span className="frame-counter">
              <i aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </i>
              {landmark && <b key={landmark}>{landmark}</b>}Frame {String(frame).padStart(3, '0')} ·{' '}
              {fps} fps
            </span>
          )}
        </div>
      )}
      <div className="recording">
        <div
          ref={stage}
          className={'stage ' + mode}
          style={start > 0 ? { backgroundColor: 'var(--surface)' } : undefined}
        >
          {view(false)}
          {paired && view(true)}
          {wipe && (
            <>
              <div className="wipe-line" style={{ left: 'calc(' + percent + '% + var(--offset))' }}>
                <span>
                  <ChevronsLeftRight size={20} />
                </span>
              </div>
              <input
                className="compare"
                type="range"
                min="0"
                max="100"
                value={percent}
                aria-label="Drag comparison divider"
                aria-valuetext={percent + '% real world'}
                onChange={(e) => {
                  stage.current?.classList.add('dragging')
                  setPercent(+e.target.value)
                }}
              />
            </>
          )}
          {!wipe && (
            <button
              className="stage-button"
              aria-label={playing ? 'Pause footage' : 'Play footage'}
              onClick={toggle}
            >
              {!pending && !playing && !blend && (!paired || !time) && (
                <span>
                  <Play size={21} fill="currentColor" />
                </span>
              )}
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert">
          {error} <a href={source(false)}>Work</a> {paired && <a href={source(true)}>Simulation</a>}
        </p>
      )}
      <div className="player-bar">
        <button className="icon" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <span>
          {precise(time)} <em>/ {clock(duration)}</em>
        </span>
        <TimeRuler
          paired={paired}
          sheet={pair?.pair.timeline && file(pair.pair.timeline)}
          ratio={ratio}
          fps={fps}
          time={time}
          duration={duration || count / fps || pair?.duration || start || 1}
          cues={count && duration ? cues : undefined}
          keep={pair?.pair.start}
          seek={seek}
          jump={showFrame}
        />
        <select
          value={speed}
          aria-label="Playback speed"
          onChange={(e) => {
            tick()
            const v = +e.target.value
            videos().forEach((el) => (el.playbackRate = v))
            setSpeed(v)
          }}
        >
          {[0.25, 0.5, 1, 1.5, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        {document.fullscreenEnabled && (
          <button
            className="icon"
            aria-label="Toggle fullscreen"
            onClick={() => (full ? document.exitFullscreen() : player.current?.requestFullscreen())}
          >
            {full ? <Minimize size={17} /> : <Maximize size={17} />}
          </button>
        )}
      </div>
    </div>
  )
}
export function Replay({ show }: { show?: { id: string } | null }) {
  const [pair, setPair] = useState(pairs[0])
  const section = useRef<HTMLElement>(null)
  // The opening pair loads its videos and moves to its opening frame only once the studio
  // comes near the screen. Until then it shows its posters.
  const [near, setNear] = useState(false)
  useEffect(() => {
    const node = section.current
    if (!node || near) return
    if (!('IntersectionObserver' in window)) {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true)
      },
      { rootMargin: '800px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [near])
  // A request from elsewhere on the page, such as a task in Run explorer.
  useEffect(() => {
    const wanted = show && pairs.find((p) => p.id === show.id)
    if (!wanted) return
    setPair(wanted)
    setNear(true)
  }, [show])
  if (!pair) return null
  const { frames, fps = 30, cues, start = 0 } = pair.pair
  return (
    <section className="section" id="replay" ref={section}>
      <div className="heading">
        <h2>
          <SectionMark kind="replay" />
          Replay studio
        </h2>
        {pair.agent ? (
          <span className="who agent" title="This simulation is a model that an AI agent built.">
            <i aria-hidden="true" />
            Agent reconstruction
            <b>{pair.agent}</b>
          </span>
        ) : (
          pair.label && (
            <span className="who reference">
              <i aria-hidden="true" />
              {pair.label}
            </span>
          )
        )}
        <div className={'switcher' + (pairs.length > 3 ? ' many' : '')}>
          {pairs.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                sweep()
                setPair(p)
              }}
              aria-pressed={pair === p}
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>
      <Player
        key={pair.id + (near ? '' : ' far')}
        id={pair.id}
        pair={pair}
        start={near && start ? inside(start, fps) : 0}
      />
      <div className="caption">
        <p>{pair.caption}</p>
        {pair.result && <span className="result-tag">{pair.result}</span>}
        <span>
          {frames ? frames + ' frames · ' + fps + ' fps' : pair.duration ? clock(pair.duration) : ''}
        </span>
      </div>
      <p className="fine">
        {pair.note ??
          'The recording and its simulation share a playback clock.' +
            (cues?.length ? ' The bookmarks highlight visible movements.' : '') +
            (pair.result ? '' : ' No score is linked to this replay.')}
      </p>
      <Demos track="real2sim" />
    </section>
  )
}
export function Modal({
  task,
  seconds,
  close,
}: {
  task: Task | null
  seconds?: number
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // The cover opens its own pair. A gallery moment of a task with a pair opens that pair.
  const twin = !task ? coverPair : seconds !== undefined ? pairOf(task.id) : undefined
  const paired = !!twin?.pair.frames
  useLayoutEffect(() => {
    const el = ref.current!
    const trigger = document.activeElement
    el.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = old
      el.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label="Video player"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="heading">
          <h3>{paired ? twin.title : task!.name + ' · Work video'}</h3>
          <button className="icon" onClick={close} aria-label="Close">
            <X size={21} />
          </button>
        </div>
        <Player
          id={task?.id ?? coverPair.id}
          pair={paired ? twin : undefined}
          auto
          start={seconds ?? (task ? 0 : handoffStart)}
        />
        <p className="fine">
          {!paired
            ? task!.id === 'AGI-TABLE'
              ? 'The first 30 seconds of the Work recording.'
              : 'Work demonstration from the task archive. It is separate from the submitted reconstructions.'
            : (twin.agent
                ? 'Agent reconstruction by ' + twin.agent + '. '
                : twin.label
                  ? twin.label + '. '
                  : '') + 'The recording and its simulation share one clock. No linked score.'}
        </p>
      </div>
    </dialog>
  )
}
