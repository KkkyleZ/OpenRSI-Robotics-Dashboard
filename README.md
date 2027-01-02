# OpenRSI Robotics

[**Open the live dashboard**](https://openrsi.foundation/robotics/?v=0.9.0) · [Watch the motion tour](https://github.com/OpenRSI-Foundation/OpenRSI-Robotics-Dashboard/releases/download/v0.9.0/OpenRSI-Robotics.mp4) · [Download the interactive dashboard](https://github.com/OpenRSI-Foundation/OpenRSI-Robotics-Dashboard/releases/download/v0.9.0/OpenRSI-Robotics.html) · [Task protocols](PROTOCOLS.md) · [Data and credits](SOURCES.md)

Open the downloaded HTML in a desktop browser. The file includes the interface, video, fonts and sounds. It runs offline. This is a research preview using archived results. The final benchmark cohort is still open.

[![Real2Sim dashboard with the studio cover turning into a blueprint drawing](docs/preview.png)](https://openrsi.foundation/robotics/?v=0.9.0)

## Cover animation

The [studio cover](docs/hero-studio.md) keeps the left wrist and gripper in focus while the other arm turns into a drawing. It is rendered from real arm models and alternates three of them, one per cycle, each holding the same cube: a Franka Panda with a Robotiq 2F-85 first, then a Franka FR3 with the Franka Hand and an AgileX Piper. With reduced motion only the first is shown. The five orange lines in the numeral follow the cover scan. A drafting pass sweeps across the letters in Sim in time with the arms. The cover moves from particles to studio artwork, a technical drawing and a field of type. The small circular control pauses or resumes the sequence. Select the orange cube to see a synchronized loop of the real handoff and simulation. The cover effects are illustrative. The site respects reduced motion, with a simpler scan on devices without WebGL 2.

## Four tracks

A strip of four cards sits under the cover on every tab. Each card names a track, what it tests, its size and who was evaluated. Select a card to switch track, as in the navigation. The same tag appears next to each track heading. **Agent run** carries the model name. **Reference program** and **Reference policy** mark results that belong to a reference supplied with the benchmark. The counts on the cards are computed from the data files in `src/facts.ts`.

## [Task gallery](https://openrsi.foundation/robotics/?v=0.9.0#gallery)

Each ring shows ten moments in one Work clip. The first five rings belong to the tasks with a replay pair and show both worlds: five moments, each as the recording and then its simulation, tagged **Real** and **Sim**. The rings rotate independently and realign every twelve seconds. Drag one horizontally to select a task and turn its ring. Release to snap the recordings into alignment. The blue drawing on the right is a stylized view of the same footage. Selecting a moment holds it for a few seconds before rotation resumes. **Pause** holds the current view. With reduced motion enabled, select **Rotate** to start it. Select a row for a larger preview on desktop, hover over a moment, or click the front tile to open the video at that time. For a paired task the preview and the player show the recording and the simulation side by side on one clock. On a keyboard, use left and right to change the moment and up and down to select a task. On a phone, tap a ring or use the task selector.

Open **Filters** to search or combine arm count, end effector and object type. Arm count describes the robot station. The object tag refers to what the robot manipulates. For instance, the towel is deformable, while the bed in the room cleanup scene is part of the setting. Searching also matches the robot model or task ID.

[![Rings of recorded and simulated task footage in the Real2Sim gallery](docs/gallery.png)](https://openrsi.foundation/robotics/?v=0.9.0#gallery)

**View scores** takes you to the selected task in Run explorer. G518 appears once in the gallery and has three separate runs. Use the archive menu to compare them. Table reset (AGI-TABLE) appears as Robot response in its run because only motion response was measured.

## A short tour

1. Select **Watch replay** to compare the recording of the handoff and an agent's simulation of it from the lift at 7.17 seconds. Seek back to watch from the beginning. The view selector starts on **Side by side**. Drag the divider in **Wipe**, or use **Blend** to vary the opacity of the simulated view. The video pairs are examples without linked scores.
2. Choose a task in **Run explorer**. Use **Play curve** to walk through submissions, or focus the chart and use the arrow keys. The orange marker identifies the first round to reach the best positive score. On wide screens, miniature traces show valid submissions on the same 0–1 scale, with gaps for missing scores. Toggle a legend entry to isolate a series. Open **Submission log** for exact round status. Terms with a dotted underline or an info mark, such as K and D replay, negative controls, Look and the archive names, show a short hint on hover, focus or tap.
3. Run explorer opens on the archive that covers the most tasks, the 21-task December 20 Ladder2 run. A line under the heading gives its caveat: for 17 of the 21 tasks the agent saw extra process feedback while searching, and each round was rescored afterwards. The date menu lists archives newest first. Use it to switch to the five-task December 27 P8 run or the six-task December 19 archive. Tasks are listed by best valid score, highest first, so each archive opens on its strongest curve. Tasks without a valid score follow. A robot response measurement comes last under its own label, apart from the reconstruction scores. A long task list scrolls next to the chart. A task without a published Work clip shows a plain tile and no Work video button. If Replay studio has a pair for such a task, its tile is a frame of that recording, and **Replay pair** opens the pair there. The CSV button exports all rows in the selected archive. Missing values remain empty. A physical log from a failed submission never enters the best score.
4. Scroll to **Replay studio** to compare five pairs: the handoff, a dishwasher key, a towel fold, a toiletry restock and a coin into a slot. The handoff is tagged **Agent reconstruction** with the name of the model: an agent built that simulation in a one-hour run. The dishwasher key and the towel fold are tagged **Reference reconstruction**: the benchmark's reference model replays a recording, and no agent is involved. The toiletry restock and the coin into a slot are tagged **Fitted reconstruction**: each is a model built for this page from the recording shown, outside the benchmark, with no linked score. Each pair opens on a bookmarked moment: the handoff, the towel fold, the toiletry restock and the coin into a slot side by side, the dishwasher key in **Wipe** with the divider across the gripper. The towel fold is another take than the towel clip in the gallery. The opening pair loads its videos once the studio comes near the screen. The diamonds on the time ruler jump to bookmarked frames. On a phone, a bookmark that would touch its neighbour is left out. On desktop, hover over the timeline to preview a corresponding pair of sampled frames. The preview time belongs to the sample. Seeking still uses the full recording. With the ruler focused, use the arrow keys to step one frame in a paired recording, or Shift and an arrow key to move one second. Frame numbers start at zero. Image overlays are visual aids only. The sound control enables optional interface cues. Media playback stays muted.

The other tracks contain a searchable 29-task RUA Static archive, two RUA Dynamic pilots and nine environment-generation courses. Each keeps its own protocol and scale. RUA Static starts with six clips of first solved rounds. RUA Dynamic lists the reference program and a stand-still baseline under both clocks. Generation shows recorded agent trials above the reference table: four courses against the reference policy, and the Go2 depth course round by round with its pass line and reference level. On a phone each table row stacks, so every result stays on screen under its label.

A track with demo clips shows them in a grid above its table, and under the player in Replay studio for Real2Sim. Clips are muted and start on click. One clip plays at a time. A track without clips shows no grid.

## Run or build

Use Node.js 22.12+ and npm. The browser checks use installed Google Chrome via Playwright Core.

```sh
npm ci
npm run dev
npm run build
npm run check
npm run check:motion
npm run check:gallery
```

- `dist/index.html` is the static web entry. Serve it with the adjacent assets.
- `dist/OpenRSI.html` opens locally with its adjacent media directory.
- `dist/OpenRSI-Robotics.html` is the self-contained download. It loads embedded media on demand and includes third-party notices.
- `URL=http://127.0.0.1:5173/ npm run check` exercises the web version while the development server is running.

The frontend is read-only. It has no backend, API keys, analytics or simulator dependency. Assets load relative to the page, including under a subpath. Artwork in each header is illustrative.

## Updating the preview

Keep batches separate when the verifier or agent changes. Add an archive under `src/data` and register it in `src/archive.ts` with its snapshot time. The date menu lists archives newest first, and Run explorer opens on the one that covers the most tasks. Each task has an ordered list of rounds. Only valid scores contribute to a best-so-far curve. Keep failed submissions in order with null scores. An archive that records valid rounds only says so in `unit`, and `flagged` shows its `about` caveat as a line in Run explorer. Add licensed Work posters and videos under `public/media`, with one filename stem per task ID. A task without a clip there shows a plain tile and no Work video button. Pair a reconstruction only when its recording and timing have been checked. Update the documentation, browser checks and credits with the new cohort.

For a new batch, add the archive key to `scripts/gallery-posters.mjs` and the hardware and object labels to `src/catalog.ts`. Run `node scripts/gallery-posters.mjs` with FFmpeg and ffprobe installed to extract the ten midpoint thumbnails from each public Work clip and record its duration. A task with a replay pair gets five moments of its pair instead, each as the recording and then the simulation. Name task ids after the command to cut only their strips. Use `node scripts/replay-posters.mjs` to refresh the matched preview frames for every replay pair that names a timeline sheet. For a pair with a `start` frame it also writes that frame as the pair's two posters, so the picture stays the same when the videos take over. Review the gallery checks if the task count changes.

Replay pairs and demo clips are listed in `src/data/demos.json`. An entry has `track`, `id`, `title`, `caption` and a `video` path under `public/`, with optional `result`, `poster` and `duration` in seconds. `result` is shown as written. Keep it to a few words. A longer one takes its own line under the title. The caption is shown in full. Keep it to a sentence or two and say there when a clip is not at the recorded speed. An entry with `pair: { real, sim }` plays a recording and its simulation on one clock. A Real2Sim pair joins the Replay studio list. It may add `simPoster`, `frames`, `fps`, bookmarks in `cues` and a `timeline` sheet, and a `note` for the line under the player. Without `frames` the player seeks by time only. `width` and `height` give the picture size of both videos in pixels. The player and the timeline sheet take their shape from them, and a wide pair stacks its side view on a phone. Without them the picture is laid out square. `start` is the frame the pair opens on. `view` is the comparison view it opens in: `side`, `wipe` or `blend`, and side by side without it. `divider` places the wipe divider, in percent of the picture width from the left. A `label` such as Reference reconstruction says whose reconstruction a pair shows when it is not an agent's, and appears next to the Replay studio heading. `agent` names the model of the agent that built the simulation of a pair, and shows there as Agent reconstruction. Files use the same naming rule as the rest of `public/media`. `npm run check` fails when an entry names a missing file. List the source and terms of each new clip in [SOURCES.md](SOURCES.md).

Recorded agent trials for a track without an archive are in `src/data/trials.json`: the comparison rows, the round series, the pass line, the reference level and the weak points shown under them. `src/Plot.tsx` draws the score chart for both Run explorer and the trial series.

Everything placed for a particular cover picture is in `src/cover.ts`: the corner brackets, the leader lines, the cube outline and its button, in picture units. Retune it when a picture changes. `covers.real2sim.images` may list several pictures of identical framing. The cover then shows the next one on each cycle. The first entry is the default picture, the only one shown with reduced motion. `index.html` preloads it, with the same cache key as its `stamp` in `src/cover.ts`. A new file name also belongs in the list of published files in `scripts/publish-pages.mjs`.

This repository contains noncommercial and share-alike source material. Check the terms for each asset before reuse. The dataset contains no private Dev recordings. See [SOURCES.md](SOURCES.md) for measurement boundaries and attribution.

## Publishing

The public site lives at [openrsi.foundation/robotics](https://openrsi.foundation/robotics/?v=0.9.0). Its [Pages repository](https://github.com/OpenRSI-Foundation/robotics) contains the web distribution. The source, offline build workflow and archive notes live here.

After reviewing content and pushing main, a maintainer with write access to the Pages repository can run `npm run deploy:pages`. This builds and checks the viewer, then pushes an allowlisted static site to the Pages repository. The offline HTML downloads and the source checkout stay out of the web distribution. Verify the live URL after the Pages build with `URL=https://openrsi.foundation/robotics/ npm run check`.
