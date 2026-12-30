#!/usr/bin/env python3
"""Extract true-scale NH35A geometry from page 3 of the maker's PDF.

Needs: numpy, and pdftocairo (poppler-utils).
Usage: python3 tools/extract_geometry.py [reference/NH35_SS.pdf]
Writes: data/nh35.geometry.json, reference/derived/nh35-movement-side.svg
Coordinates: mm, origin = movement centre, view = movement side, stem at +y.
"""
import json, math, re, subprocess, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
PDF = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "reference/NH35_SS.pdf"
SCALE = 72 / 25.4 * 3          # drawing units per mm: page 3 is drawn 3:1
CX, CY = 308.977, 545.262      # movement centre, from concentric circle fits

svg = subprocess.run(["pdftocairo", "-svg", "-f", "3", "-l", "3", str(PDF), "-"],
                     check=True, capture_output=True, text=True).stdout
lines = []
for tag in re.findall(r"<path ([^>]*matrix[^>]*)/>", svg):
    if float(re.search(r'stroke-width="([\d.]+)"', tag)[1]) < 0.5:
        continue               # thin strokes are leaders, text, hidden lines
    for part in re.search(r' d="([^"]*)"', tag)[1].split("M")[1:]:
        n = [float(v) for v in re.findall(r"-?\d+\.?\d*", part)]
        if len(n) < 4:
            continue
        p = (np.array(n).reshape(-1, 2) - [CX, CY]) / SCALE
        in_disc = np.hypot(p[:, 0], p[:, 1]).max() < 14.8
        in_stem = abs(p[:, 0]).max() < 1 and p[:, 1].min() > 10 and p[:, 1].max() < 21
        if in_disc or in_stem:
            lines.append(p)

def fit(p):
    a = np.c_[2 * p, np.ones(len(p))]
    x, y, c = np.linalg.lstsq(a, (p ** 2).sum(1), rcond=None)[0]
    r = math.sqrt(max(c + x * x + y * y, 0))
    err = abs(np.hypot(p[:, 0] - x, p[:, 1] - y) - r).max()
    ang = np.unwrap(np.arctan2(p[:, 1] - y, p[:, 0] - x))
    return x, y, r, err, math.degrees(abs(ang[-1] - ang[0]))

circles = [c for c in map(fit, (p for p in lines if len(p) >= 6)) if c[3] < 0.015]

def diameters(x, y, tol=0.03, min_arc=15):
    d = sorted(round(2 * c[2], 2) for c in circles
               if math.hypot(c[0] - x, c[1] - y) < tol and c[4] > min_arc)
    return [v for i, v in enumerate(d) if i == 0 or v - d[i - 1] > 0.02]

PARTS = {  # approximate drawing positions; labelled = named by the PDF itself
    "movementCentre": (0, 0, False), "balance": (-0.557, -6.823, False),
    "ratchetWheelAndBarrel": (6.322, 2.020, True),
    "firstReductionWheel": (-5.487, -0.415, True),
    "secondReductionWheel": (2.398, 5.349, True),
    "balanceBridgeScrew": (-7.199, -6.650, False),
}
parts = {}
for name, (x, y, labelled) in PARTS.items():
    near = [c for c in circles if math.hypot(c[0] - x, c[1] - y) < 0.03]
    assert near, f"{name} not found; is this the expected PDF revision?"
    parts[name] = {"x": round(float(np.median([c[0] for c in near])), 3),
                   "y": round(float(np.median([c[1] for c in near])), 3),
                   "circleDiameters": diameters(x, y),
                   "identification": "labelled" if labelled else "inferred"}

outline = 2 * np.median([c[2] for c in circles
                         if math.hypot(c[0], c[1]) < 0.02 and c[2] > 14.5])
assert abs(outline - 29.255) < 0.02, f"scale check failed: {outline:.3f} mm"

out = {
    "source": "TMI NH35A Specification and Drawing, page 3 (Appearance - 1)",
    "units": "mm; degrees counter-clockwise from +x",
    "frame": "origin = movement centre, movement-side view, stem at +y",
    "scaleCheck": {"measuredOutlineDiameter": round(float(outline), 3),
                   "statedOnPage5": 29.255},
    "parts": parts,
    "regulatingOrgan": {
        "note": "Angles are about the balance centre, as drawn. Read off by hand.",
        "regulatorArmAngle": -35.4, "studArmAngle": -95.4,
        "tipRadiusApprox": 3.06, "curbPinRadiusApprox": 2.35,
        "indexPointerAngle": 176.6,
        "identification": "inferred; see docs/NH35.md"},
}
(ROOT / "data").mkdir(exist_ok=True)
(ROOT / "data/nh35.geometry.json").write_text(json.dumps(out, indent=2) + "\n")
d = " ".join("M" + " L".join(f"{x:.3f} {-y:.3f}" for x, y in p) for p in lines)
dst = ROOT / "reference/derived/nh35-movement-side.svg"
dst.parent.mkdir(parents=True, exist_ok=True)
dst.write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-15 -21 30 36" '
    'width="300mm" height="360mm"><rect x="-15" y="-21" width="30" height="36" fill="#fff"/>'
    f'<path d="{d}" fill="none" stroke="#000" stroke-width=".05" stroke-linejoin="round"/></svg>\n')
print(f"{len(lines)} contours, outline {outline:.3f} mm")
