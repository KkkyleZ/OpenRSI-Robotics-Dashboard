# Studio handoff

The Real2Sim cover shows a robot arm holding an orange cube while a second arm, drawn as a wireframe, reaches for it. It is rendered from real robot models. Three pictures of identical framing alternate on the cover, one per cover cycle, each with a different arm holding the same cube in the same place.

| Picture                                                     | Robot                                     | Model files                                                    | Licence                  |
| ----------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------- | ------------------------ |
| [hero-studio.webp](../public/hero-studio.webp), the default | Franka Panda with a Robotiq 2F-85 gripper | `franka_emika_panda/panda_nohand.xml`, `robotiq_2f85/2f85.xml` | Apache-2.0, BSD-2-Clause |
| [hero-studio-fr3.webp](../public/hero-studio-fr3.webp)      | Franka FR3 with the Franka Hand           | `franka_fr3/fr3.xml`, `franka_emika_panda/hand.xml`            | Apache-2.0               |
| [hero-studio-piper.webp](../public/hero-studio-piper.webp)  | AgileX Piper                              | `agilex_piper/piper.xml`                                       | MIT                      |

The models come from MuJoCo Menagerie at commit `c78175e250ba36b0c131b8886bdce64eb77bb22a`. The FR3 model has no hand at that commit, so the Franka Hand of the Panda model is mounted on its flange. The default picture is shown first. It is the only one shown with reduced motion, the one `index.html` preloads and the page's social image.

The [RUA Static cover](../public/static.webp) is rendered the same way. It shows the whole Dexmate Vega, the robot in the Static clips: wheeled base, folding torso, head, both arms and two-finger grippers. The robot bows on its torso and pinches a glass ball from a low pedestal with one gripper, the other arm held open above it. The model is `robots/humanoid/vega_1/vega_1_gripper.urdf` with its visual meshes from the Dexmate URDF collection (`dexmate-urdf`) 0.8.3, Apache-2.0, Copyright 2025 Dexmate Inc.

The [RUA Dynamic cover](../public/dynamic.webp) is rendered the same way. It shows a Unitree G1 with its two three-finger hands kicking a football. The model is `unitree_g1/g1_with_hands.xml` from the same MuJoCo Menagerie commit, BSD-3-Clause.

Only the Generation cover is still the earlier AI-generated editorial illustration.

## How the renders are made

Every pose is set by hand. No recorded robot data is read. MuJoCo poses each Menagerie model, and a small URDF reader poses the Vega. Blender Cycles then path traces the scene on a pure white backdrop. In the Real2Sim pictures the opening of the left gripper is solved so that its fingers just close on the cube, and no part of a robot mesh lies inside the cube. The G1 stands on its right foot with the sole flat on the ground, and the football lies just ahead of its left toe. The orange cube, ball and football, the light and the ground glow are original. So is the dark face plate set inside the hoop of the G1's head mesh. The right-hand arm of each Real2Sim picture is a drawing of the same model in the same scene: a light fill, section lines and dark outlines. Lettering and emblems in the model meshes are left out or painted over, so the pictures carry no text.

The licence texts are in the [cover notice](../public/credits/covers-NOTICE).

## Framing

The overlays drawn on the Real2Sim picture are placed in [cover.ts](../src/cover.ts), in units of a 1500 by 1000 frame. A replacement must keep this framing, or those positions need retuning. Pictures that keep it can alternate on the cover.

- Each picture is 1536 by 1024, a 3:2 landscape on white, without text.
- The cube sits at the same place in all three pictures. Its centre is 49.2% across and 61% down, and its outline in `cover.ts` lies within 4 px of the rendered cube.
- The finger tips of both grippers sit at the same place in all three pictures.
- The left pin at (473, 478) lies on the gripper in all three pictures. The right pin at (1011, 448) lies on the drawn gripper.

The corner brackets of the RUA Static cover frame the ball, whose centre is at (490, 707) in the same units. Those of the RUA Dynamic cover frame the football at (405, 590), where the ball of the earlier cover was.

## Earlier covers

Up to v0.9.0 all four covers were AI-generated illustrations. The Real2Sim one was edited from [an earlier generated cover](../public/hero.webp) that is kept in `public/` and no longer shown. Its edit prompt is in the history of this file.
