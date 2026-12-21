"""The onboard land check's look-ahead and escape rule (autonomy/landwatch.py), on
made-up coasts so each rule is tested on its own. The real-coast tests and the study
are in test_cornwall_approach.py."""

import itertools
import math
from datetime import datetime, timedelta

from boatsim.autonomy.landwatch import LandWatch
from boatsim.autonomy.sphere import wrap180
from boatsim.geo import heading_to_vector, move
from boatsim.types import Command, Mission, Sensors, Waypoint

T0 = datetime(2025, 8, 17)


class _Coast:
    """Land wherever `rule(lat, lon)` says."""

    def __init__(self, rule):
        self.on_land = rule


class _Steer:
    def __init__(self, heading):
        self.heading = heading

    def update(self, sensors, mission, t):
        return Command(heading=self.heading, thrust_fraction=0.0)


def _drift(watch, lat, lon, cog, sog_ms, hours, wp=(49.0, -4.0), wind_from=None, t0=T0):
    """Feed the watch 10-minute fixes of a boat moving over the ground at cog/sog,
    its bow on the heading its autopilot asks for."""
    mission = Mission(waypoints=[Waypoint(*wp)])
    cmd, bow = None, watch.inner.heading
    for k in range(int(hours * 6) + 1):
        e, n = heading_to_vector(cog, sog_ms * 600.0 * k)
        la, lo = move(lat, lon, e, n)
        s = Sensors(
            t=t0 + timedelta(minutes=10 * k), lat=la, lon=lo, heading=bow, soc=1.0,
            wind_from_deg=wind_from, wind_speed_ms=None if wind_from is None else 8.0,
        )  # fmt: skip
        cmd = watch.update(s, mission, s.t)
    return cmd, (la, lo)


NORTH_SHORE = _Coast(lambda lat, lon: lat >= 50.0)  # a straight coast along 50N


def test_the_wanted_heading_is_not_looked_along_past_the_waypoint():
    # 13 km off the coast and steering straight at it, but for a hold point 2 km
    # ahead (11 km off the coast): the boat stops there, so the land is no threat.
    for mode in ("distance", "time"):
        w = LandWatch(_Steer(0.0), NORTH_SHORE, mode=mode)
        cmd, _ = _drift(w, 49.88, -5.0, cog=90.0, sog_ms=0.01, hours=1.0, wp=(49.90, -5.0))
        assert w.escapes == 0 and cmd.heading == 0.0, mode
    # The same boat with its waypoint beyond the coast is steering at land.
    w = LandWatch(_Steer(0.0), NORTH_SHORE, mode="distance")
    cmd, _ = _drift(w, 49.88, -5.0, cog=90.0, sog_ms=0.01, hours=1.0, wp=(50.3, -5.0))
    assert w.escapes == 1 and cmd.heading != 0.0
    assert w.history[0][1] == "heading"


def test_the_track_is_cut_at_the_waypoint_only_if_it_leads_there():
    # Making 0.6 m/s north toward a hold point 11 km off the coast: in 24 hours that
    # track runs 52 km, far past the coast, but it leads to the waypoint.
    w = LandWatch(_Steer(0.0), NORTH_SHORE, mode="time", net_hours=2.0)
    _drift(w, 49.60, -5.0, cog=0.0, sog_ms=0.6, hours=2.0, wp=(49.90, -5.0))
    assert w.escapes == 0
    # The same track with the waypoint 20 km off to one side misses it: the boat is
    # being carried at the coast, and the check acts.
    w = LandWatch(_Steer(90.0), NORTH_SHORE, mode="time", net_hours=2.0)
    _drift(w, 49.60, -5.0, cog=0.0, sog_ms=0.6, hours=2.0, wp=(49.90, -4.72))
    assert w.escapes == 1 and w.history[0][1] == "track"


