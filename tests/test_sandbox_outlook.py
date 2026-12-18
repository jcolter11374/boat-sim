"""A "Your call" card's stake against the ghost comes from the forecast, never the true future."""

import pytest
from test_sandbox_helm import MAY1, env  # noqa: F401 - the shared bundle fixture

from boatsim.sandbox.helm import Game


def test_outlook_on_auto_matches_the_ghost_and_leaves_the_game_alone(env):  # noqa: F811
    g = Game(env, launch_index=MAY1, max_days=0.9)
    g.run(hours=3, ghost_passes=False, land_within_km=None, breakdown=False)
    before = (g.mine.state.t, g.mine.state.lat, g.ghost.state.lat, len(g.orders))
    o = g.outlook([{"heading": "auto"}, {"heading": 270, "power": 0.0}], hours=6)
    auto, drift = o["orders"]
    # On auto the boat is the ghost: the same forecast, the same steering, level.
    assert auto["lead_km"] == pytest.approx(o["lead_now_km"], abs=0.05)
    assert drift["lead_km"] < auto["lead_km"]  # drifting west, motors off, loses ground
    # Each line starts at the boat and has a point every 3 h, for the call's map.
    for t in (auto["track"], drift["track"], o["ghost"]["track"]):
        assert t[0] == [round(g.mine.state.lat, 3), round(g.mine.state.lon, 3)] and len(t) == 3
    # And what each line costs: the roughest sea and wind on it, the lowest battery.
    for p in (auto, drift, o["ghost"]):
        assert p["hs_max"] > 0 and p["wind_max"] > 0 and 0 <= p["soc_min"] <= 1
        # And how many knockdowns those seas would be expected to bring: a count, never a roll.
        assert p["knockdowns"] >= 0
    assert (g.mine.state.t, g.mine.state.lat, g.ghost.state.lat, len(g.orders)) == before


def test_best_heading_comes_from_a_fan_around_the_heading_now(env):  # noqa: F811
    g = Game(env, launch_index=MAY1, max_days=0.9)
    g.run(hours=3, ghost_passes=False, land_within_km=None, breakdown=False)
    b = g.best_heading(hours=6)
    assert b["best"] in b["km"] and len(b["km"]) == 7
    assert b["gain_km"] >= 0


def test_outlook_carries_the_current_round_the_lines_for_the_call_map(env):  # noqa: F811
    """Rosa's call map draws the Gulf Stream from outlook()["current"]: a grid round the lines."""
    g = Game(env, launch_index=MAY1, max_days=0.9)
    g.run(hours=3, ghost_passes=False, land_within_km=None, breakdown=False)
    o = g.outlook([{"heading": "auto"}, {"heading": 90, "power": 0.25}])
    c = o["current"]
    assert c is not None and c["nlat"] > 1 and c["nlon"] > 1
    assert len(c["u"]) == len(c["v"]) == c["nlat"] * c["nlon"]
    pts = [
        p
        for tr in [o["ghost"].get("track") or [], *[x.get("track") or [] for x in o["orders"]]]
        for p in tr
    ]
    for la, lo in pts:
        assert c["lat0"] <= la <= c["lat0"] + (c["nlat"] - 1) * c["step"]
        assert c["lon0"] <= lo <= c["lon0"] + (c["nlon"] - 1) * c["step"]


def test_outlook_counts_expected_knockdowns_from_the_boats_own_hazard_numbers(env):  # noqa: F811
    """A storm card needs the risk as a number: the hazard model's rate along each line, summed.
    With breakdowns off there is nothing to expect; rougher hazard numbers expect more."""
    from dataclasses import replace

    g = Game(env, launch_index=MAY1, max_days=0.9)
    g.run(hours=3, ghost_passes=False, land_within_km=None, breakdown=False)
    v = g.mine.c.vessel
    was = v.hazards
    v.hazards = replace(
        was,
        enabled=True,
        knockdown_scale=1.0,
        critical_wave_frac_of_length=0.01,
        critical_wave_frac_of_beam=0.01,
    )
    some = g.outlook([{"heading": "auto"}], hours=6)["orders"][0]["knockdowns"]
    v.hazards = replace(v.hazards, knockdown_scale=2.0)
    twice = g.outlook([{"heading": "auto"}], hours=6)["orders"][0]["knockdowns"]
    v.hazards = replace(v.hazards, enabled=False)
    none = g.outlook([{"heading": "auto"}], hours=6)["orders"][0]["knockdowns"]
    v.hazards = was
    assert some > 0 and twice == pytest.approx(2 * some) and none == 0
