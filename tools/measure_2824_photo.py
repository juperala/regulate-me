#!/usr/bin/env python3
"""Part positions of the ETA 2824-2, read by hand from a movement-side photo supplied by the owner.

The photo itself stays out of the repository. Pixel positions are for the 2000 x 1500 original.
Usage: python3 tools/measure_2824_photo.py     Writes: data/eta2824-2.geometry.json
"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Circle fitted to 112 points on the outline, residual 1.1 px.
OUTLINE = (764.2, 747.4, 669.7)
# Overall diameter from the Sellita SW200-1 technical document, taken to hold for the 2824-2.
MM = 26.0 / (2 * OUTLINE[2])
# The camera was not quite square on: the rotor hub appears here, not at the outline's centre.
HUB = (772.0, 714.0)

def at(px, py, height):
    """Pixels to mm. height: 0 = main plate edge, 1 = rotor hub; corrects the camera's tilt."""
    cx = OUTLINE[0] + (HUB[0] - OUTLINE[0]) * height
    cy = OUTLINE[1] + (HUB[1] - OUTLINE[1]) * height
    return {"x": round((px - cx) * MM, 2), "y": round((cy - py) * MM, 2)}

BAL = (790, 1073)
angle = lambda px, py: round(math.degrees(math.atan2(BAL[1] - py, px - BAL[0])) % 360, 1)
dist = lambda px, py: round(math.hypot(px - BAL[0], py - BAL[1]) * MM, 2)

out = {
    "source": "Photo supplied by the owner of an ETA 2824-2, movement side; measured by tools/measure_2824_photo.py",
    "units": "mm; degrees counter-clockwise from +x",
    "frame": "origin = movement centre, movement-side view, stem at +x (as in the photo)",
    "accuracy": "about 0.3 mm: single photo, slight tilt, estimated part heights",
    "parts": {
        "balance": at(*BAL, 0.5),
        "balanceBridgeScrew": at(1200, 1062, 0.5),
        "trainScrewRight": at(1178, 961, 0.4),
        "trainScrewLeft": at(395, 1056, 0.4),
        "autoScrewLeft": at(377, 764, 0.6),
        "autoScrewRight": at(1024, 882, 0.6),
        "autoPin": at(437, 835, 0.6),
        "reverserUpper": at(531, 677, 0.6),
        "reverserLower": at(602, 896, 0.6),
        "dialScrewPocket": at(210, 1035, 0.2),
    },
    "regulatingOrgan": {
        "note": "Angles are about the balance centre.",
        "studArmAngle": angle(657, 1147),
        "studRadius": dist(657, 1147),
        "regulatorArmAngle": 162,
        "regulatorArmNote": "Mostly hidden under the automatic bridge. Estimated from the visible edge of the arm and the exploded view in Sellita's SW200-1 document.",
        "curbPinRadiusApprox": 2.7,
        "curbPinNote": "Estimated: hidden in the photo.",
        "forkAngle": 0,
        "eccentricScrewRadius": dist(1037, 1067),
        "identification": "Stud: the hairspring runs into it. Direction: clockwise takes the pins away from the stud and the fork towards the engraved +.",
    },
}
(ROOT / "data/eta2824-2.geometry.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
