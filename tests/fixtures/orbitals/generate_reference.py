#!/usr/bin/env python3
"""Generate the cross-language hydrogen-orbital reference fixture.

Independence: nothing here is ported from lib/science/orbitals. Wavefunctions are the explicit
Cartesian textbook expressions, radial integrals are closed-form sums, and containment levels come from
root finding in r plus the closed-form radial CDF. The TypeScript core uses recurrences, Simpson's rule
and density ranking instead, so agreement between the two is evidence, not tautology.

Standard library only, so BookSmith can run or import it without new dependencies.

Usage:  python3 tests/fixtures/orbitals/generate_reference.py [--check]
"""
import json
import math
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent / "orbital-reference-v1.json"
PI = math.pi
RYDBERG_EV = 13.605693122994
BOHR_PM = 52.9177210903

# R(r) = norm * poly(r) * exp(-r/n), poly as {power: coefficient}
RADIAL = {
    (1, 0): (2.0, {0: 1}),
    (2, 0): (1 / (2 * math.sqrt(2)), {0: 2, 1: -1}),
    (2, 1): (1 / (2 * math.sqrt(6)), {1: 1}),
    (3, 0): (2 / (81 * math.sqrt(3)), {0: 27, 1: -18, 2: 2}),
    (3, 1): (8 / (27 * math.sqrt(6)), {1: 1, 2: -1 / 6}),
    (3, 2): (4 / (81 * math.sqrt(30)), {2: 1}),
}
RADIAL_NODES = {
    (1, 0): [], (2, 0): [2.0], (2, 1): [],
    (3, 0): [(9 - 3 * math.sqrt(3)) / 2, (9 + 3 * math.sqrt(3)) / 2], (3, 1): [6.0], (3, 2): [],
}


def radius(x, y, z):
    return math.sqrt(x * x + y * y + z * z)


def e(n, x, y, z):
    return math.exp(-radius(x, y, z) / n)


P = 1 / (4 * math.sqrt(2 * PI))
D = 1 / (81 * math.sqrt(PI))
# id: (n, l, component, complex expansion {m: [re, im]}, psi)
H = math.sqrt(0.5)
ORBITALS = {
    "1s": (1, 0, 0, {0: [1, 0]}, lambda x, y, z: e(1, x, y, z) / math.sqrt(PI)),
    "2s": (2, 0, 0, {0: [1, 0]}, lambda x, y, z: P * (2 - radius(x, y, z)) * e(2, x, y, z)),
    "2px": (2, 1, 1, {1: [-H, 0], -1: [H, 0]}, lambda x, y, z: P * x * e(2, x, y, z)),
    "2py": (2, 1, -1, {1: [0, H], -1: [0, H]}, lambda x, y, z: P * y * e(2, x, y, z)),
    "2pz": (2, 1, 0, {0: [1, 0]}, lambda x, y, z: P * z * e(2, x, y, z)),
    "3s": (3, 0, 0, {0: [1, 0]}, lambda x, y, z: D / math.sqrt(3)
           * (27 - 18 * radius(x, y, z) + 2 * radius(x, y, z) ** 2) * e(3, x, y, z)),
    "3px": (3, 1, 1, {1: [-H, 0], -1: [H, 0]}, lambda x, y, z: D * math.sqrt(2) * (6 - radius(x, y, z)) * x * e(3, x, y, z)),
    "3py": (3, 1, -1, {1: [0, H], -1: [0, H]}, lambda x, y, z: D * math.sqrt(2) * (6 - radius(x, y, z)) * y * e(3, x, y, z)),
    "3pz": (3, 1, 0, {0: [1, 0]}, lambda x, y, z: D * math.sqrt(2) * (6 - radius(x, y, z)) * z * e(3, x, y, z)),
    "3dz2": (3, 2, 0, {0: [1, 0]}, lambda x, y, z: D / math.sqrt(6) * (2 * z * z - x * x - y * y) * e(3, x, y, z)),
    "3dxz": (3, 2, 1, {1: [-H, 0], -1: [H, 0]}, lambda x, y, z: D * math.sqrt(2) * x * z * e(3, x, y, z)),
    "3dyz": (3, 2, -1, {1: [0, H], -1: [0, H]}, lambda x, y, z: D * math.sqrt(2) * y * z * e(3, x, y, z)),
    "3dx2-y2": (3, 2, 2, {2: [H, 0], -2: [H, 0]}, lambda x, y, z: D / math.sqrt(2) * (x * x - y * y) * e(3, x, y, z)),
    "3dxy": (3, 2, -2, {2: [0, -H], -2: [0, H]}, lambda x, y, z: D * math.sqrt(2) * x * y * e(3, x, y, z)),
}
POINTS = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -2.5),
          (0.5, -1.2, 2.0), (-3.1, 2.2, 1.4), (4.0, 5.0, -6.0), (2, 0, 0), (7.5, -0.3, 0.2)]


