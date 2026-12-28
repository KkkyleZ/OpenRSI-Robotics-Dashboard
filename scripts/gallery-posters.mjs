// Cut thumbnail strips from the published Work MP4s. No simulator or Dev input.
// Run once after changing the source footage, not on every site build.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const ids = new Set(
  ['dec19', 'dec27'].flatMap((key) =>
    JSON.parse(fs.readFileSync('src/data/' + key + '.json', 'utf8')).tasks.map((t) => t.id),
  ),
)
const lengths = {}
for (const id of ids) {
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
  // Ten equal intervals, each represented by its midpoint. The player uses the same fractions.
  const frame = 320 * 200 * 3
  const strip = Buffer.alloc(frame * 10)
  for (let n = 0; n < 10; n++) {
    const time = (length * (n + 0.5)) / 10
    const still = execFileSync('ffmpeg', [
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
    if (still.byteLength !== frame) throw Error('Missing thumbnail at ' + time + 's for ' + id)
    still.copy(strip, n * frame)
  }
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
  console.log(id, length)
}
fs.writeFileSync('src/data/lengths.json', JSON.stringify(lengths, null, 2) + '\n')
