import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'

const remote = 'https://github.com/OpenRSI-Foundation/robotics.git'
const source = 'https://github.com/OpenRSI-Foundation/OpenRSI-Robotics-Dashboard'
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
const commit = git('.', 'rev-parse', 'HEAD')
assert.equal(
  git('.', 'status', '--porcelain'),
  '',
  'Commit and push the reviewed changes before publishing',
)
assert.equal(
  git('.', 'ls-remote', 'origin', 'refs/heads/main').split(/\s/)[0],
  commit,
  'Publish only a pushed main commit',
)
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'robotics-pages-'))
try {
  git(work, 'clone', '--depth=1', remote, '.')
  const staged = [
    'index.html',
    'mark.svg',
    'hero.webp',
    'static.webp',
    'dynamic.webp',
    'generation.webp',
    'press.mp3',
    'select.mp3',
    'sweep.mp3',
  ]
  for (const dir of ['assets', 'credits', 'media']) {
    for (const file of fs.readdirSync('dist/' + dir)) {
      if (dir === 'assets') assert(/^index-[a-zA-Z0-9_-]+\.(css|js)$/.test(file))
      if (dir === 'media') assert(/^[a-zA-Z0-9-]+\.(jpg|mp4)$/.test(file))
      if (dir === 'credits') assert(/^[a-zA-Z0-9.-]+$/.test(file))
      staged.push(dir + '/' + file)
    }
    fs.rmSync(path.join(work, dir), { recursive: true, force: true })
    fs.mkdirSync(path.join(work, dir))
  }
  for (const name of staged) {
    const file = path.join('dist', name)
    assert(fs.lstatSync(file).isFile())
    fs.copyFileSync(file, path.join(work, name))
  }
  fs.writeFileSync(path.join(work, '.nojekyll'), '')
  fs.writeFileSync(
    path.join(work, 'README.md'),
    [
      '# OpenRSI Robotics',
      '',
      '[Open the dashboard](https://openrsi.foundation/robotics/) · [Source](' +
        source +
        ') · [Protocols](' +
        source +
        '/blob/' +
        commit +
        '/PROTOCOLS.md) · [Media credits and licenses](' +
        source +
        '/blob/' +
        commit +
        '/SOURCES.md)',
      '',
      'This is the static GitHub Pages distribution of the noncommercial research preview. The results are historical. Each recording and adaptation retains the original terms, including CC BY-NC-SA 4.0 for the AgiBot assets and CC BY-NC 4.0 for SharpaDex. See the linked credits and the [notices](credits/) for details.',
      '',
      'Built from [' + commit.slice(0, 8) + '](' + source + '/commit/' + commit + ').',
      '',
    ].join('\n'),
  )
  git(work, 'add', '-A')
  if (git(work, 'status', '--porcelain')) {
    git(
      work,
      '-c',
      'user.name=OpenRSI Robotics',
      '-c',
      'user.email=noreply@users.noreply.github.com',
      'commit',
      '-m',
      'Publish robotics dashboard from ' + commit.slice(0, 8),
    )
    git(work, 'push', 'origin', 'HEAD:refs/heads/main')
  }
  console.log('Pages revision', git(work, 'rev-parse', 'HEAD'))
} finally {
  fs.rmSync(work, { recursive: true, force: true })
}