def radial(n, l, r):
    norm, poly = RADIAL[(n, l)]
    return norm * sum(c * r ** k for k, c in poly.items()) * math.exp(-r / n)


def radial_cdf(n, l, x):
    """Integral of r^2 R^2 from 0 to x, term by term: closed form of the incomplete gamma function."""
    norm, poly = RADIAL[(n, l)]
    a = 2 / n
    total = 0.0
    for i, ci in poly.items():
        for j, cj in poly.items():
            k = i + j + 2
            t = a * x
            tail = math.exp(-t) * sum(t ** m / math.factorial(m) for m in range(k + 1)) if x < 1e8 else 0.0
            total += ci * cj * math.factorial(k) / a ** (k + 1) * (1 - tail)
    return norm * norm * total


def bisect(f, a, b, steps=60):
    fa = f(a)
    for _ in range(steps):
        m = (a + b) / 2
        if (f(m) > 0) == (fa > 0):
            a = m
        else:
            b = m
    return (a + b) / 2


def quantile(n, l, p):
    return bisect(lambda r: radial_cdf(n, l, r) - p, 0, 100)


def extrema(n, l):
    """Radii that split |R| into monotonic pieces."""
    if (n, l) == (1, 0): return [0]
    if (n, l) == (2, 0): return [0, 2, 4]
    if (n, l) == (2, 1): return [0, 2]
    if (n, l) == (3, 1): return [0, 6 - math.sqrt(18), 6, 6 + math.sqrt(18)]
    if (n, l) == (3, 2): return [0, 6]
    f = lambda r: (radial(3, 0, r + 1e-5) - radial(3, 0, r - 1e-5))
    lo, hi = RADIAL_NODES[(3, 0)]
    return [0, lo, bisect(f, lo, hi), hi, bisect(f, hi, 20)]


def radial_mass_above(n, l, level, pieces):
    """Probability of the radii where R^2 >= level."""
    if level <= 0:
        return 1.0
    edges = pieces + [80.0]
    g = lambda r: radial(n, l, r) ** 2 - level
    total = 0.0
    for a, b in zip(edges, edges[1:]):
        ga, gb = g(a), g(b)
        if ga < 0 and gb < 0:
            continue
        if ga >= 0 and gb >= 0:
            low, high = a, b
        else:
            root = bisect(g, a, b, 40)
            low, high = (a, root) if ga >= 0 else (root, b)
        total += radial_cdf(n, l, high) - radial_cdf(n, l, low)
    return total


def angular_samples(orbital):
    """(weight, S^2) over the sphere; midpoint rule on one octant."""
    if orbital in ("1s", "2s", "3s"):
        return [(1.0, 1 / (4 * PI))]
    if orbital in ("2p", "3p"):
        m = 400
        return [(1 / m, 3 / (4 * PI) * ((i + 0.5) / m) ** 2) for i in range(m)]
    if orbital == "3dz2":
        m = 400
        return [(1 / m, 5 / (16 * PI) * (3 * ((i + 0.5) / m) ** 2 - 1) ** 2) for i in range(m)]
    m = 40  # 3dxy and the three orbitals that are rotations of it; phi in [0, pi/4]
    return [(1 / m ** 2, 15 / (16 * PI) * (1 - ((i + 0.5) / m) ** 2) ** 2 * math.sin((j + 0.5) / m * PI / 2) ** 2)
            for i in range(m) for j in range(m)]


