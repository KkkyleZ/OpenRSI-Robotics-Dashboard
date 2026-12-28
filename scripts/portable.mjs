// Ship the same interface as a file://-compatible entry alongside its media.
import fs from 'node:fs'
const html = fs.readFileSync('dist/index.html', 'utf8')
const read = (_, src) => fs.readFileSync('dist/' + src, 'utf8')
const portable = html
  .replace(
    /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
    (...args) => '<style>' + read(...args) + '</style>',
  )
  .replace(
    /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
    (...args) =>
      '<script type="module">' + read(...args).replace(/<\/script/gi, '<\\/script') + '</script>',
  )
if (!portable.includes('<style>') || !portable.includes('<script type="module">'))
  throw Error('Unexpected Vite output')
fs.writeFileSync('dist/OpenRSI.html', portable)

// A self-contained edition for private review. Decode clips only on demand.
const mime = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  svg: 'image/svg+xml',
}
const store = {}
for (const file of fs.readdirSync('dist', { recursive: true })) {
  const type = mime[file.split('.').at(-1)]
  if (type) store['./' + file.replaceAll('\\', '/')] = [type, fs.readFileSync('dist/' + file, 'base64')]
}
const loader = `<script>
  (() => {
    const cache = new Map()
    const store = ${JSON.stringify(store)}
    window.openRSIAsset = key => {
      if (!store[key]) throw Error('Missing embedded asset '+key)
      if (cache.has(key)) return cache.get(key)
      const [type,base64] = store[key]
      const bytes = atob(base64)
      const data = new Uint8Array(bytes.length)
      for(let i=0; i<bytes.length; i++)data[i]=bytes.charCodeAt(i)
      const url = URL.createObjectURL(new Blob([data],{type}))
      cache.set(key,url)
      return url
    }
  })()
</script>`
const single = portable
  .replace(/<link rel="preload"[^>]*>/, '')
  .replace('./mark.svg?foundation', 'data:image/svg+xml;base64,' + store['./mark.svg'][1])
  .replace('</head>', () => loader + '</head>')
fs.writeFileSync('dist/OpenRSI-Robotics.html', single)

const notices = ['SOURCES.md', ...fs.readdirSync('public/credits').map((f) => 'public/credits/' + f)]
  .map((f) => f + '\n\n' + fs.readFileSync(f, 'utf8'))
  .join('\n\n')
fs.appendFileSync(
  'dist/OpenRSI-Robotics.html',
  '\n<!--\n' + notices.replaceAll('-->', '-- >') + '\n-->\n',
)
