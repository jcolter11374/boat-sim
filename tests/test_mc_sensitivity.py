"""Sensitivity study (#21): offline tests on constant made-up weather."""

from __future__ import annotations

import math
from datetime import datetime

import pandas as pd
import pytest

from boatsim.basestation import ForecastReplanPolicy, HoldCoursePolicy
from boatsim.mc import sensitivity as S


def _components(name):
    return S.SensitivityVoyage(
        variant=name, weather="constant", unknown_p_by_60_days=0.0
    ).components(1)


def test_window_launches_cover_april_to_june_only():
    ts = S.window_launches(2020, 10)
    assert ts[0] == datetime(2020, 4, 1, 12)
    assert {t.month for t in ts} == {4, 5, 6}
    assert len(ts) == 10  # Apr 1, 11, 21, May 1, 11, 21, 31, Jun 10, 20, 30


def test_variants_change_what_they_say_and_nothing_else():
    base = _components("baseline")
    assert isinstance(base.base, ForecastReplanPolicy) and base.base.min_gain_h < 100

    batt = _components("battery_640")
    assert batt.vessel.inner.battery.capacity_wh == 640
    assert batt.vessel.inner.hazards.unknown_p_by_60_days == 0.0  # override survives

    assert _components("solar_350").vessel.inner.solar.rated_wp == 350
    assert _components("cruise_30w").autopilot.cruise_fraction == pytest.approx(0.30)
    assert base.autopilot.cruise_fraction == pytest.approx(0.25)
    assert _components("hold_at_30").autopilot.hold_below_soc == 0.30
    assert _components("no_throttle_back").autopilot.throttle_scale(0.2) == 1.0
    assert base.autopilot.throttle_scale(0.2) < 1.0

    one = _components("one_thruster")
    assert one.vessel.inner.thruster_parts == ("thruster_centre",)
    assert one.autopilot.thruster_count == 1
    assert one.autopilot.cruise_fraction == pytest.approx(25 / 50)
    assert _components("battery_640").autopilot.thruster_count == 2

    assert base.link.mailbox == "with_report"
    assert _components("mailbox_scheduled").link.mailbox == "scheduled"

    assert math.isinf(_components("no_corrections").base.min_gain_h)
    assert isinstance(_components("silent_base").base, HoldCoursePolicy)


def test_every_variant_builds_and_has_a_plain_label():
    for name, v in S.VARIANTS.items():
        _components(name)
        assert v.label and v.group


def test_run_year_pairs_variants_on_the_same_seeds():
    df = S.run_year(
        2020,
        ("baseline", "cruise_30w"),
        every_days=45,
        workers=1,
        weather="constant",
        max_days=3,
        unknown_p_by_60_days=0.0,
    )
    a, b = (df[df["variant"] == n].reset_index() for n in ("baseline", "cruise_30w"))
    assert list(a["seed"]) == list(b["seed"]) == [2020000, 2020001, 2020002]
    assert list(a["start"]) == list(b["start"])
    assert (b["km_from_drop"] > a["km_from_drop"]).all()  # more power, further in 3 days


def test_sign_test():
    assert S.sign_test(0, 0) == 1.0
    assert S.sign_test(3, 3) == 1.0
    assert S.sign_test(6, 0) == pytest.approx(2 / 64)


def _row(variant, seed, outcome, days=60.0):
    return {
        "variant": variant,
        "start": datetime(2020, 4, 1, 12),
        "seed": seed,
        "outcome": outcome,
        "days": days,
        "year": 2020,
        "month": 4,
        "ending": outcome,
        "airtime_usd": 80.0,
        "min_soc": 0.5,
        "unknown_p_run": 0.0,
        "unknown_shape": 0.5,
    }


def test_compare_counts_flips_against_the_baseline():
    rows = [_row("baseline", s, "arrived" if s < 8 else "timeout") for s in range(10)]
    rows += [_row("solar_350", s, "arrived" if s >= 2 else "timeout") for s in range(10)]
    t = S.compare(pd.DataFrame(rows)).set_index("variant")
    assert t.loc["solar_350", "gained"] == 2 and t.loc["solar_350", "lost"] == 2
    assert t.loc["solar_350", "arrived"] == 8
    md = S.report_markdown(pd.DataFrame(rows))
    assert "| Bigger panels (350 W) | 8/10 | 8 |" in md
    header, sep = [ln for ln in md.splitlines() if ln.startswith("|")][:2]
    assert header.count("|") == sep.count("|")


