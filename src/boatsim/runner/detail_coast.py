"""A finer coastline for small areas where the 2 km land mask is too coarse.

The land mask (runner/land.py) is Natural Earth 1:10m on a 0.02 degree grid, about
2 km. That is fine for an ocean crossing and wrong at a landfall: off Cornwall it
has St Mary's and St Agnes but none of the Western Rocks, Bishop Rock, the Seven
Stones, Wolf Rock, the Runnel Stone or the Manacles, the rocks a small boat
actually meets (the Randolph team's finding, issue #50, 26 Nov 2026).

A detail patch is a bit mask on a 0.002 degree grid (about 220 m north-south,
140 m east-west at 50N) over one box. Inside its box a patch REPLACES the coarse
mask, so the coarse mask's "coast up to 2 km seaward" is gone there too. Outside
every box nothing changes. `DetailedLand` has the same on_land / clear_of
interface as LandMask, so it drops in wherever a LandMask goes.

Off by default: nothing uses a patch unless it asks for `detailed_land()`.

The Cornwall patch is built from the Randolph team's `detail_cornwall_v2.json`
(sheltonr2/drone-boat, docs/data/coast): OpenStreetMap shoreline (1,888 islands,
islets and rocks plus the mainland), EMODnet seabed patches shallower than 2 m,
and UK Hydrographic Office wrecks and obstructions in under 5 m of water, plus
the "watch lines" of their plan B scenario for rocks the shoreline data lacks.
Their rules for what counts as a hazard are kept as they are. Sources and licences:
THIRD_PARTY_NOTICES.md. Not for navigation.

Build (needs shapely):

    python -m boatsim.runner.detail_coast detail_cornwall_v2.json \
        --scenario plan_B.json --out data/land/detail_cornwall_v2.npz
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np

RES_DEG = 0.002
CORNWALL_PATH = Path("data/land/detail_cornwall_v2.npz")
_M_PER_DEG = 111_195.0


@dataclass
class DetailPatch:
    """Land bits on a fine grid over one box (lat0, lon0 = south-west corner)."""

    mask: np.ndarray  # bool, [nlat, nlon]
    lat0: float
    lon0: float
    res: float = RES_DEG
    source: str = ""

    def __post_init__(self):
        self.mask = np.asarray(self.mask, dtype=bool)
        self.nlat, self.nlon = self.mask.shape
        self.lat1 = self.lat0 + self.nlat * self.res
        self.lon1 = self.lon0 + self.nlon * self.res

    def contains(self, lat: float, lon: float) -> bool:
        return self.lat0 <= lat < self.lat1 and self.lon0 <= lon < self.lon1

    def near(self, lat: float, lon: float, reach_m: float) -> bool:
        """Could a point within reach_m of (lat, lon) lie inside the box?"""
        dlat = reach_m / _M_PER_DEG
        dlon = dlat / max(math.cos(math.radians(min(abs(lat) + dlat, 89.0))), 0.01)
        return (
            self.lat0 - dlat <= lat <= self.lat1 + dlat
            and self.lon0 - dlon <= lon <= self.lon1 + dlon
        )

    def on_land(self, lat: float, lon: float) -> bool:
        i = int((lat - self.lat0) // self.res)
        j = int((lon - self.lon0) // self.res)
        if 0 <= i < self.nlat and 0 <= j < self.nlon:
            return bool(self.mask[i, j])
        return False

    @classmethod
    def load(cls, path: str | Path) -> DetailPatch:
        with np.load(path) as z:
            nlat, nlon = int(z["nlat"]), int(z["nlon"])
            bits = np.unpackbits(z["bits"])[: nlat * nlon].reshape(nlat, nlon)
            return cls(bits, float(z["lat0"]), float(z["lon0"]), float(z["res"]), str(z["source"]))

    def save(self, path: str | Path) -> None:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(
            path,
            bits=np.packbits(self.mask.ravel()),
            nlat=self.nlat,
            nlon=self.nlon,
            lat0=self.lat0,
            lon0=self.lon0,
            res=self.res,
            source=self.source,
        )


class DetailedLand:
    """A LandMask with detail patches laid over it. Inside a patch's box the patch
    answers; everywhere else the coarse mask does."""

    def __init__(self, base, patches: list[DetailPatch]):
        self.base = base
        self.patches = list(patches)

    def on_land(self, lat: float, lon: float) -> bool:
        for p in self.patches:
            if p.contains(lat, lon):
                return p.on_land(lat, lon)
        return self.base.on_land(lat, lon)

    def clear_of(self, lat: float, lon: float, reach_m: float) -> bool:
        """True only if no land lies within reach_m. Near a patch it never says so
        (a patch can hold rocks the coarse mask's blocks know nothing about), so
        the caller probes point by point there."""
        if any(p.near(lat, lon, reach_m) for p in self.patches):
            return False
        return self.base.clear_of(lat, lon, reach_m)


class SweptLand:
    """Grounding test for one voyage that cannot step over a rock.

    The voyage loop asks "is the boat on land?" once a step (10 minutes, so 300 to
    600 m at this boat's speeds), but a fine cell is about 140 by 220 m and a rock
    can be one cell wide. This wrapper remembers the last point it was asked about
    and, when the next one is a single step on, tests the straight line between
    them every `probe_m`. `hit` is where it first found land. Give it to the voyage
    only (Components.land), one per voyage; look-ahead code uses the plain mask."""

    def __init__(self, land, probe_m: float = 60.0, max_step_m: float = 5000.0):
        self.land = land
        self.probe_m = probe_m
        self.max_step_m = max_step_m
        self._last: tuple[float, float] | None = None
        self.hit: tuple[float, float] | None = None

    def on_land(self, lat: float, lon: float) -> bool:
        last, self._last = self._last, (lat, lon)
        if last is not None:
            dy = (lat - last[0]) * _M_PER_DEG
            dx = (lon - last[1]) * _M_PER_DEG * math.cos(math.radians(lat))
            d = math.hypot(dx, dy)
            if self.probe_m < d <= self.max_step_m:
                n = math.ceil(d / self.probe_m)
                for k in range(1, n):
                    f = k / n
                    q = (last[0] + f * (lat - last[0]), last[1] + f * (lon - last[1]))
                    if self.land.on_land(*q):
                        self.hit = q
                        return True
        if self.land.on_land(lat, lon):
            self.hit = (lat, lon)
            return True
        return False

    def clear_of(self, lat: float, lon: float, reach_m: float) -> bool:
        return self.land.clear_of(lat, lon, reach_m)


@lru_cache(maxsize=1)
def detailed_land(paths: tuple[str, ...] = (str(CORNWALL_PATH),)) -> DetailedLand | None:
    """The committed land mask with the committed detail patches over it, or None
    if there is no land mask. A missing patch file is an error: a study that asked
    for the fine coast must not quietly run on the coarse one."""
    from boatsim.runner.land import default_land

    base = default_land()
    if base is None:
        return None
    return DetailedLand(base, [DetailPatch.load(p) for p in paths])


def build(
    detail_json: str | Path,
    out: str | Path = CORNWALL_PATH,
    res: float = RES_DEG,
    scenario_json: str | Path | None = None,
) -> DetailPatch:
    """Rasterise a Randolph-team detail_*.json (boxes + [lon, lat] rings) onto the
    fine grid. A cell is land when its centre is inside a ring or any ring's edge
    passes through it, so rocks smaller than a cell are kept and every coast sits
    at most one cell (about 200 m) seaward.

    scenario_json: one of their scenario files (collab/runs_043a/plan_B.json). Its
    "watch_lines" are hazards the shoreline data does not hold as outlines (Bishop
    Rock, the Seven Stones, Wolf Rock, the Runnel Stone, the Manacles): each line
    of [lat, lon] points is drawn onto the grid as land, as their simulator stops a
    boat that crosses one."""
    import json

    import shapely
    from shapely.geometry import Polygon

    with open(detail_json, encoding="utf-8") as f:
        d = json.load(f)
    (lat_min, lat_max, lon_min, lon_max) = d["boxes"][0]
    polys = []
    for ring in d["polygons"]:
        if len(ring) < 3:
            continue
        g = Polygon(ring)
        polys.append(g if g.is_valid else shapely.make_valid(g))
    land = shapely.union_all(polys)
    shapely.prepare(land)
    nlat = round((lat_max - lat_min) / res)
    nlon = round((lon_max - lon_min) / res)
    lons = lon_min + (np.arange(nlon) + 0.5) * res
    mask = np.zeros((nlat, nlon), dtype=bool)
    for i in range(nlat):
        lat = lat_min + (i + 0.5) * res
        mask[i] = shapely.contains_xy(land, lons, np.full(nlon, lat))
    # Every cell an edge passes through: walk each boundary in steps of a quarter cell.
    edge = shapely.segmentize(shapely.boundary(land), res / 4.0)
    xy = shapely.get_coordinates(edge)
    i = np.floor((xy[:, 1] - lat_min) / res).astype(int)
    j = np.floor((xy[:, 0] - lon_min) / res).astype(int)
    ok = (i >= 0) & (i < nlat) & (j >= 0) & (j < nlon)
    mask[i[ok], j[ok]] = True
    src = f"{d.get('name', '')}; " + "; ".join(d.get("sources", []))
    if scenario_json is not None:
        from shapely.geometry import LineString

        with open(scenario_json, encoding="utf-8") as f:
            watch = json.load(f).get("watch_lines") or {}
        for line in watch.values():
            xy = shapely.get_coordinates(
                shapely.segmentize(LineString([(lon, lat) for lat, lon in line]), res / 4.0)
            )
            i = np.floor((xy[:, 1] - lat_min) / res).astype(int)
            j = np.floor((xy[:, 0] - lon_min) / res).astype(int)
            ok = (i >= 0) & (i < nlat) & (j >= 0) & (j < nlon)
            mask[i[ok], j[ok]] = True
        src += "; watch lines (" + ", ".join(sorted(watch)) + ") from the Randolph team's plan B"
    patch = DetailPatch(mask, lat_min, lon_min, res, src)
    patch.save(out)
    return patch


# Rocks and open water the Cornwall patch must get right (lat, lon, on land?, name).
CORNWALL_CHECKS = [
    (49.9150, -6.3000, True, "St Mary's, Scilly"),
    (49.8925, -6.3450, True, "St Agnes, Scilly"),
    (49.8730, -6.4460, True, "Bishop Rock (watch line)"),
    (49.8670, -6.3990, True, "Western Rocks"),
    (49.9450, -5.8080, True, "Wolf Rock (watch line)"),
    (50.0580, -6.0950, True, "the Seven Stones (watch line)"),
    (49.9600, -5.2050, True, "Lizard Point"),
    (49.7000, -5.2000, False, "the holding point, 30 km south of the Lizard"),
    (49.8500, -5.2000, False, "the Lizard offing, 12 km south"),
    (49.8200, -6.4000, False, "5 km south of the Western Rocks"),
    (49.9600, -6.0000, False, "between Scilly and Land's End"),
]


def main(argv: list[str] | None = None) -> None:
    import argparse

    ap = argparse.ArgumentParser(description="Build a detail-coast patch")
    ap.add_argument("detail_json", help="the Randolph team's detail_cornwall_v2.json")
    ap.add_argument("--out", default=str(CORNWALL_PATH))
    ap.add_argument("--scenario", help="their scenario file, for its watch lines (plan_B.json)")
    a = ap.parse_args(argv)
    p = build(a.detail_json, a.out, scenario_json=a.scenario)
    print(f"{p.nlat} x {p.nlon} cells, {p.mask.mean():.1%} land -> {a.out}")
    bad = 0
    for lat, lon, want, name in CORNWALL_CHECKS:
        got = p.on_land(lat, lon)
        bad += got != want
        print(f"{'ok ' if got == want else 'BAD'} {name}: on_land={got}")
    if bad:
        raise SystemExit(f"{bad} spot checks failed")


if __name__ == "__main__":
    main()
