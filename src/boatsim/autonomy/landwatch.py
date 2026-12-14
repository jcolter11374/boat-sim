"""An onboard land check for boats that sail without the tactician.

Our tactician (sailing.py) looks for land ahead before it holds a tack. The
Randolph team's boats are modelled with it switched off (`tactician: false`, to
steer as their own autopilot does), so in our model they had NO onboard land
check: only base's route check ashore, once a report. Their own autopilot has
one, and their runs 044 to 045b (issue #50, Dec 2026) found its gap: it looked
15 km along the heading at 4 points, the boat was set sideways by the tide onto
the Isles of Scilly, and with a finer check it still turned too late, because a
boat that beats at 0.3 to 0.45 m/s can't claw off against 0.5 m/s of tide.

`LandWatch` wraps any autopilot and takes the helm only when land threatens:

* **Where it looks.** Along the heading the autopilot asks for, and along the
  TRACK the boat has actually made good over the last `fix_hours` (from its own
  GPS fixes), each as a lane `lane_km` wide either side, tested every
  `step_km`.
* **How far.** `mode="distance"`: `lookahead_km` on both lines, like the
  Randolph team's "fine and track" check. `mode="time"`: on the track it looks
  as far as the boat will travel in `horizon_h` hours at the speed it is
  making over the ground (never less than `lookahead_km`). The question is
  "how many hours until I hit that?", not "how many km away is it?": a slow
  boat in a fast tide needs the answer in hours.
* **What it does.** It steers for open water: of the headings round the
  compass that are clear for `escape_clear_km`, the one that opens the distance
  from the land fastest (nearest to straight away from it). The boat's own sail
  logic then picks the closest heading it can sail. It holds that until the
  wanted course and the track are both clear again, and for at least
  `hold_hours`, so it doesn't flick between escaping and closing.

It never asks for more than a heading, so it works for any boat. All numbers are
GUESSES until tested (mc/approach.py is the test). Owner: the #50 thread.
"""

from __future__ import annotations

import math
from collections import deque
from collections.abc import Callable
from datetime import datetime, timedelta

from boatsim.autonomy.sphere import wrap180
from boatsim.geo import bearing_deg, distance_m, heading_to_vector, move
from boatsim.types import Command, Mission, Sensors


def open_km(
    lat: float,
    lon: float,
    heading: float,
    on_land: Callable[[float, float], bool],
    reach_km: float,
    step_km: float = 0.5,
    lane_km: float = 1.5,
) -> float:
    """Distance along `heading` before a lane `lane_km` wide either side meets land,
    in km; math.inf if it is clear for `reach_km`."""
    side = (heading + 90.0) % 360.0
    offsets = [
        heading_to_vector(side, k * lane_km * 1000.0) for k in ((0, -1, 1) if lane_km else (0,))
    ]
    d = 0.0
    while d <= reach_km + 1e-9:
        east, north = heading_to_vector(heading, d * 1000.0)
        for oe, on in offsets:
            if on_land(*move(lat, lon, east + oe, north + on)):
                return d
        d += step_km
    return math.inf


