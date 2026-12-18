"""The Cornwall approach study (#50): fine coast, tide overlay, onboard land check."""

from __future__ import annotations

import math
from datetime import datetime, timedelta

import numpy as np
import pytest

from boatsim.autonomy.landwatch import LandWatch, open_km
from boatsim.geo import distance_m
from boatsim.mc import approach as A
from boatsim.runner import detail_coast as D
from boatsim.runner.land import default_land
from boatsim.types import Command, EnvState, Mission, Sensors, Waypoint


def test_the_committed_cornwall_patch_has_the_rocks_the_2km_mask_lacks():
    patch = D.DetailPatch.load(D.CORNWALL_PATH)
    for lat, lon, want, name in D.CORNWALL_CHECKS:
        assert patch.on_land(lat, lon) == want, name
    coarse = default_land()
    assert not coarse.on_land(49.873, -6.446)  # Bishop Rock: not in the 2 km mask
    assert not coarse.on_land(49.945, -5.808)  # Wolf Rock
    assert "OpenStreetMap" in patch.source and "EMODnet" in patch.source


def test_a_patch_replaces_the_coarse_mask_only_inside_its_box():
    land = D.detailed_land()
    coarse = default_land()
    assert land.on_land(49.873, -6.446) and land.on_land(49.867, -6.399)  # rocks appear
    # Outside the box nothing changes: Lisbon, mid Atlantic, Bermuda's cells.
    for lat, lon in ((38.72, -9.14), (40.0, -50.0), (32.30, -64.78), (52.0, -8.5)):
        assert land.on_land(lat, lon) == coarse.on_land(lat, lon)
    # The cheap "no land near" answer is never given near the box, and is the
    # coarse mask's own far from it.
    assert not land.clear_of(49.70, -5.20, 20_000.0)
    assert not land.clear_of(49.50, -6.40, 40_000.0)  # 31 km south of the box edge
    assert land.clear_of(42.0, -48.0, 40_000.0) == coarse.clear_of(42.0, -48.0, 40_000.0)


def test_build_marks_small_rocks_and_watch_lines(tmp_path):
    pytest.importorskip("shapely")
    import json

    box = [49.0, 49.1, -6.1, -6.0]
    rock = [[-6.0501, 49.0501], [-6.0500, 49.0501], [-6.0500, 49.0502], [-6.0501, 49.0501]]
    isle = [[-6.03, 49.02], [-6.02, 49.02], [-6.02, 49.03], [-6.03, 49.03], [-6.03, 49.02]]
    (tmp_path / "d.json").write_text(
        json.dumps({"name": "test", "boxes": [box], "polygons": [rock, isle], "sources": ["x"]})
    )
    (tmp_path / "s.json").write_text(
        json.dumps({"watch_lines": {"reef": [[49.08, -6.09], [49.08, -6.07]]}})
    )
    p = D.build(tmp_path / "d.json", tmp_path / "p.npz", scenario_json=tmp_path / "s.json")
    assert p.on_land(49.05015, -6.05005)  # a 10 m rock keeps its cell
    assert p.on_land(49.025, -6.025) and not p.on_land(49.035, -6.025)
    assert p.on_land(49.08, -6.08) and not p.on_land(49.07, -6.08)  # the watch line
    again = D.DetailPatch.load(tmp_path / "p.npz")
    assert np.array_equal(again.mask, p.mask) and "reef" in again.source


class _Tide:
    def __init__(self):
        from boatsim.oceandata.smoc import CORNWALL_BOX

        self.box = CORNWALL_BOX

    def sample(self, t, lat, lon):
        return {"current_u": 0.3, "current_v": math.nan if lat > 50.4 else -0.4}


class _Still:
    ships = "the wrapped environment's own"

    def sample(self, t, lat, lon):
        return EnvState(current_u=0.1, current_v=0.1, wind_u=5.0)


def test_tide_overlay_adds_the_stream_inside_its_box_only():
    from boatsim.oceandata.smoc import KINDS, TideOverlay

    assert KINDS["tide"][1] == ("utide", "vtide")
    env = TideOverlay(_Still(), _Tide())
    t = datetime(2025, 8, 17)
    inside = env.sample(t, 49.7, -6.0)
    assert (inside.current_u, inside.current_v) == pytest.approx((0.4, -0.3))
    assert inside.wind_u == 5.0
    outside = env.sample(t, 45.0, -20.0)
    assert (outside.current_u, outside.current_v) == (0.1, 0.1)
    on_land = env.sample(t, 50.45, -5.0)  # the tide model has no value: unchanged
    assert (on_land.current_u, on_land.current_v) == (0.1, 0.1)
    assert env.ships == "the wrapped environment's own"


