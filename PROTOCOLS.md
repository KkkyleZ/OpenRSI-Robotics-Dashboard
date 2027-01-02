# Robotics benchmark protocols

[Open the dashboard](https://openrsi.foundation/robotics/) · [Recording sources and notices](SOURCES.md)

These are historical snapshots. Each track uses its own inputs, outputs and score scale. Comparing raw scores across tracks would be misleading.

The dashboard tags each track with whose results it shows. Real2Sim and RUA Static report agent runs. RUA Dynamic reports a reference program. Generation reports a reference policy and, under a separate tag, recorded agent trials.

## Real2Sim

An agent receives the task specification and a Work demonstration. It reconstructs a scene and submits the MuJoCo model and bindings. The judge replays ten private Dev recordings. The dashboard shows the order of agent submissions, with a one-hour budget per task. The handoff replay pair shows a model that an agent built in a one-hour run outside the archives shown here, with no linked score. The towel fold and dishwasher key pairs each replay the benchmark's reference reconstruction on a Work recording. They are not agent results. The toiletry restock and coin into a slot pairs each replay a reconstruction that was fitted to its Work recording for this page, outside the benchmark. They have no score.

- **K replay** uses measured robot states. **D replay** uses recorded control inputs. Task-specific criteria determine the partial credit for interactions and evaluate negative controls when available.
- [Ladder2 archive](src/data/dec19.json) includes five manipulation tasks and one separate motion-response diagnostic. The towel task applies a calibration gate. The table task tests robot response only. The dashboard lists it last, apart from the reconstruction scores.
- [Ladder2-21 archive](src/data/dec20.json) covers 21 tasks in a separate run of 20 December with the same model and a fixed Ladder2 judge. For 17 of the 21 tasks the agent saw extra process feedback while searching, and each round was rescored afterwards. The other four used the native protocol. Scores iterate on the same ten Dev replays and say nothing about unseen recordings. Several tasks score only part of the task. Only valid rounds are listed. The fridge restock task tests robot response only and is listed last. Run explorer opens on this archive because it covers the most tasks.
- [P8 archive](src/data/dec27.json) reports a physical score and a separate visual similarity measurement called Look. Missing observations are blank. Failed submissions cannot improve the best score even if a physical log survives.

## RUA Static

The agent works on individual manipulation problems with the original RoboWild evaluator. Each attempt starts from the same task layout. The run used Claude Opus 5.5 Max for eight hours per task. The agent receives the binary outcome. A retrospective analysis groups conditions into subgoals and reports mean progress on a 0–100 scale. It does not affect rewards. The interrupted 30-06 attempt has no official score.

Six demo clips above the table show the first solved round of six tasks from the head camera, at 3× the recorded speed.

[Task summaries](src/data/other.json) · [Clip sources](SOURCES.md#work-video-and-render-provenance) · [RoboWild](https://github.com/xlang-ai/RoboWild) · [Replay archive](https://rua-static-29.lemonyash128.chatgpt.site/)

## RUA Dynamic

TIDE football tasks evaluate a program under two clocks. Under the streaming clock the simulated world advances during computation. This is the reward. Under the stepped clock the world waits for the program. Each result in the dashboard reports the number of successful starts out of 16 private starts, for the fixed-pose reference program and for a baseline that holds the start pose. Both tasks can be solved without looking at the ball, so they check the integration and do not measure what streaming costs. The clearance episode is cut to 8 s of world time. The numbers were measured on one development machine, and streaming timing depends on its load. One coding agent trial on football/save is shown apart from these rows, as a trial and not a benchmark result: a one-hour run of 27 December 2026 outside the benchmark harness, in which the agent submitted three programs. Each program was judged again on all 16 private starts, and replayed on all 1,000 starts of the task outside the streaming clock. Its weak points are printed with it.

[Reference and baseline results](src/data/other.json) · [Agent trial](src/data/trials.json)

## Generation

The agent designs a training environment in MuJoCo, trains a policy and submits the policy. The judge evaluates transfer on unseen terrain in a different engine. The table gives each course threshold and the reference policy’s best Dev score rounded to the nearest 0.05. The times are durations of a single judge round on eight CPUs.

The dashboard also shows recorded agent trials, tagged with the model as recorded: Claude Opus, version not recorded. One run on each of four courses is set against the reference policy on the same batch of courses, with the pass line of the package version tried. The Go2 depth course shows every submitted round of two trials next to the pass line and the reference level. Those scores are from 192 trial courses drawn like the judged ones with another seed.

The trials have recorded weak points. There is one run per course, on an earlier package version. They used a separate tool with the budget of an official run, not the benchmark harness. They were not fully blind: the tool showed the agent an index of notes and the titles of recent commits, and the second Go2 agent saw the first trial's Dev scores. Scores come from a separate batch of courses, not the hidden Test set, with two decimals as recorded. The hand result is 0.27 against a pass line of 0.25. Both Go2 trials ran before package version 0.4.0, when every gap was 0.5 m deep. Two rounds less than about 0.078 apart cannot be told apart on that course.

[Courses and thresholds](src/data/other.json) · [Agent trials](src/data/trials.json)
