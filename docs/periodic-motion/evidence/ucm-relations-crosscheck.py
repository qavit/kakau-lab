#!/usr/bin/env python3
"""Cross-check of models/ucm-relations.ts that does not reuse its formulas.

The solver is run in node on random requests. Here each quantity is *measured* on the trajectory
x(t) = R cos wt, y(t) = R sin wt (finite differences for speed and acceleration, timed return for the period),
and the same request is solved again by nested bisection on those measurements. Run from the repository root:
    python3 docs/periodic-motion/evidence/ucm-relations-crosscheck.py
"""
import json, math, random, subprocess, sys

X = (1.0, 3.0); YMAX = 2.5
VARS = ["R", "w", "v", "a", "T", "f"]

def measure(q, R, w):
    if q == "R": return math.hypot(R, 0.0)
    p = lambda t: (R * math.cos(w * t), R * math.sin(w * t))
    h = 1e-4
    a, b, c = p(0.7 - h), p(0.7), p(0.7 + h)
    if q == "v": return math.hypot(c[0] - a[0], c[1] - a[1]) / (2 * h)
    if q == "a": return math.hypot(c[0] - 2 * b[0] + a[0], c[1] - 2 * b[1] + a[1]) / h ** 2
    # angle turned in a short time, from positions only
    turn = math.atan2(a[0] * c[1] - a[1] * c[0], a[0] * c[0] + a[1] * c[1]) / (2 * h)
    if q == "w": return turn
    if q == "f": return turn / (2 * math.pi)
    # T: bisect for the first return to the start
    lo, hi = math.pi / w, 3 * math.pi / w
    for _ in range(80):
        m = (lo + hi) / 2
        if math.sin(w * m) < 0: lo = m
        else: hi = m
    return lo

def bisect(fn, lo, hi, target):
    up = fn(hi) > fn(lo)
    for _ in range(70):
        m = (lo + hi) / 2
        if (fn(m) < target) == up: lo = m
        else: hi = m
    return (lo + hi) / 2

def independent_solve(held, value, changed, target):
    """Find (R, w) with the held measurement equal to `value` and the changed one equal to `target`."""
    if held == "R": return value, bisect(lambda w: measure(changed, value, w), 1e-3, YMAX, target)
    if held in ("w", "T", "f"):
        w = bisect(lambda w: measure(held, 2.0, w), 1e-3, 30.0, value)
        return bisect(lambda R: measure(changed, R, w), *X, target), w
    w_of = lambda R: bisect(lambda w: measure(held, R, w), 1e-3, 30.0, value)
    if changed == "R": return target, w_of(target)
    R = bisect(lambda R: measure(changed, R, w_of(R)), *X, target)
    return R, w_of(R)

random.seed(20261229)
cases = []
pairs = [(h, c) for h in VARS for c in VARS if h != c and not (h in "wTf" and c in "wTf")]
for held, changed in pairs:
    for _ in range(12):
        # both states feasible, so the request has an answer inside the limits
        at = (random.uniform(*X), random.uniform(0.3, YMAX))
        if held == "R": to = (at[0], random.uniform(0.3, YMAX))
        elif held in "wTf": to = (random.uniform(*X), at[1])
        else:
            power = 1 if held == "v" else 2
            k = measure(held, *at)
            while True:
                R = random.uniform(*X); w = (k / R) ** (1 / power)
                if 0.3 <= w <= YMAX: break
            to = (R, w)
        cases.append(dict(held=held, changed=changed, at=at, value=measure(held, *at), target=measure(changed, *to)))

node = """
import { UCM, solve } from './models/ucm-relations.ts';
const cases = JSON.parse(process.argv[1]);
console.log(JSON.stringify(cases.map((c) => solve(UCM, { x: [1, 3], yMax: 2.5 }, { x: c.at[0], y: c.at[1] }, c.held, c.changed, c.target))));
"""
out = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", node, json.dumps(cases)]))
worst = 0.0; bad = []
for c, got in zip(cases, out):
    R, w = independent_solve(c["held"], c["value"], c["changed"], c["target"])
    err = max(abs(got["x"] - R), abs(got["y"] - w)) if got else math.inf
    worst = max(worst, err)
    if err > 2e-3: bad.append((c, got, (R, w)))
print(f"{len(pairs)} held/changed pairs, {len(cases)} requests, largest |difference| in R or |w|: {worst:.2e}, disagreements: {len(bad)}")
for row in bad[:5]: print(row)
sys.exit(1 if bad else 0)