class _Steer:
    """An autopilot that always asks for one heading."""

    def __init__(self, heading):
        self.heading = heading

    def update(self, sensors, mission, t):
        return Command(heading=self.heading, thrust_fraction=0.0)


def _sail(watch, lat, lon, cog, sog_ms, hours=3.0):
    """Feed the watch fixes of a boat moving at cog/sog; return its last command."""
    from boatsim.geo import heading_to_vector, move

    t = datetime(2025, 8, 17)
    mission = Mission(waypoints=[Waypoint(49.7, -5.2)])
    cmd = None
    for k in range(int(hours * 6) + 1):
        e, n = heading_to_vector(cog, sog_ms * 600.0 * k)
        la, lo = move(lat, lon, e, n)
        s = Sensors(t=t + timedelta(minutes=10 * k), lat=la, lon=lo, heading=90.0, soc=1.0)
        cmd = watch.update(s, mission, s.t)
    return cmd


def test_open_km_finds_the_western_rocks_that_coarse_sampling_steps_over():
    land = D.detailed_land()
    # The Randolph team's example: from 49.81N 6.40W due north.
    fine = open_km(49.81, -6.40, 0.0, land.on_land, 15.0, step_km=0.5, lane_km=0.0)
    assert 5.0 < fine < 8.0
    # Sampled only every 3.75 km (their run 044 check: 4 points in 15 km) the same line
    # can step over rocks a few hundred metres across; every 0.5 km it can't.
    coarse = open_km(49.83, -6.42, 0.0, land.on_land, 15.0, step_km=3.75, lane_km=0.0)
    fine2 = open_km(49.83, -6.42, 0.0, land.on_land, 15.0, step_km=0.5, lane_km=0.0)
    assert fine2 < coarse


def test_land_watch_acts_on_the_track_not_only_the_heading():
    land = D.detailed_land()
    # 25 km south of the Western Rocks, asked to steer east (clear water), but being
    # set due north at 0.5 m/s: 14 hours from the rocks.
    for mode, acts in (("distance", False), ("time", True)):
        w = LandWatch(_Steer(90.0), land, mode=mode, net_hours=2.0)
        cmd = _sail(w, 49.64, -6.40, cog=0.0, sog_ms=0.5, hours=2.0)
        assert (w.escapes > 0) == acts, mode
        if acts:
            assert 90.0 < cmd.heading < 270.0  # steers for open water to the south
        else:
            assert cmd.heading == 90.0
    # The 24 hour check as it comes (a whole tide of fixes first): set north at
    # 0.4 m/s from 35 km south of the rocks, it acts once it has 12 hours of fixes.
    w = LandWatch(_Steer(90.0), land, mode="time")
    _sail(w, 49.55, -6.40, cog=0.0, sog_ms=0.4, hours=11.0)
    assert w.escapes == 0
    w = LandWatch(_Steer(90.0), land, mode="time")
    cmd = _sail(w, 49.55, -6.40, cog=0.0, sog_ms=0.4, hours=13.0)
    assert w.escapes == 1 and 90.0 < cmd.heading < 270.0
    # 8 km off, the 15 km check sees them too.
    w = LandWatch(_Steer(90.0), land, mode="distance")
    cmd = _sail(w, 49.80, -6.40, cog=0.0, sog_ms=0.5, hours=1.0)
    assert w.escapes == 1 and 90.0 < cmd.heading < 270.0
    # Moving away to the south with open water ahead: it leaves the helm alone.
    w = LandWatch(_Steer(180.0), land, mode="time")
    assert _sail(w, 49.64, -6.40, cog=180.0, sog_ms=0.5).heading == 180.0 and w.escapes == 0
    # Mid-ocean: the cheap precheck answers and nothing is probed.
    w = LandWatch(_Steer(90.0), land, mode="time")
    assert _sail(w, 45.0, -30.0, cog=0.0, sog_ms=0.5).heading == 90.0


