import { useEffect, useRef, useState } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import type { Track } from './archive'
import { tick } from './audio'
import { stamp } from './catalog'
import { clips, file, type Demo } from './clips'

// One clip plays at a time across the page.
let current: (() => void) | null = null

function Clip({ demo }: { demo: Demo }) {
  const box = useRef<HTMLButtonElement>(null)
  // A clip with a poster loads its video only when first played. In the offline
  // file that is also when the embedded video is decoded.
  const [armed, arm] = useState(!demo.poster)
  const [wanted, want] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [length, setLength] = useState(demo.duration ?? 0)
  const [failed, fail] = useState(false)
  const sources = demo.pair ? [demo.pair.real, demo.pair.sim] : demo.video ? [demo.video] : []
  const posters = demo.pair ? [demo.poster, demo.pair.simPoster] : [demo.poster]
  const videos = () => Array.from(box.current?.querySelectorAll('video') ?? [])
  function stop() {
    videos().forEach((v) => v.pause())
    setPlaying(false)
    if (current === stop) current = null
  }
  async function start() {
    const [lead, ...rest] = videos()
    if (!lead) return
    current?.()
    current = stop
    if (lead.ended) lead.currentTime = 0
    rest.forEach((v) => (v.currentTime = lead.currentTime))
    try {
      await Promise.all(videos().map((v) => v.play()))
      setPlaying(true)
    } catch (e) {
      stop()
      if (e instanceof Error && e.name !== 'AbortError' && e.name !== 'NotAllowedError') fail(true)
    }
  }
  useEffect(() => {
    if (!armed || !wanted) return
    want(false)
    void start()
  }, [armed, wanted])
  useEffect(() => () => current?.(), [])
  function toggle() {
    tick()
    if (playing) stop()
    else if (armed) void start()
    else {
      arm(true)
      want(true)
    }
  }
  function follow(lead: HTMLVideoElement) {
    setProgress(lead.duration ? lead.currentTime / lead.duration : 0)
    // The simulation follows the recording's clock.
    for (const v of videos().slice(1))
      if (!v.seeking && Math.abs(v.currentTime - lead.currentTime) > 0.08)
        v.currentTime = lead.currentTime
  }
  const ended = progress >= 1
  return (
    <figure className={'demo' + (demo.pair ? ' paired' : '')} data-id={demo.id}>
      <button
        ref={box}
        className="demo-media"
        data-playing={playing}
        aria-label={(playing ? 'Pause ' : 'Play ') + demo.title}
        onClick={toggle}
      >
        {sources.map((path, i) => (
          <span className="demo-view" key={path}>
            <video
              muted
              playsInline
              preload={armed ? 'metadata' : 'none'}
              poster={posters[i] && file(posters[i])}
              src={armed ? file(path) : undefined}
              onError={() => {
                stop()
                fail(true)
              }}
              onLoadedMetadata={
                i ? undefined : (e) => setLength((known) => known || e.currentTarget.duration)
              }
              onTimeUpdate={i ? undefined : (e) => follow(e.currentTarget)}
              onEnded={
                i
                  ? undefined
                  : () => {
                      stop()
                      setProgress(1)
                    }
              }
            />
            {demo.pair && <em>{i ? 'Simulation' : 'Real world'}</em>}
          </span>
        ))}
        {!playing && (
          <span className="demo-play">
            {ended ? <RotateCcw size={16} /> : <Play size={16} fill="currentColor" />}
          </span>
        )}
        {length > 0 && <span className="demo-time">{stamp(length)}</span>}
        <i className="demo-progress" style={{ transform: `scaleX(${progress})` }} />
      </button>
      <figcaption>
        <b>{demo.title}</b>
        {demo.result && <span className="result-tag">{demo.result}</span>}
        <p title={demo.caption}>{failed ? 'Clip unavailable.' : demo.caption}</p>
      </figcaption>
    </figure>
  )
}

// A track's demo clips from src/data/demos.json. Renders nothing for a track without any.
export function Demos({ track }: { track: Track }) {
  const items = clips(track)
  if (!items.length) return null
  return (
    <div className="demos">
      <div className="demos-top">
        <h3>
          Demos <span>{items.length}</span>
        </h3>
        <small>Muted. Select a clip to play.</small>
      </div>
      <div className="demo-grid">
        {items.map((demo) => (
          <Clip key={demo.id} demo={demo} />
        ))}
      </div>
    </div>
  )
}
