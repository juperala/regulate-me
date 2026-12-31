# Plan

## Goal
A player can take an NH35 that runs badly, read the timegrapher, correct beat error and rate, and explain why each adjustment worked.

The first release covers the NH35 and levels 1-3 only.

## Status

| Milestone | State |
|---|---|
| 0 Setup | Done; CI has not run on GitHub yet |
| 1 Simulation | Done |
| 2 Timegrapher | Done; owner has not judged it yet |
| 3 Regulating organ | Built; frame rate not measured on a real phone |
| 4 Full NH35 and sound | First version; owner has not judged the likeness |
| 5 Release | Playable on GitHub Pages |
| ETA 2824-2, Sellita SW200-1 | First versions; owner has not judged the likeness |

What comes next is in `docs/BACKLOG.md`.

## Milestones

### 0. Project setup
Vite, strict TypeScript, Vitest, Playwright and CI.
**Done when:** one unit test and one browser test pass in CI.

### 1. Simulation core
Implement `docs/SIMULATION.md` with no graphics.
**Done when:** all reference values pass and the same seed always gives the same result.

### 2. Timegrapher
Canvas trace with rate, amplitude, beat error and a lift angle setting. Plain sliders stand in for the levers.
**Done when:** levels 1-3 can be played with sliders. This is the point to judge whether the game teaches anything.

### 3. Regulating organ prototype (highest risk)
Three.js close-up of balance, hairspring, balance bridge, regulator and stud. Levers must be easy to grab and move in tiny steps, on touch as well as mouse.
**Done when:** a player on a phone can move the regulator by 0.1 degrees on purpose, and the scene holds 60 fps on the agreed test phone.

### 4. Full NH35 and sound
Add the rest of the movement in less detail, a removable rotor, and ticking driven by simulation beat times.
**Done when:** the owner accepts the likeness against the reference photos.

### 5. Levels 1-3 and first release
Lessons, goals, feedback, saved progress and deployment.
**Done when:** a new player finishes level 3 without outside help.

### Later
ETA 2824-2 as the test of the movement data format, then levels 4-6 and the other movements.

## Levels
The released flow is: lever tutorial (beginners), task 1 correct the rate, task 2 correct beat error, then the free bench. There is no level menu in the game. A task completes by itself when the readings stay within the targets for three seconds. Reading the timegrapher (level 1 below) is optional practice on the start screen.

Beginners start with an interactive tutorial on the balance, regulator and stud support. Beginner watches start near the target (14-24 s/d, about 1 ms); enthusiast watches start at 20-40 s/d and about 1.5 ms.

1. **Read the timegrapher.** Identify fast, slow, beat error and low amplitude.
2. **Correct the rate.** Move the regulator only.
3. **Correct beat error.** Move the stud, see the rate shift, then correct the rate.
4. **Positions.** Compare positions and choose a compromise.
5. **Diagnose.** Regulate, demagnetise or send for service.
6. **Workshop.** Random watches with customer tolerances.

## Mistakes the game should let players make
- Moving the stud when they meant to move the regulator.
- Reading amplitude with the wrong lift angle.
- Regulating a watch that is nearly unwound.
- Regulating a magnetised watch.
- Overshooting because the steps are too large.

## Modelling approach
Build geometry in code from `data/nh35.geometry.json`. If the bridges do not look good enough in milestone 4, model those parts in Blender and load them as glTF. Heights of individual parts are not in the PDF and must be estimated from photos.
