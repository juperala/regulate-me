# Simulation

Sections 1-4 are standard relations for a balance in simple harmonic motion. Section 5 onward is a simplified model with assumed constants.

Symbols: `v` = vibrations per hour, `L` = lift angle in degrees, `A` = amplitude in degrees, `w = pi * v / 3600` in rad/s.

## 1. Beat interval
`T = 3600 / v` seconds. For 21,600 vph, T = 166.667 ms.

## 2. Rate
`rate = 86400 * (Tnominal / Tactual - 1)` seconds per day. Positive means fast.

## 3. Amplitude
With `t` as the time the balance takes to cross the lift angle:

`t = (2 / w) * asin(L / (2A))`

`A = L / (2 * sin(w * t / 2))`

The timegrapher measures `t` and calculates `A` from the lift angle the player set. A wrong setting then gives a wrong reading with no special code.

## 4. Beat error
If the balance rests `d` degrees off centre, alternate beats are long and short. Using the common definition, half the difference between them:

`beatError = (2 / w) * asin(|d| / A)`

## Reference values for tests (21,600 vph)

| Case | Expected |
|---|---|
| L = 53, A = 270: crossing time | 10.431 ms |
| Same watch, timegrapher set to L = 52 | reads 264.9 degrees |
| d = 1, A = 270: beat error | 0.393 ms |

## 5. Regulator (simplified)
Period varies with the square root of active hairspring length, so for a small change:

`rateChange = -43200 * lengthChange / activeLength`

`lengthChange = curbPinRadius * regulatorAngleChange` (angle in radians)

Moving the regulator away from the stud shortens the active length and makes the watch faster. With the assumed 100 mm active length and a curb pin radius of about 2.35 mm, 1 degree is about 17.7 s/day. The radius is read off the drawing by hand (the arm tip is further out, at 3.06 mm) and the length is an assumption, so the sensitivity is too.

## 6. Stud (simplified)
- Moving the stud by 1 degree moves the rest position `d` by about 1 degree.
- The regulator partly follows by friction (`regulatorFollowsStud`, assumed 0.8).
- Whatever it does not follow changes the stud-to-regulator distance, so the rate shifts too.

## 7. Other effects to model
Constants are first estimates under `model` in `data/nh35.json` and need tuning. The curb pin gap is not modelled yet.

| Cause | Visible effect |
|---|---|
| Low wind | Lower amplitude, some rate change |
| Vertical position | Lower amplitude than dial up or down |
| Poise error | Rate differs between vertical positions |
| Curb pin gap | Rate depends on amplitude |
| Magnetism | Usually a large gain, unstable trace |
| Dirty or dry movement | Low amplitude, noisy trace |

Tick noise must come from the seeded random generator.
