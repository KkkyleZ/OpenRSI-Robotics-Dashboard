// Cut thumbnail strips from the published Work MP4s. No simulator or Dev input.
// A task with a replay pair in src/data/demos.json gets a strip of its pair instead:
// five moments, each as the recording and then the simulation at the same time.
// Run once after changing the source footage, not on every site build.
// With task ids as arguments only the strips of those tasks are cut and the list of
// clip lengths is left as it is.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const only = process.argv.slice(2)
const ids = new Set(
  ['dec19', 'dec27'].flatMap((key) =>
    JSON.parse(fs.readFileSync('src/data/' + key + '.json', 'utf8')).tasks.map((t) => t.id),
  ),
)
const frame = 320 * 200 * 3
function still(input, time) {
  const picture = execFileSync('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-ss',
    String(time),
    '-i',
    input,
    '-an',
    '-vf',
    'scale=320:200:force_original_aspect_ratio=increase,crop=320:200,setsar=1',
    '-frames:v',
    '1',
    '-pix_fmt',
    'rgb24',
    '-f',
    'rawvideo',
    'pipe:1',
  ])
  if (picture.byteLength !== frame) throw Error('Missing thumbnail at ' + time + 's of ' + input)
  return picture
}
function write(id, strip) {
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pixel_format',
      'rgb24',
      '-video_size',
      '320x200',
      '-i',
      'pipe:0',
      '-vf',
      'tile=10x1',
      '-frames:v',
      '1',
      '-q:v',
      '3',
      'public/media/' + id + '-strip.jpg',
    ],
    { input: strip },
  )
}
const paired = JSON.parse(fs.readFileSync('src/data/demos.json', 'utf8')).filter(
  (d) => d.track === 'real2sim' && d.pair?.frames && d.pair.fps,
)
for (const { id, pair } of paired) {
  if (only.length && !only.includes(id)) continue
  const length = pair.frames / pair.fps
  const strip = Buffer.alloc(frame * 10)
  for (let n = 0; n < 5; n++) {
    const time = (length * (n + 0.5)) / 5
    still('public/' + pair.real, time).copy(strip, 2 * n * frame)
    still('public/' + pair.sim, time).copy(strip, (2 * n + 1) * frame)
  }
  write(id, strip)
  console.log(id, length, 'pair')
}
const lengths = {}
for (const id of ids) {
  if (only.length && !only.includes(id)) continue
  const input = 'public/media/' + id + '.mp4'
  const length = Number(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=duration',
      '-of',
      'csv=p=0',
      input,
    ]),
  )
  if (!(length > 0)) throw Error('Missing duration for ' + id)
  lengths[id] = length
  if (paired.some((d) => d.id === id)) continue
  // Ten equal intervals, each represented by its midpoint. The player uses the same fractions.
  const strip = Buffer.alloc(frame * 10)
  for (let n = 0; n < 10; n++) still(input, (length * (n + 0.5)) / 10).copy(strip, n * frame)
  write(id, strip)
  console.log(id, length)
}
if (!only.length) fs.writeFileSync('src/data/lengths.json', JSON.stringify(lengths, null, 2) + '\n')
