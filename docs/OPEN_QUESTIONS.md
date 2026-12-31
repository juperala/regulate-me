# Open questions

| Question | Needed by | Working assumption |
|---|---|---|
| Are the regulator and stud identified correctly in `NH35.md`? | Milestone 3 | Yes |
| Who is the player: complete beginner or enthusiast with a timegrapher? | Answered | Beginner first, with an enthusiast level |
| Finnish, English or both? | Answered | English first, Finnish included, more possible |
| Are real timegrapher readings available for tuning? | Milestone 1 | No |
| What beat error and amplitude count as a pass? | Tuning | Rate ±10 s/d and beat error 0.6 ms (beginner), ±5 and 0.3 (enthusiast), low amplitude under 220°. In `src/game/levels.ts` |
| Which phone is the performance target? | Milestone 3 | Not set |
| Where will it be hosted, and will the repo be public? | Milestone 5 | GitHub; GitHub Pages workflow ready |
| Does the timegrapher look like a Weishi 1000? | Tuning | Built from the manual and memory, not from a photo |
| 2824-2 and SW200-1: does the regulator stay put when the stud support is moved? | Tuning | Yes, held by the adjustment screw. `regulatorFollowsStud` in both data files |
| 2824-2: rate tolerance, beat error limit and test positions by grade | Later levels | Not used yet; positions borrowed from Sellita's SW200-1 document |

Useful readings for tuning: rate, amplitude and beat error in dial up, 9 up and 6 up, fully wound and after 24 hours. Best of all, the rate before and after a small regulator move, with a photo of each position.
