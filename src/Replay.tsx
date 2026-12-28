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
import { media, pairs, type Task } from './archive'
import { useEntrance } from './entrance'
import { sweep, tick } from './audio'
import './comparison.css'

// Visual bookmarks in the two archived 30 fps recordings, indexed from zero.
const moments: Record<string, [number, string][]> = {
  'fr3-duo-01': [
    [246, 'Lift'],
    [315, 'Handoff'],
    [480, 'Place'],
  ],
  G004: [
    [180, 'Slide'],
    [420, 'Approach'],
    [750, 'Tilt'],
  ],
}
const handoffStart = moments['fr3-duo-01'][0][0] / 30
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
function TimeRuler({
  pair,
  time,
  duration,
  seek,
  cues,
  jump,
}: {
  pair?: string
  time: number
  duration: number
  seek: (seconds: number) => void
  cues?: [number, string][]
  jump: (frame: number) => void
}) {
  const preview = useRef<HTMLSpanElement>(null)
  const progress = Math.min(1, time / duration)
  return (
    <div
      className={'time-ruler' + (pair ? ' paired-time' : '')}
      style={
        pair
          ? ({
              '--poster': 'url("' + new URL(media(pair + '-timeline'), document.baseURI).href + '")',
            } as React.CSSProperties)
          : undefined
      }
    >
      {pair && <Filmstrip />}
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
          if (pair) {
            const cell = Math.min(23, Math.floor(ratio * 24))
            tag.style.setProperty('--sample', (cell / 23) * 100 + '%')
            const sample = Math.floor(((cell + 0.5) * Math.round(duration * 30)) / 24)
            tag.querySelector('b')!.textContent = precise(sample / 30)
          } else tag.textContent = precise(ratio * duration)
          const edge = Math.min(width / 2, pair ? 96 : 31)
          tag.style.left = Math.max(edge, Math.min(width - edge, ratio * width)) + 'px'
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            const delta = e.key === 'ArrowRight' ? 1 : -1
            if (cues) jump(Math.floor(time * 30 + 0.0001) + delta * (e.shiftKey ? 30 : 1))
            else seek(time + delta * (e.shiftKey ? 1 : 0.1))
          }
        }}
      />
      <span className="time-preview" ref={preview} aria-hidden="true">
        {pair && (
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
          data-passed={time >= index / 30}
          key={index}
          aria-label={`Jump to ${label}, frame ${index}`}
          style={{ left: (index / 30 / duration) * 100 + '%' }}
          onClick={() => jump(index)}
        >
          <span>
            {label} · {precise(index / 30)}
          </span>
        </button>
      ))}
    </div>
  )
}
export function Player({
  id,
  paired = false,
  auto = false,
  start = 0,
}: {
  id: string
  paired?: boolean
  auto?: boolean
  start?: number
}) {
  const stage = useEntrance<HTMLDivElement>(0.24)
  const front = useRef<HTMLVideoElement>(null),
    back = useRef<HTMLVideoElement>(null),
    player = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('side'),
    [opacity, setOpacity] = useState(50),
    [percent, setPercent] = useState(50)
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
  const count = paired ? (pairs.find((p) => p.id === id)?.frames ?? 0) : 0
  const frame = Math.min(count - 1, Math.floor(time * 30 + 0.0001))
  const ModeIcon = modes.find((m) => m.id === mode)!.Icon
  const landmark = paired
    ? moments[id].find(([index]) => frame >= index && frame < index + 30)?.[1]
    : null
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
    const target = Math.min(start, Math.max(0, video.duration - 1 / 30))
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
    seek(Math.max(0, Math.min(index, count - 1)) / 30)
  }
  const missing = () => {
    pause()
    setError('Video unavailable. Check the local media files.')
  }
  const view = (sim: boolean) => (
    <div
      className={'view ' + (sim ? 'sim' : 'real')}
      style={
        pending
          ? { background: `white url("${media(id + (sim ? '-sim' : ''))}") center / contain no-repeat` }
          : blend && sim
            ? { opacity: opacity / 100 }
            : wipe && sim
              ? { clipPath: 'inset(0 0 0 calc(' + percent + '% + var(--offset)))' }
              : {}
      }
    >
      <video
        muted
        playsInline
        preload={start > 0 ? 'auto' : 'metadata'}
        style={pending ? { visibility: 'hidden' } : undefined}
        ref={sim ? back : front}
        src={media(id + (sim ? '-sim' : ''), 'mp4')}
        poster={media(id + (sim ? '-sim' : ''))}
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
          <span className="frame-counter">
            <i aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
            </i>
            {landmark && <b key={landmark}>{landmark}</b>}Frame {String(frame).padStart(3, '0')} · 30 fps
          </span>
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
          {error} <a href={media(id, 'mp4')}>Work</a>{' '}
          {paired && <a href={media(id + '-sim', 'mp4')}>Simulation</a>}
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
          pair={paired ? id : undefined}
          time={time}
          duration={duration || count / 30 || start || 1}
          cues={paired && duration ? moments[id] : undefined}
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
export function Replay() {
  const [pair, setPair] = useState(pairs[0])
  return (
    <section className="section" id="replay">
      <div className="heading">
        <h2>
          <SectionMark kind="replay" />
          Replay studio
        </h2>
        <div className="switcher">
          {pairs.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                sweep()
                setPair(p)
              }}
              aria-pressed={pair === p}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <Player key={pair.id} id={pair.id} paired />
      <div className="caption">
        <p>{pair.caption}</p>
        <span>{pair.frames} frames · 30 fps</span>
      </div>
      <p className="fine">
        The Work recording and Warp reconstruction share a playback clock. The bookmarks highlight
        visible movements. No score is linked to this replay.
      </p>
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
  const paired = !task || (seconds !== undefined && task.id === 'fr3-duo-01')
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
          <h3>{paired ? pairs[0].name : task.name + ' · Work video'}</h3>
          <button className="icon" onClick={close} aria-label="Close">
            <X size={21} />
          </button>
        </div>
        <Player
          id={task?.id ?? pairs[0].id}
          paired={paired}
          auto
          start={seconds ?? (task ? 0 : handoffStart)}
        />
        <p className="fine">
          {!paired
            ? task.id === 'AGI-TABLE'
              ? 'The first 30 seconds of the Work recording.'
              : 'Work demonstration from the task archive. It is separate from the submitted reconstructions.'
            : 'Visual comparison of Work and Warp footage. No linked score.'}
        </p>
      </div>
    </dialog>
  )
}
