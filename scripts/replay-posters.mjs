// Frontend thumbnails for the replay pairs that name a timeline sheet in
// src/data/demos.json. Left and right in each column use the same frame index.
// A frame on the sheet is 144 px high and as wide as the pair's picture size makes it.
// A pair that opens on a later frame also gets that frame as its two posters, so the
// picture does not change when the videos take over. No changes to the source media.
import { execFileSync as exec } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const demos = JSON.parse(fs.readFileSync('src/data/demos.json', 'utf8'))
for (const { poster, pair } of demos.filter((d) => d.pair?.timeline)) {
  const clips = ['public/' + pair.real, 'public/' + pair.sim]
  const lengths = clips.map((file) =>
    Number(
      exec('ffprobe', [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=nb_frames',
        '-of',
        'csv=p=0',
        file,
      ]),
    ),
  )
  if (!lengths[0] || lengths[0] !== lengths[1]) throw Error('Expected a matched pair')
  const frames = Array.from({ length: 24 }, (_, i) => Math.floor(((i + 0.5) * lengths[0]) / 24))
  const width = pair.width && pair.height ? Math.round((72 * pair.width) / pair.height) * 2 : 144
  const filter =
    "select='" +
    frames.map((i) => 'eq(n,' + i + ')').join('+') +
    "',scale=" +
    width +
    ':144,setsar=1,tile=24x1'
  exec('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    ...clips.flatMap((file) => ['-i', file]),
    '-filter_complex',
    '[0:v]' + filter + '[a];[1:v]' + filter + '[b];[a][b]vstack',
    '-q:v',
    '2',
    '-frames:v',
    '1',
    'public/' + pair.timeline,
  ])
  if (pair.start && poster && pair.simPoster)
    for (const [clip, still] of [
      [clips[0], poster],
      [clips[1], pair.simPoster],
    ])
      exec('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-i',
        clip,
        '-vf',
        "select='eq(n," + pair.start + ")'",
        '-q:v',
        '3',
        '-frames:v',
        '1',
        'public/' + still,
      ])
}