def test_steered_at_land_it_goes_round_on_the_side_nearest_its_course():
    # An island 10 km square, dead ahead to the east; the course wanted is a little
    # north of east, so the short way round is north about.
    island = _Coast(lambda lat, lon: 49.45 <= lat <= 49.55 and -4.86 <= lon <= -4.72)
    w = LandWatch(_Steer(80.0), island, mode="distance")
    cmd, _ = _drift(w, 49.50, -5.0, cog=80.0, sog_ms=0.3, hours=0.5, wp=(49.6, -4.0))
    assert w.escapes == 1 and w.history[0][1] == "heading"
    assert 0.0 < wrap180(80.0 - cmd.heading) <= 60.0  # north about, not turned back
    # The first version steered straight away from the land: west, away from the waypoint.
    assert abs(wrap180(cmd.heading - 260.0)) > 90.0
    # With the wind in the north-east the boat can't sail north about: south about.
    w = LandWatch(_Steer(80.0), island, mode="distance", no_go_deg=50.0)
    cmd, _ = _drift(
        w, 49.50, -5.0, cog=80.0, sog_ms=0.3, hours=0.5, wp=(49.6, -4.0), wind_from=45.0
    )
    assert 0.0 < wrap180(cmd.heading - 80.0) <= 75.0
    assert abs(wrap180(cmd.heading - 45.0)) >= 50.0


def test_carried_at_land_it_steers_across_the_set_toward_the_open_side():
    # A coast along 50N that ends at 5.0W, open sea east of that. The boat is 30 km
    # south of it, 10 km west of its end, pointed east at clear water and being set
    # due north at 0.6 m/s.
    cape = _Coast(lambda lat, lon: lat >= 50.0 and lon <= -5.0)
    w = LandWatch(_Steer(90.0), cape, mode="time", net_hours=2.0)
    cmd, _ = _drift(w, 49.73, -5.14, cog=0.0, sog_ms=0.6, hours=2.0)
    assert w.escapes == 1 and w.history[0][1] == "track"
    assert cmd.heading == 120.0  # across the set to the east, a little against it
    # The coast ends to the west instead, and the east side is all land: west about,
    # though the waypoint lies east (2 km to its west end, 40 km of it to the east).
    cape_w = _Coast(lambda lat, lon: lat >= 50.0 and lon >= -5.17)
    w = LandWatch(_Steer(90.0), cape_w, mode="time", net_hours=2.0)
    cmd, _ = _drift(w, 49.73, -5.14, cog=0.0, sog_ms=0.6, hours=2.0)
    assert cmd.heading == 240.0
    # Both ends equally near: the waypoint's side.
    bar = _Coast(lambda lat, lon: lat >= 50.0 and -5.28 <= lon <= -5.0)
    w = LandWatch(_Steer(90.0), bar, mode="time", net_hours=2.0)
    cmd, _ = _drift(w, 49.73, -5.14, cog=0.0, sog_ms=0.6, hours=2.0)
    assert cmd.heading == 120.0


def test_the_long_look_uses_the_course_made_good_over_a_whole_tide():
    # 30 km off the coast, the tide carries the boat north for 6.2 hours at 0.5 m/s
    # and back again; over the tide it goes nowhere.
    def tide(watch):
        _, (la, lo) = _drift(watch, 49.73, -5.0, cog=0.0, sog_ms=0.5, hours=6.2)
        t1 = T0 + timedelta(hours=6.2, minutes=10)
        _drift(watch, la, lo, cog=180.0, sog_ms=0.5, hours=6.2, t0=t1)
        return watch.escapes

    assert tide(LandWatch(_Steer(90.0), NORTH_SHORE, mode="time")) == 0
    # Read off the last two hours' track alone, the flood looks like 43 km a day
    # toward the coast (the first version did this).
    assert tide(LandWatch(_Steer(90.0), NORTH_SHORE, mode="time", net_hours=2.0)) >= 1
    # A steady set north at the same speed is a real threat, and it acts.
    w = LandWatch(_Steer(90.0), NORTH_SHORE, mode="time")
    _drift(w, 49.60, -5.0, cog=0.0, sog_ms=0.4, hours=11.0)
    assert w.escapes == 0  # not until it has a whole tide of fixes
    w = LandWatch(_Steer(90.0), NORTH_SHORE, mode="time")
    _drift(w, 49.60, -5.0, cog=0.0, sog_ms=0.4, hours=13.0)
    assert w.escapes == 1 and w.history[0][0] < T0 + timedelta(hours=12.5)


