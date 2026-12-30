# Sources and media credits

This public, noncommercial research preview uses archived scores and representative Work recordings. Each video and thumbnail, including edited excerpts and transcoded copies, is distributed under the terms listed below for the original asset. AgiBot adaptations retain CC BY-NC-SA 4.0. No private Dev recordings or hidden evaluation states are distributed.

## Archived scores

- [19 December 2026](src/data/dec19.json) contains 132 completed submissions from the ten-dev-1219 archive. The source records were rounds.csv, metadata.yaml and the report audits. The code revisions are 2f7c79f and 9dd9e64. The five Ladder2 tasks account for 106 submissions. AGI-TABLE contributes another 26 measurements of robot response only. The model used high reasoning effort. One hour per task, one Work demonstration, ten Dev replays and no Test split.
- [27 December 2026](src/data/dec27.json) contains a snapshot of the five-task P8 A archive at 07:31 UTC. The model used max reasoning effort. 80 of 179 submissions have valid scores. Five battery task submissions failed verification. G006 and N005 lost their visual measurements to AV1 decoding failures in this batch. A retained physical log does not establish a valid overall score. The preview does not merge in later retries.
- Both runs use GPT-6.3 Astra. The active archive determines which submissions appear. A best score is the maximum valid submission score in that task and archive. The delta uses the first submission, if valid. Values are rounded to three decimal places for display. Downloads retain recorded precision and preserve blanks.
- [Other tracks](src/data/other.json) summarize [RUA Static](PROTOCOLS.md#rua-static), [RUA Dynamic](PROTOCOLS.md#rua-dynamic) and [Generation](PROTOCOLS.md#generation). Static names are condensed from the original RoboWild task instructions. The unsubmitted 30-06 trace has no official result.

## Work video and render provenance

Each task uses a representative archive Work clip. These illustrations are independent of the particular round selected on the chart. Sources are resolved from the [Work collection](https://huggingface.co/datasets/Embodied-RSI/OpenRSI-Real2Sim/tree/2c9808c7083bebbdc6d27ae260cc21d9a0d0ca40) and its task provenance records. Video is muted. MP4s were remuxed or transcoded to H.264 at up to 30 fps, without original metadata. Thumbnails are extracted frames. The gallery strips show the midpoint of each tenth of the published MP4, resized and center-cropped for preview. A strip describes one recording. Its ten moments do not represent ten episodes or submissions. The full player preserves the recorded framing. Hardware and object filters describe the workstation and primary manipulated object for each demonstration.

| Tasks | Upstream | Terms |
| --- | --- | --- |
| fr3-duo-01 and G004 | [RobotControlStack, DuoBench](https://huggingface.co/datasets/RobotControlStack/duobench/tree/004104a2d29d048122bb32ec588010250f3c70a6) | Apache-2.0 |
| G518 | [X-Humanoid, RoboMIND2.0-Agilex](https://www.modelscope.cn/datasets/X-Humanoid/RoboMIND2.0-Agilex) | Apache-2.0 |
| D050 | [zekaiwang, trex_dataset](https://huggingface.co/datasets/zekaiwang/trex_dataset/tree/8b478400a9167d59ede0fdbfea616cb5e9791885) | [MIT](public/credits/trex-MIT.txt) |
| G006 | [IPEC Community, FurnitureBench](https://huggingface.co/datasets/IPEC-COMMUNITY/furniture_bench_dataset_lerobot/tree/00ce24057a680b7e8f10aab3e6203edf21499384) | Apache-2.0 |
| AGI-BED, AGI-TABLE (30 second excerpt) and N005 | [AgiBot World 2026](https://huggingface.co/datasets/agibot-world/AgiBotWorld2026/tree/95b159a10305a0385f369aba5d4b16242526d17b) | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| D001 and D029 | [Sharpa Robotics, SharpaDex](https://huggingface.co/datasets/Sharpa-Robotics/SharpaDex-v1.0/tree/549f933019c4bbe0c7fe3788c8a1a1005b88d9ef) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| R04062 | [NVIDIA, Cosmos3-DROID](https://huggingface.co/datasets/nvidia/Cosmos3-DROID/tree/5c11a20accb11497270a5247a7f1e66ad04c956c) | [OpenMDW 1.1](public/credits/OpenMDW-1.1.txt) |

Replay pairs and demo clips are listed in [demos.json](src/data/demos.json). It holds the two replay pairs below. The two timeline sheets use 24 equally spaced frame pairs from the archived playback files. Each column contains the Work video and its simulation at the same frame index. The thumbnails follow the terms of the corresponding recordings.

The FR3 simulation is the archived HD head-camera Warp replay from revision dfdd18e. G004 uses the archived Module 2 candidate 17c9d31e. Their corresponding Work videos have the same frame counts and 30 fps. They are examples of reconstruction, with no mapping to any scored submission or evidence of task success. See [FR3](public/credits/NOTICE), [Apache-2.0](public/credits/LICENSE.fr3) and [G004](public/credits/G004-NOTICE) notices.

## Design and sound

The [OpenRSI Foundation](https://openrsi.foundation/) provides the [official mark](https://openrsi.foundation/brand-mark.svg) and [favicon](https://openrsi.foundation/favicon.svg). Its typographic animation inspired the moving glyphs in the cover. The task previews and synchronized comparison also draw on the presentation of [RoboDojo](https://robodojo-benchmark.com/) and [Momentum](https://www.real2sim.bot/). Only the archive recordings credited above appear in this dashboard.

The transition from a studio illustration to a line drawing takes inspiration from [Visual Turing Test by Wenhao Chai](https://wenhaochai.com/blogs/visual-turing-test.html). The drawing is a screen-space treatment of our existing cover artwork. It contains no measured geometry. The Vibe Motion animation principles, Pixel2Motion and ruler progress references informed the original interface motion.

The rotating task selector was inspired by the [RUA-R1 task gallery](https://rua-r1.github.io/tasks.html#rollouts-robodojo-03). It uses the Work clips listed above.

The four headers use original AI-generated editorial illustrations, including the [studio handoff](docs/hero-studio.md). They show the research themes and are separate from the recorded evidence. The Real2Sim cover switches on request to the same archived handoff footage as Replay studio. The animated cube outline, leader lines and particle cloud belong to the cover artwork. Their positions are tuned by hand to each picture in [cover.ts](src/cover.ts) and measure nothing. Video bookmarks and opacity controls are viewing aids. Interface sounds are opt-in. The CC0 effects are from Freesound, [Wooden Click by BenjaminNelan](https://freesound.org/people/BenjaminNelan/sounds/321083/) [Button Click / Selection by aphom000](https://freesound.org/people/aphom000/sounds/623175/), and [whoosh_short_mid by DJT4NN3R](https://freesound.org/people/DJT4NN3R/sounds/449996/) (trimmed and level adjusted).

The dashboard uses Geist, IBM Plex Mono, Lucide, and React. [Notices](public/credits/) accompany the download. Motion and sound references include [Video Shotcraft](https://github.com/vincentwei1021/video-shotcraft) and [Sound](https://github.com/vibe-motion/sound). Site references include [Momentum Real2Sim](https://www.real2sim.bot/), [OpenRSI Physics](https://openrsi.foundation/openrsi-physics/), [Physical Intelligence](https://www.pi.website/) and [Figure](https://www.figure.ai/).
