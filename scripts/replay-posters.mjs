// Frontend thumbnails, from the two already-published pairs only. Left and right
// in each column use the same frame index. No changes to the source media.
import { execFileSync as exec } from 'node:child_process'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
for (const id of ['fr3-duo-01', 'G004']) {
  const base = 'public/media/' + id
  const clips = [base + '.mp4', base + '-sim.mp4']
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
  const filter =
    "select='" + frames.map((i) => 'eq(n,' + i + ')').join('+') + "',scale=144:144,setsar=1,tile=24x1"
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
    base + '-timeline.jpg',
  ])
}