class LandWatch:
    """`inner` autopilot with an onboard land check (see the module docstring)."""

    def __init__(
        self,
        inner,
        land,
        mode: str = "time",
        lookahead_km: float = 15.0,
        step_km: float = 0.5,
        lane_km: float = 1.5,
        horizon_h: float = 24.0,
        max_reach_km: float = 60.0,
        fix_hours: float = 2.0,
        escape_clear_km: float = 30.0,
        hold_hours: float = 6.0,
    ):
        if mode not in ("distance", "time"):
            raise ValueError(f"mode must be 'distance' or 'time', not {mode!r}")
        self.inner = inner
        self.land = land
        self.mode = mode
        self.lookahead_km = lookahead_km
        self.step_km = step_km
        self.lane_km = lane_km
        self.horizon_h = horizon_h
        self.max_reach_km = max_reach_km
        self.fix_hours = fix_hours
        self.escape_clear_km = escape_clear_km
        self.hold_hours = hold_hours
        self._fixes: deque[tuple[datetime, float, float]] = deque()
        self.escaping_until: datetime | None = None
        self.escape_heading: float | None = None
        self.escapes = 0  # times it took the helm (for the study's report)

    def __getattr__(self, name):  # on_message_received, guidance and the rest: inner's
        return getattr(self.inner, name)

    # --- what the boat knows -------------------------------------------------

    def _track(self, s: Sensors) -> tuple[float, float] | None:
        """(course over ground deg, speed over ground m/s) from GPS fixes, or None."""
        if not s.gps_ok:
            return None
        self._fixes.append((s.t, s.lat, s.lon))
        while (s.t - self._fixes[0][0]) > timedelta(hours=self.fix_hours):
            self._fixes.popleft()
        t0, la0, lo0 = self._fixes[0]
        dt = (s.t - t0).total_seconds()
        if dt < 1800.0:  # under half an hour of fixes says little
            return None
        d = distance_m(la0, lo0, s.lat, s.lon)
        if d < 50.0:
            return None
        return bearing_deg(la0, lo0, s.lat, s.lon), d / dt

    def _threat(self, s: Sensors, wanted: float, track) -> float | None:
        """Bearing of the nearest land found on the wanted heading or the track,
        or None if both lines are clear as far as this mode looks."""
        on_land = self.land.on_land
        hits = []
        d = open_km(s.lat, s.lon, wanted, on_land, self.lookahead_km, self.step_km, self.lane_km)
        if math.isfinite(d):
            hits.append((d, wanted))
        if track is not None:
            cog, sog = track
            reach = self.lookahead_km
            if self.mode == "time":
                reach = min(max(reach, sog * self.horizon_h * 3.6), self.max_reach_km)
            d = open_km(s.lat, s.lon, cog, on_land, reach, self.step_km, self.lane_km)
            if math.isfinite(d):
                hits.append((d, cog))
        return min(hits)[1] if hits else None

    def _escape(self, s: Sensors, toward_land: float) -> float:
        """The clear heading that opens the distance from the land fastest."""
        away = (toward_land + 180.0) % 360.0
        best, best_key = away, None
        for k in range(12):
            h = (away + 30.0 * k) % 360.0
            off = abs(wrap180(h - away))
            if off > 120.0:
                continue  # never back toward the land
            clear = open_km(
                s.lat, s.lon, h, self.land.on_land, self.escape_clear_km, 1.0, self.lane_km
            )
            key = (
                min(clear, self.escape_clear_km),
                -off,
            )  # clearest first, then most directly away
            if best_key is None or key > best_key:
                best, best_key = h, key
        return best

    # --- the autopilot interface ----------------------------------------------

    def update(self, sensors: Sensors, mission: Mission, t: datetime) -> Command:
        from dataclasses import replace

        cmd = self.inner.update(sensors, mission, t)
        track = self._track(sensors)
        if self.land is None or not sensors.gps_ok:
            return cmd
        reach_m = (max(self.max_reach_km, self.escape_clear_km) + 2 * self.lane_km + 1.0) * 1100.0
        clear_of = getattr(self.land, "clear_of", None)
        if clear_of is not None and clear_of(sensors.lat, sensors.lon, reach_m):
            self.escaping_until = self.escape_heading = None
            return cmd
        threat = self._threat(sensors, cmd.heading, track)
        if threat is not None:
            if self.escaping_until is None:
                self.escapes += 1
            self.escape_heading = self._escape(sensors, threat)
            self.escaping_until = t + timedelta(hours=self.hold_hours)
        elif self.escaping_until is not None and t >= self.escaping_until:
            self.escaping_until = self.escape_heading = None
        if self.escape_heading is None:
            return cmd
        return replace(cmd, heading=self.escape_heading)