def test_cli_run_and_report(tmp_path):
    S.main(
        [
            "run",
            "2020",
            "--constant",
            "--every-days",
            "60",
            "--max-days",
            "2",
            "--workers",
            "1",
            "--variants",
            "silent_base",
            "--out",
            str(tmp_path),
        ]
    )
    df = pd.read_csv(tmp_path / "sensitivity_2020.csv")
    assert set(df["variant"]) == {"baseline", "silent_base"}  # baseline always added
    assert (df["unknown_p_run"] == 0.0).all()
    S.main(["report", str(tmp_path / "sensitivity_2020.csv"), "--out", str(tmp_path)])
    assert "Base sends nothing" in (tmp_path / "sensitivity_report.md").read_text()


def test_rows_record_whether_ship_traffic_was_on():
    df = S.run_year(
        2020,
        ("baseline",),
        every_days=90,
        workers=1,
        weather="constant",
        max_days=1,
        unknown_p_by_60_days=0.0,
    )
    assert not df["ships"].any()  # constant weather has no ship map


def test_finish_variants_set_route_target_and_rule():
    from boatsim.runner.arrival import FinishTarget

    north = S.SensitivityVoyage(variant="target_51n", weather="constant")
    c = north.components(1)
    assert isinstance(c.finish, FinishTarget) and (c.finish.lat, c.finish.lon) == (51.0, -16.0)
    assert [(w.lat, w.lon) for w in north.mission().waypoints] == [S.BAY_MOUTH, (51.0, -16.0)]
    assert c.base.route[-1].lat == 51.0  # base plans toward the same target
    old = S.SensitivityVoyage(variant="old_rule", weather="constant").components(1)
    assert old.finish.reached(38.5, -27.0)  # Azores counted under the old rule
    assert not old.finish.reached(39.5, -13.5)  # the new target is open ocean
    base = S.SensitivityVoyage(weather="constant")
    assert [(w.lat, w.lon) for w in base.mission().waypoints] == [S.BAY_MOUTH, (39.5, -13.5)]
    dog = S.SensitivityVoyage(variant="dogleg_azores", weather="constant")
    assert dog.mission().waypoints[1].lat == 36.0  # old route, south of the Azores


def test_cornwall_variants_sail_the_randolph_teams_own_route():
    """Rev E1 on her own voyage (#50): Hatteras drop, south of the Grand Banks, an approach
    south of Scilly and a circle at the holding point; land anywhere is not a finish."""
    design = "configs/randolph_rev_e1.yaml"
    for name, hold in (
        ("randolph_cornwall_old", (49.85, -5.20)),
        ("randolph_cornwall_b", (49.70, -5.20)),
        ("randolph_cornwall_b90", (49.70, -5.20)),
    ):
        job = S.SensitivityVoyage(variant=name, design_path=design, weather="constant")
        pts = [(w.lat, w.lon) for w in job.mission().waypoints]
        assert pts[0] == job.drop_point() == (34.95, -75.35)  # the yaml's own drop
        assert pts[2] == (42.0, -48.0) and pts[-1] == hold
        c = job.components(1)
        assert isinstance(c.finish, S.PointFinish) and c.finish.radius_m == 5000.0
        assert c.finish.reached(hold[0] + 0.03, hold[1])  # 3.3 km north of the point
        assert not c.finish.reached(hold[0] + 0.06, hold[1])  # 6.7 km: not yet
        assert not c.finish.reached(49.92, -6.30)  # St Mary's, Scilly: aground, not home
        assert c.base.route[-1].lat == hold[0]  # base plans toward the same point
    b = S.VARIANTS["randolph_cornwall_b"].route
    b90 = S.VARIANTS["randolph_cornwall_b90"].route
    assert b[3] == (49.35, -7.20) and b90[3] == (48.90, -7.20)  # B90 runs further south


