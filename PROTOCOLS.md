# Robotics benchmark protocols

[Open the dashboard](https://openrsi.foundation/robotics/) · [Recording sources and notices](SOURCES.md)

These are historical snapshots. Each track uses its own inputs, outputs and score scale. Comparing raw scores across tracks would be misleading.

The dashboard tags each track with whose results it shows. Real2Sim and RUA Static report agent runs. RUA Dynamic reports a reference program. Generation reports a reference policy.

## Real2Sim

An agent receives the task specification and a Work demonstration. It reconstructs a scene and submits the MuJoCo model and bindings. The judge replays ten private Dev recordings. The dashboard shows the order of agent submissions, with a one-hour budget per task. The FR3 handoff and ball maze replay pairs demonstrate reconstruction independently of the scored submissions.

- **K replay** uses measured robot states. **D replay** uses recorded control inputs. Task-specific criteria determine the partial credit for interactions and evaluate negative controls when available.
- [Ladder2 archive](src/data/dec19.json) includes five manipulation tasks and one separate motion-response diagnostic. The towel task applies a calibration gate. The table task tests robot response only. The dashboard lists it last, apart from the reconstruction scores.
- [P8 archive](src/data/dec27.json) reports a physical score and a separate visual similarity measurement called Look. Missing observations are blank. Failed submissions cannot improve the best score even if a physical log survives.

## RUA Static

The agent works on individual manipulation problems with the original RoboWild evaluator. Each attempt starts from the same task layout. The run used Claude Opus 5.5 Max for eight hours per task. The agent receives the binary outcome. A retrospective analysis groups conditions into subgoals and reports mean progress on a 0–100 scale. It does not affect rewards. The interrupted 30-06 attempt has no official score.

[Task summaries](src/data/other.json) · [RoboWild](https://github.com/xlang-ai/RoboWild) · [Replay archive](https://rua-static-29.lemonyash128.chatgpt.site/)

## RUA Dynamic

TIDE football tasks evaluate a program under a streaming clock. The simulated world advances during computation. Each result in the dashboard reports the number of successful starts out of 16 for the fixed-pose reference program. Results for a separate coding agent pilot are excluded.

[Reference results](src/data/other.json)

## Generation

The agent designs a training environment in MuJoCo, trains a policy and submits the policy. The judge evaluates transfer on unseen terrain in a different engine. The table gives each course threshold and the reference policy’s best Dev score rounded to the nearest 0.05. The times are durations of a single judge round on eight CPUs.

[Courses and thresholds](src/data/other.json)