def test_land_watch_holds_its_escape_then_hands_back():
    land = D.detailed_land()
    w = LandWatch(_Steer(0.0), land, mode="distance", hold_hours=2.0)
    mission = Mission(waypoints=[Waypoint(49.7, -5.2)])
    t = datetime(2025, 8, 17)
    near = Sensors(t=t, lat=49.80, lon=-6.40, heading=0.0, soc=1.0)
    assert w.update(near, mission, t).heading != 0.0  # land ahead on the heading
    far = Sensors(t=t + timedelta(hours=1), lat=49.40, lon=-6.40, heading=0.0, soc=1.0)
    assert w.update(far, mission, far.t).heading != 0.0  # clear now, but still holding
    later = Sensors(t=t + timedelta(hours=3), lat=49.40, lon=-6.40, heading=0.0, soc=1.0)
    assert w.update(later, mission, later.t).heading == 0.0


def test_cases_start_250_km_out_and_pair_up():
    for name, (_, wps, hold) in A.APPROACHES.items():
        start = A.start_point(name)
        assert distance_m(*start, *wps[0]) == pytest.approx(250_000.0, rel=0.01)
        assert start[1] < wps[0][1] - 3.0  # out to the west, in from the Grand Banks
        assert not D.detailed_land().on_land(*hold)
    for name, case in A.CASES.items():
        assert case.against is None or case.against in A.CASES, name
        assert case.label
    days = A.start_days(2025)
    assert days[0] == datetime(2025, 7, 20, 12) and days[-1] <= datetime(2025, 10, 31, 12)
    assert len(days) == 52


def test_a_case_builds_the_boat_the_coast_and_the_check():
    job = A.ApproachVoyage(case="b90_time", weather="constant")
    c = job.components(1)
    assert isinstance(c.autopilot, LandWatch) and c.autopilot.mode == "time"
    assert isinstance(c.land, D.SweptLand) and isinstance(c.land.land, D.DetailedLand)
    assert c.base.land is c.land.land
    assert c.finish.reached(49.70, -5.20) and not c.finish.reached(49.85, -5.20)
    assert c.vessel.hull.fouling_onset_days == -A.DAYS_AT_SEA  # weed from 110 days at sea
    plain = A.ApproachVoyage(case="b_coarse_notide", weather="constant").components(1)
    assert not isinstance(plain.autopilot, LandWatch) and plain.land.land is default_land()
    assert [(w.lat, w.lon) for w in job.mission().waypoints][-1] == (49.70, -5.20)


def test_where_aground_names_the_place():
    assert A.where_aground(49.87, -6.40) == "Scilly"
    assert A.where_aground(49.96, -5.21) == "the Lizard"
    assert A.where_aground(49.945, -5.808) == "Wolf Rock"
    assert A.where_aground(50.06, -6.10) == "Seven Stones"


def test_cli_run_and_report_on_made_up_weather(tmp_path, capsys):
    A.main(
        ["run", "2025", "--cases", "b_none", "b_time", "--every-days", "40", "--constant",
         "--workers", "1", "--out", str(tmp_path)]
    )  # fmt: skip
    A.main(["report", str(tmp_path / "approach_2025.csv"), "--out", str(tmp_path)])
    md = (tmp_path / "approach_report.md").read_text()
    assert "our model of the randolph team's boat" in md.lower()
    assert "`b_time`" in md and "b_none" in md
    out = capsys.readouterr().out
    assert "Cornwall approach study" in out


def test_swept_land_catches_a_rock_the_boat_would_step_over():
    """A rock one fine cell wide between two 10-minute positions still stops the boat."""
    from boatsim.runner.detail_coast import SweptLand

    class OneRock:
        def on_land(self, lat, lon):
            return abs(lat - 49.9000) < 0.001 and abs(lon + 6.0000) < 0.001

    plain = OneRock()
    a, b = (49.9000, -6.0040), (49.9000, -5.9960)  # about 570 m apart, rock between
    assert not plain.on_land(*a) and not plain.on_land(*b)
    swept = SweptLand(plain)
    assert not swept.on_land(*a)
    assert swept.on_land(*b)
    assert swept.hit is not None and abs(swept.hit[1] + 6.0) < 0.0011
    # A jump far longer than one step (a new voyage, say) is not swept.
    far = SweptLand(plain)
    assert not far.on_land(49.9, -6.5)
    assert not far.on_land(49.9, -5.5)


def test_default_sensitivity_batch_leaves_out_the_december_rows():
    from boatsim.mc import sensitivity as S

    assert "randolph_cornwall_b" in S.VARIANTS and "science_core" in S.VARIANTS
    assert not [k for k in S.FIRST_BATCH if k.startswith(("randolph_cornwall", "science_"))]
    assert "no_tactician" in S.FIRST_BATCH