def test_science_rows_change_only_the_payload_and_pair_with_plan_b():
    """The Randolph team's science payload (#50) on Rev F: same route and finish as plan B,
    heavier, hungrier and draggier, and paired against plan B in the report."""
    design = "configs/randolph_rev_f.yaml"
    plan = S.SensitivityVoyage(
        variant="randolph_cornwall_b", design_path=design, weather="constant"
    )
    base = plan.components(1).vessel.inner
    names = [n for n in S.VARIANTS if n.startswith("science_")]
    assert len(names) == 7
    for name in names:
        v = S.VARIANTS[name]
        assert v.against == "randolph_cornwall_b"
        assert v.route == S.VARIANTS["randolph_cornwall_b"].route
        job = S.SensitivityVoyage(variant=name, design_path=design, weather="constant")
        boat = job.components(1).vessel.inner
        assert boat.hull.wetted_area_m2 > base.hull.wetted_area_m2
    proud = (
        S.SensitivityVoyage(variant="science_full_proud", design_path=design, weather="constant")
        .components(1)
        .vessel.inner
    )
    assert proud.hazards.entangle_per_day > base.hazards.entangle_per_day
    fault = (
        S.SensitivityVoyage(variant="science_core_fault", design_path=design, weather="constant")
        .components(1)
        .vessel.inner
    )
    assert fault.hazards.electronics_per_day > base.hazards.electronics_per_day


def test_every_target_is_on_the_eastern_line():
    for name, v in S.VARIANTS.items():
        if isinstance(v.finish, tuple) and len(v.finish) == 2:
            S.SensitivityVoyage(variant=name, weather="constant").components(1)  # validates


def test_hazard_variants_switch_shakedown_and_rate_set():
    base = S.SensitivityVoyage(weather="constant").components(1).vessel.inner.hazards
    assert base.rate_set == "planning" and base.shakedown_days == 14.0
    no = S.SensitivityVoyage(variant="no_shakedown", weather="constant").components(1)
    assert no.vessel.inner.hazards.shakedown_days == 0.0
    hist = S.SensitivityVoyage(variant="historical_rates", weather="constant").components(1)
    assert hist.vessel.inner.hazards.rate_set == "historical"
    assert hist.vessel.inner.hazards.unknown_p_by_60_days == 0.0  # override survives


def test_replan_threshold_variants():
    assert _components("baseline").base.min_gain_h == 6.0
    assert _components("replan_24h").base.min_gain_h == 24.0
    r72 = _components("replan_72h").base
    assert isinstance(r72, ForecastReplanPolicy) and r72.min_gain_h == 72.0
    assert r72.route[-1].lat == 39.5  # still toward the default target


def test_wearout_variants_set_the_knob():
    base = S.SensitivityVoyage(weather="constant").components(1).vessel.inner.hazards
    assert base.wearout_k == 1.0  # off by default: results unchanged
    hz = S.SensitivityVoyage(variant="historical_wearout_high", weather="constant").components(1)
    h = hz.vessel.inner.hazards
    assert h.rate_set == "historical" and h.wearout_k == 2.24 and h.wearout_t_ref_days == 48.6


def test_record_bound_variants():
    def hz(name):
        return (
            S.SensitivityVoyage(variant=name, weather="constant").components(1).vessel.inner.hazards
        )

    assert hz("historical_common_1_0").electronics_common_cause == 1.0
    assert hz("historical_common_0_1").electronics_common_cause == 0.1
    x30 = hz("historical_inverted_x30")
    assert x30.rate_set == "historical" and x30.p_inverted_stuck == pytest.approx(
        30 * hz("baseline").p_inverted_stuck
    )