def test_it_keeps_the_heading_it_picked_while_that_still_serves():
    cape = _Coast(lambda lat, lon: lat >= 50.0 and lon <= -5.0)
    w = LandWatch(_Steer(90.0), cape, mode="time", net_hours=2.0)
    mission = Mission(waypoints=[Waypoint(49.0, -4.0)])
    seen = set()
    for k in range(30):  # set north, the track swinging 20 degrees either way
        cog = 20.0 * math.sin(k / 3.0)
        e, n = heading_to_vector(cog % 360.0, 0.6 * 600.0 * k)
        la, lo = move(49.73, -5.14, e, n)
        s = Sensors(t=T0 + timedelta(minutes=10 * k), lat=la, lon=lo, heading=0.0, soc=1.0)
        cmd = w.update(s, mission, s.t)
        if w.escape_heading is not None:
            seen.add(cmd.heading)
    assert w.escapes == 1 and len(seen) == 1


def test_hemmed_in_it_takes_the_heading_with_the_most_water():
    # In a bay 34 km long, closed on every side, steered at the head of it: no
    # heading has 30 km of clear water, so it takes the longest one.
    bay = _Coast(lambda lat, lon: lat >= 50.0 or lon >= -4.9 or lat <= 49.80 or lon <= -5.38)
    w = LandWatch(_Steer(0.0), bay, mode="distance")
    cmd, _ = _drift(w, 49.93, -5.0, cog=0.0, sog_ms=0.3, hours=0.5, wp=(50.5, -5.0))
    assert cmd.heading == 240.0
    # With the wind from there it takes the longest one it can sail.
    w = LandWatch(_Steer(0.0), bay, mode="distance")
    cmd, _ = _drift(
        w, 49.93, -5.0, cog=0.0, sog_ms=0.3, hours=0.5, wp=(50.5, -5.0), wind_from=250.0
    )
    assert abs(wrap180(cmd.heading - 250.0)) >= 50.0 and cmd.heading != 0.0


def test_a_set_that_crosses_the_waypoint_is_still_looked_along_past_it():
    # Set north at 0.6 m/s over a waypoint 11 km off the coast while steering east
    # for it: the set will not stop at the waypoint, so the look is not cut there.
    w = LandWatch(_Steer(90.0), NORTH_SHORE, mode="time", net_hours=2.0)
    _drift(w, 49.60, -5.0, cog=0.0, sog_ms=0.6, hours=2.0, wp=(49.90, -5.0))
    assert w.escapes == 1 and w.history[0][1] == "track"


def test_an_escape_carries_on_through_a_lost_fix_and_can_be_copied():
    import copy

    w = LandWatch(_Steer(0.0), NORTH_SHORE, mode="distance")
    cmd, (la, lo) = _drift(w, 49.93, -5.0, cog=0.0, sog_ms=0.3, hours=0.5, wp=(50.5, -5.0))
    assert w.escape_heading is not None and cmd.heading == w.escape_heading
    blind = Sensors(t=T0 + timedelta(hours=1), lat=la, lon=lo, heading=0.0, soc=1.0, gps_ok=False)
    mission = Mission(waypoints=[Waypoint(50.5, -5.0)])
    assert w.update(blind, mission, blind.t).heading == w.escape_heading
    assert copy.deepcopy(w).escapes == w.escapes


def _sail_round_island(set_north_ms: float, mode: str, set_east_ms: float = 0.0, **settings):
    """The real waypoint follower inside the check, on a boat making 0.4 m/s through
    the water toward a waypoint with an island 10 km square in the way, in a steady
    set north (and east). Returns (arrived, headings steered while escaping, the follower's
    crab angle while escaping, the watch)."""
    from boatsim.autonomy.guidance import WaypointAutopilot
    from boatsim.geo import distance_m

    class _Inner:  # as SafeModeAutopilot holds it
        def __init__(self):
            self.guidance = WaypointAutopilot(steer="track")

        def update(self, sensors, mission, t):
            return self.guidance.update(sensors, mission, t)

    island = _Coast(lambda lat, lon: 49.45 <= lat <= 49.55 and -4.86 <= lon <= -4.72)
    w = LandWatch(_Inner(), island, mode=mode, **settings)
    wp = (49.5, -4.3)
    mission = Mission(waypoints=[Waypoint(*wp)])
    la, lo, t, bow = 49.50, -5.2, T0, 90.0
    steered, crab = [], []
    for _ in range(6 * 90):
        s = Sensors(t=t, lat=la, lon=lo, heading=bow, soc=1.0)
        bow = w.update(s, mission, t).heading
        if w.escape_heading is not None:
            steered.append(bow)
            crab.append(w.inner.guidance.crab_deg)
        e, n = heading_to_vector(bow, 0.4 * 600.0)
        la, lo = move(la, lo, e + set_east_ms * 600.0, n + set_north_ms * 600.0)
        t += timedelta(minutes=10)
        assert not island.on_land(la, lo)
        if distance_m(la, lo, *wp) < 5000.0:
            return True, steered, crab, w
    return False, steered, crab, w