def containment(n, l, family, probability):
    pieces = extrema(n, l)
    samples = angular_samples(family)
    # The 4*pi turns a mean over directions into the integral of S^2 dOmega.
    mass = lambda c: sum(w * 4 * PI * s * radial_mass_above(n, l, c / s, pieces) for w, s in samples)
    top = max(radial(n, l, r) ** 2 for r in pieces) * max(s for _, s in samples)
    log_level = bisect(lambda t: mass(math.exp(t)) - probability, math.log(top * 1e-6), math.log(top), 24)
    return math.exp(log_level)


def build():
    families = {"2px": "2p", "2py": "2p", "2pz": "2p", "3px": "3p", "3py": "3p", "3pz": "3p", "3dxz": "3dxy", "3dyz": "3dxy", "3dx2-y2": "3dxy"}
    cache = {}
    states = {}
    for name, (n, l, component, expansion, psi) in ORBITALS.items():
        family = families.get(name, name)
        if family not in cache:
            cache[family] = [{"probability": p, "density": containment(n, l, family, p)} for p in (0.5, 0.9)]
        states[name] = {
            "n": n, "l": l, "component": component,
            "complexExpansion": [{"m": m, "re": c[0], "im": c[1]} for m, c in expansion.items()],
            "energyEv": -RYDBERG_EV / n ** 2,
            "radialNodes": RADIAL_NODES[(n, l)],
            "angularNodes": l,
            "meanRadius": (3 * n * n - l * (l + 1)) / 2,
            "radialNormalization": radial_cdf(n, l, 1e9),
            "radialQuantiles": [{"probability": p, "radius": quantile(n, l, p)} for p in (0.5, 0.9, 0.99)],
            "radialCdf": [{"radius": r, "probability": radial_cdf(n, l, r)} for r in (1.0, 2.0, 5.0, 10.0)],
            "psi": [{"point": list(p), "value": psi(*p)} for p in POINTS],
            "containment": cache[family],
        }
    return {
        "schema": "kakau.hydrogen-orbital-reference",
        "version": 1,
        "generator": "tests/fixtures/orbitals/generate_reference.py",
        "conventions": {
            "model": "non-relativistic hydrogenic, Z = 1, infinitely heavy point nucleus, spinless",
            "length": "a0", "psi": "a0^(-3/2)", "density": "a0^(-3)", "energy": "eV",
            "bohrRadiusPm": BOHR_PM, "rydbergEv": RYDBERG_EV,
            "sphericalHarmonics": "Condon-Shortley phase included; theta from +z, phi from +x",
            "realOrbitals": "psi > 0 just outside the nucleus where the label polynomial (x, xy, x2-y2, 2z2-x2-y2, ...) is > 0; the sign flips across each radial node",
            "component": "signed real-harmonic label, NOT the magnetic quantum number m",
            "containment": "density c such that the region |psi|^2 >= c holds the stated probability",
        },
        "tolerances": {"psiAbsolute": 1e-12, "radialAbsolute": 1e-6, "containmentRelative": 0.01},
        "states": states,
    }


if __name__ == "__main__":
    document = build()
    if "--check" in sys.argv:
        def close(a, b):
            if isinstance(a, dict): return a.keys() == b.keys() and all(close(a[k], b[k]) for k in a)
            if isinstance(a, list): return len(a) == len(b) and all(map(close, a, b))
            if isinstance(a, float) or isinstance(b, float): return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-14)
            return a == b
        same = close(json.loads(json.dumps(document)), json.loads(OUT.read_text()))
        print("fixture matches" if same else "fixture is STALE")
        sys.exit(0 if same else 1)
    OUT.write_text(json.dumps(document, indent=1) + "\n")
    print(f"wrote {OUT}")