def test_drop_is_100km_out_and_variants_move_it():
    from boatsim.config import load_design
    from boatsim.mc.deadboat import start_point
    from boatsim.runner.simulate import DROP_POINT, default_mission

    v = load_design("configs/v4_kayak.yaml").voyage
    assert (v["drop_lat"], v["drop_lon"]) == DROP_POINT
    assert DROP_POINT == pytest.approx(start_point("100km"), abs=0.01)
    assert (default_mission().waypoints[0].lat, default_mission().waypoints[0].lon) == DROP_POINT
    assert S.SensitivityVoyage(variant="drop_29km").drop_point() == (36.85, -75.70)
    assert S.SensitivityVoyage().drop_point() == DROP_POINT
    assert (36.79, -75.48) == pytest.approx(start_point("50km"), abs=0.01)


def test_routing_variants_swap_only_base_and_its_forecast():
    """#269 study: the routing rows change base (and the forecast's error), nothing else."""
    from boatsim.basestation.isochrone import IsochroneReplanPolicy, SteadyPolar

    def comps(name):
        return S.SensitivityVoyage(
            variant=name,
            design_path="configs/stock_sail_drone7.yaml",
            weather="constant",
            unknown_p_by_60_days=0.0,
        ).components(1)

    base, iso, table = comps("fan"), comps("isochrone"), comps("fan_table")
    assert type(base.base) is ForecastReplanPolicy and base.base.polar is None
    assert isinstance(iso.base, IsochroneReplanPolicy)
    # The drone's own default since 11 Nov 2026 (Ravi's gate, Maya).
    assert isinstance(comps("baseline").base, IsochroneReplanPolicy)
    assert type(table.base) is ForecastReplanPolicy and isinstance(table.base.polar, SteadyPolar)
    assert iso.forecast.scale == base.forecast.scale == 1.0
    assert comps("isochrone_forecast_x2").forecast.scale == 2.0
    assert type(iso.vessel.inner) is type(base.vessel.inner)
    assert S.VARIANTS["isochrone_forecast_x2"].against == "fan_forecast_x2"


def test_paired_days_saved_against_the_named_row():
    rows = []
    for name, days in [("fan_forecast_x2", (40.0, 50.0)), ("isochrone_forecast_x2", (35.0, 52.0))]:
        for i, d in enumerate(days):
            rows.append(
                {
                    "variant": name,
                    "start": f"2020-04-0{i + 1}",
                    "seed": i,
                    "outcome": "arrived",
                    "days": d,
                    "min_soc": 1.0,
                    "airtime_usd": 1.0,
                }
            )
    base = [dict(r, variant="baseline") for r in rows[:2]]
    t = S.compare(pd.DataFrame(base + rows)).set_index("variant")
    r = t.loc["isochrone_forecast_x2"]
    assert r["against"] == "fan_forecast_x2" and r["both_finished"] == 2
    assert r["faster"] == 1 and r["slower"] == 1 and r["median_days_saved"] == pytest.approx(1.5)


def test_cli_trace_prints_one_launch_step_by_step(tmp_path, capsys):
    """Chasing one voyage (Maya, 11 Nov 2026): the launch's seed is the one run
    gives it, and the log shows its events and a row every so many hours."""
    args = ["trace", "2020-04-21", "--constant", "--max-days", "2", "--every-hours", "24"]
    S.main([*args, "--out", str(tmp_path)])
    out = capsys.readouterr().out
    assert "== baseline: configs/v4_kayak.yaml, launch 2020-04-21 12:00, seed 2020002" in out
    assert "outcome timeout after 2.0 days" in out
    rows = [ln for ln in out.splitlines() if ln[:6].strip().replace(".", "").isdigit()]
    assert [round(float(r.split()[0])) for r in rows] == [0, 1]  # a row a day
    with pytest.raises(SystemExit, match="not a launch day"):
        S.main(["trace", "2020-04-22", "--constant", "--out", str(tmp_path)])


def test_no_tactician_puts_the_drone_back_on_its_wing_logic():
    from boatsim.autonomy.sailing import tactician_for

    def vessel(name):
        return (
            S.SensitivityVoyage(
                variant=name,
                design_path="configs/stock_sail_drone7.yaml",
                weather="constant",
                unknown_p_by_60_days=0.0,
            )
            .components(1)
            .vessel
        )

    assert tactician_for(vessel("baseline")) is not None
    assert tactician_for(vessel("no_tactician")) is None
