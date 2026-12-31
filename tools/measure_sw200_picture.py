#!/usr/bin/env python3
"""Part positions of the Sellita SW200-1, read by hand from the movement-side picture on the
cover of Sellita's technical document (rev. 07, 02.09.2024).

The document stays out of the repository. Pixel positions are for a 1000 px wide crop of that picture,
which is square on: the rotor hub sits at the outline's centre, so no tilt correction is needed.
Usage: python3 tools/measure_sw200_picture.py     Writes: data/sw200-1.geometry.json
"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CENTRE, RADIUS = (504, 452), 374
MM = 26.0 / (2 * RADIUS)  # overall diameter stated on page 3
BAL = (515, 641)
at = lambda px, py: {"x": round((px - CENTRE[0]) * MM, 2), "y": round((CENTRE[1] - py) * MM, 2)}
angle = lambda px, py: round(math.degrees(math.atan2(BAL[1] - py, px - BAL[0])) % 360, 1)
dist = lambda px, py: round(math.hypot(px - BAL[0], py - BAL[1]) * MM, 2)

out = {
    "source": "Sellita SW200-1 technical document rev. 07, cover picture; measured by tools/measure_sw200_picture.py",
    "units": "mm; degrees counter-clockwise from +x",
    "frame": "origin = movement centre, movement-side view, stem at +x (as in the picture)",
    "accuracy": "about 0.1 mm for visible parts",
    "parts": {
        "balance": at(*BAL),
        "balanceBridgeScrew": at(738, 636),
        "trainScrewRight": at(725, 576),
        "trainScrewLeft": at(299, 629),
        "autoScrewLeft": at(290, 475),
        "autoScrewRight": at(633, 546),
        "autoPin": at(319, 511),
        # Under the rotor in this picture, so taken from the 2824-2
        "reverserUpper": {"x": -4.62, "y": 0.98},
        "reverserLower": at(415, 547),
        "dialScrewPocket": at(196, 616),
    },
    "steadyPins": {"sideBridge": at(257, 671), "autoBridge": at(350, 607), "stemSide": at(823, 535), "cockFoot": at(713, 707)},
    "regulatingOrgan": {
        "note": "Angles are about the balance centre.",
        "studArmAngle": angle(443, 688),
        "studRadius": dist(443, 688),
        "regulatorArmAngle": 162,
        "regulatorArmNote": "Mostly hidden under the automatic bridge. Estimated from its visible corner and the exploded views on pages 14 and 17.",
        "curbPinRadiusApprox": 2.7,
        "curbPinNote": "Estimated: hidden in the picture.",
        "forkAngle": 0,
        "eccentricScrewRadius": dist(651, 640),
        "identification": "Exploded view, page 17: 24-2 stud support, 24-3 regulator head, 24-4 regulator pointer, 24-5 regulator corrector.",
    },
}
(ROOT / "data/sw200-1.geometry.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