def test_it_goes_round_an_island_and_gets_there():
    # An early version flipped between north about and south about and stopped
    # 3 km short of the island for good. And when the follower was left to learn
    # a crab angle from the escape, its wanted heading swung by up to 95 degrees.
    for set_north in (0.0, 0.1, 0.2, -0.2):
        for mode in ("distance", "time"):
            arrived, steered, crab, _ = _sail_round_island(set_north, mode)
            assert arrived and steered, (set_north, mode)
            assert max(crab) - min(crab) < 10.0, (set_north, mode)
            changes = sum(1 for a, b in itertools.pairwise(steered) if a != b)
            assert changes <= 20, (set_north, mode)  # was over 100 when it hunted


def test_no_second_big_turn_soon_after_the_last():
    # In a set to the north-east, going round the island and crossing the set want
    # opposite headings, and which applies changes from step to step.
    def big_turns(**settings):
        arrived, steered, _, _ = _sail_round_island(0.2, "time", 0.2, **settings)
        assert arrived
        return sum(1 for a, b in itertools.pairwise(steered) if abs(wrap180(a - b)) > 45.0)

    assert big_turns(turn_hours=0.0) > 40
    assert big_turns() <= 15


def test_a_waypoint_behind_the_boat_does_not_shorten_the_look():
    # Steering east at a coast 10 km off with the waypoint 6 km to the west, as safe
    # mode's fallback route can after days of silence.
    east_shore = _Coast(lambda lat, lon: lon >= -4.86)
    w = LandWatch(_Steer(90.0), east_shore, mode="distance")
    _drift(w, 49.5, -5.0, cog=90.0, sog_ms=0.01, hours=0.3, wp=(49.5, -5.083))
    assert w.escapes == 1


def test_when_its_side_closes_it_changes_over_and_remembers():
    # Going round clockwise (south about) toward a waypoint due east, with all the
    # water from east round by south to west shut.
    south_shut = _Coast(lambda lat, lon: lat <= 49.48 or lon >= -4.9)
    w = LandWatch(_Steer(90.0), south_shut, mode="distance")
    w._round_side = 1.0
    cmd, _ = _drift(w, 49.5, -5.0, cog=0.0, sog_ms=0.0, hours=0.0, wp=(49.5, -4.0))
    assert wrap180(cmd.heading - 90.0) < 0.0 and w._round_side == -1.0


def test_it_leaves_a_tacticians_flag_alone():
    # The sailing tactician sets `tacking` itself; the check clears it only if the
    # check was what set it.
    class _Guidance:
        tacking = True

    inner = _Steer(90.0)
    inner.guidance = _Guidance()
    w = LandWatch(inner, _Coast(lambda lat, lon: False))
    _drift(w, 49.5, -5.0, cog=90.0, sog_ms=0.4, hours=1.0)
    assert inner.guidance.tacking is True


def test_a_track_at_land_is_read_as_a_set():
    # Bow east, track north at the coast: carried at it, and it turns away.
    w = LandWatch(_Steer(90.0), NORTH_SHORE, mode="distance")
    cmd, _ = _drift(w, 49.90, -5.0, cog=0.0, sog_ms=0.4, hours=1.0)
    assert [kind for _, kind, _ in w.history] == ["track"]
    assert abs(wrap180(cmd.heading - 0.0)) >= 120.0
