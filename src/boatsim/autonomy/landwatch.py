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
* **How far.** `lookahead_km` on both lines, like the Randolph team's "fine
  and track" check: that is all `mode="distance"` does. `mode="time"` adds a
  longer look, in hours: along the course the boat has made good over the last
  `net_hours` (one whole tide, so the flood and the ebb cancel and what is left
  is where the wind and the steady current are taking it), as far as it will
  travel in `horizon_h` hours at that speed, at most `max_reach_km` (it waits
  until it has that many hours of fixes: part of a tide looks like a set). The
  question is "how many hours until I hit that?", not "how many km away is
  it?": a slow boat in a gale needs the answer in hours. (The first version
  took the long look along the last two hours' track, so every turn of the
  tide toward the coast set it off.)
* **Never past the waypoint.** The boat will not hold the wanted heading for
  longer than it takes to reach the active waypoint, so that line is looked
  along only as far as the waypoint, if it leads that way (within
  `on_purpose_deg` of the waypoint's bearing). A track is cut short the same way when it
  leads to the waypoint (passes within `waypoint_radius_km` of it) and the
  boat is steering along it; a track that is the set's doing is looked along
  in full, because a set does not stop at a waypoint. Without this a hold
  point 12 km off a headland set the check off on every approach (the first
  version, December 2026: 8 turn-aways a voyage on such a plan). This takes it
  that the boat stops at its last waypoint. In the study it does: the voyage
  ends inside 5 km of the hold. A boat left to hold station there for days
  would want the check to keep looking past it.
* **What it does.** It depends on which line met land.
  - *The wanted heading does* (the boat is being steered at land): go round.
    While it is going round, its own track (one within `own_deg` of where its
    bow has pointed) counts as steering too: a track lags a turn by an hour
    or two, and is no set.
    Of the headings that are clear for `escape_clear_km` and that the boat can
    sail (not within `no_go_deg` of the wind, when it has a wind vane), take
    the one nearest the bearing of the waypoint.
  - *Only a track does* (the boat is pointed at clear water but is being
    carried at land by wind or tide): steer across the set. It finds which way
    the track would have to swing the least to clear the land (the open side)
    and steers `cross_deg` from the track to that side: mostly across the
    drift, a little against it. A slow boat cannot stop a fast drift, but its
    own speed across the drift is what moves the place it ends up along the
    coast, and with luck past the end of it.
  Going round and crossing a set each keep the side they picked until the helm
  is handed back, unless that side closes. A heading it has picked is kept
  while it still serves (within `keep_deg` of the one it would pick now). The
  two rules can want opposite headings, so after its first big turn there are
  at least `turn_hours` before the next while the present heading is clear. That limits the
  swinging back and forth where both rules apply in turn; it does not rule it
  out. It hands the helm back when every line is clear and `hold_hours` have
  passed. While it has the helm it tells the waypoint follower not to learn a
  crab angle from the course made good. If the GPS fails during an escape it
  keeps the heading it has until a fix returns, however long that is.

The first version (PR #675) steered "for the clearest water, then straight
away from the nearest land" and held it six hours. In the Cornwall study that
did not cut groundings and on a plan with a hold close to land it cost a
fifth of the arrivals: straight away from the land is often straight upwind
(the slowest way a boat can go) or away from the waypoint altogether, and
several boats were sent north into the Bristol Channel
(docs/qa/randolph-cornwall-2026-12.md). This version is the fix; its measured
effect is in docs/qa/landwatch-escape-2026-12.md.

It never asks for more than a heading, so it works for any boat. Make a new one
for each voyage: it has no reset. All numbers are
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
        net_hours: float = 12.4,  # one tide: flood and ebb cancel over it
        escape_clear_km: float = 30.0,
        hold_hours: float = 2.0,  # GUESS: was 6 in the first version
        waypoint_radius_km: float = 5.0,  # the autopilot's acceptance radius
        no_go_deg: float = 50.0,  # GUESS: closest the boat sails to the wind
        cross_deg: float = 120.0,  # GUESS: angle from the track when set toward land
        keep_deg: float = 45.0,  # GUESS: keep the picked heading within this of the new pick
        side_bias_deg: float = 30.0,  # GUESS: how much more swing the waypoint's side may need
        on_purpose_deg: float = 60.0,  # the autopilot's largest crab angle
        own_deg: float = 45.0,  # GUESS: a track this near the bow's heading is the boat's own
        freeze_crab: bool = True,
        turn_hours: float = 2.0,  # GUESS: least time between two big turns in an escape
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
        self.net_hours = max(net_hours, fix_hours)
        self.escape_clear_km = escape_clear_km
        self.hold_hours = hold_hours
        self.waypoint_radius_km = waypoint_radius_km
        self.no_go_deg = no_go_deg
        self.cross_deg = cross_deg
        self.keep_deg = keep_deg
        self.side_bias_deg = side_bias_deg
        self.on_purpose_deg = on_purpose_deg
        self.own_deg = own_deg
        self.freeze_crab = freeze_crab
        self.turn_hours = turn_hours
        self._fixes: deque[tuple[datetime, float, float, float]] = deque()  # t, lat, lon, bow
        self.escaping_until: datetime | None = None
        self.escape_heading: float | None = None
        # The side picked for this escape (+1 clockwise, -1), until the helm goes back.
        self._round_side: float | None = None
        self._cross_side: float | None = None
        self._turned_at: datetime | None = None  # its last big turn in this escape
        self._froze = False  # it set the waypoint follower's `tacking` flag
        self.escapes = 0  # times it took the helm (for the study's report)
        # Each time it took the helm: (when, "heading" or "track", heading steered).
        self.history: list[tuple[datetime, str, float]] = []

    def __getattr__(self, name):  # on_message_received, guidance and the rest: inner's
        if name == "inner" or name.startswith("__"):  # copying and pickling look these up
            raise AttributeError(name)
        return getattr(self.inner, name)

    # --- what the boat knows -------------------------------------------------

    def _made_good(self, s: Sensors, hours: float, least_h: float = 0.5):
        """(course deg, speed m/s) made good over the last `hours` of fixes, or None
        if the fixes span under `least_h` hours (half an hour says little)."""
        t0, la0, lo0, _ = next(f for f in self._fixes if (s.t - f[0]) <= timedelta(hours=hours))
        dt = (s.t - t0).total_seconds()
        if dt < least_h * 3600.0:
            return None
        d = distance_m(la0, lo0, s.lat, s.lon)
        if d < 50.0:
            return None
        return bearing_deg(la0, lo0, s.lat, s.lon), d / dt

    def _carried(self, s: Sensors, cog: float, hours: float) -> bool:
        """Is a track along `cog` the set's doing? Yes if it lies more than
        `own_deg` from where the bow has pointed, on average, over the same
        `hours`. Otherwise the boat has sailed that way itself (a track lags a
        turn by an hour or two, so right after one it still points the old way)."""
        if self.own_deg <= 0.0:
            return True
        east = north = 0.0
        for t, _, _, bow in self._fixes:
            if (s.t - t) <= timedelta(hours=hours):
                e, n = heading_to_vector(bow, 1.0)
                east, north = east + e, north + n
        if math.hypot(east, north) < 1e-9:
            return True
        steered = math.degrees(math.atan2(east, north)) % 360.0
        return abs(wrap180(cog - steered)) > self.own_deg

    def _track(self, s: Sensors):
        """The boat's own GPS fixes turned into two tracks, each (course over the
        ground deg, speed m/s) or None: the last `fix_hours` (where it is going
        right now) and the last `net_hours` (where it is going once the tide's
        back and forth has cancelled)."""
        if not s.gps_ok:
            return None, None
        self._fixes.append((s.t, s.lat, s.lon, s.heading))
        while (s.t - self._fixes[0][0]) > timedelta(hours=self.net_hours):
            self._fixes.popleft()
        # Part of a tide looks like a steady set, so the net track waits for all of it.
        whole = self.net_hours - 0.5
        return self._made_good(s, self.fix_hours), self._made_good(s, self.net_hours, whole)

    def _cut_at_waypoint(self, s: Sensors, line: float, reach_km: float, wp, wanted: float):
        """`reach_km`, or the distance to the waypoint if the track `line` leads there
        (passes within `waypoint_radius_km` of it) and the boat is steering that way
        (the wanted heading is within `on_purpose_deg` of the track). A set that
        happens to carry the boat over the waypoint does not stop there, so that
        track is looked along in full."""
        if wp is None or abs(wrap180(wanted - line)) > self.on_purpose_deg:
            return reach_km
        to_wp = distance_m(s.lat, s.lon, wp.lat, wp.lon) / 1000.0
        off = math.radians(wrap180(bearing_deg(s.lat, s.lon, wp.lat, wp.lon) - line))
        along, across = to_wp * math.cos(off), abs(to_wp * math.sin(off))
        if along > 0.0 and across <= self.waypoint_radius_km:
            return min(reach_km, along)
        return reach_km

    def _lines(self, s: Sensors, wanted: float, tracks, wp) -> list[tuple[str, float, float]]:
        """The lines to look along, each (kind, bearing, how far in km)."""
        now, net = tracks
        reach = self.lookahead_km
        if wp is not None:
            # The wanted heading is not held past the waypoint, if that is where it
            # leads. (Safe mode's fallback route can head right away from it.)
            off = wrap180(bearing_deg(s.lat, s.lon, wp.lat, wp.lon) - wanted)
            if abs(off) <= self.on_purpose_deg:
                reach = min(reach, distance_m(s.lat, s.lon, wp.lat, wp.lon) / 1000.0)
        lines = [("heading", wanted, reach)]

        def kind(cog: float, hours: float) -> str:
            # Only while it is already going round land: then its own track, still
            # pointing at that land, is no set. At any other time a track that
            # meets land is treated as a set (the safer reading: it turns away).
            rounding = self._round_side is not None
            return "heading" if rounding and not self._carried(s, cog, hours) else "track"

        if now is not None:
            near = self._cut_at_waypoint(s, now[0], self.lookahead_km, wp, wanted)
            lines.append((kind(now[0], self.fix_hours), now[0], near))
        if self.mode == "time" and net is not None:
            cog, sog = net
            far = min(max(self.lookahead_km, sog * self.horizon_h * 3.6), self.max_reach_km)
            far = self._cut_at_waypoint(s, cog, far, wp, wanted)
            lines.append((kind(cog, self.net_hours), cog, far))
        return lines

    def _threat(self, s: Sensors, wanted: float, tracks, wp=None):
        """(kind, bearing, reach km) of the line that meets land soonest ("heading":
        the boat is steered at it; "track": it is being carried at it), or None if
        every line is clear as far as this mode looks."""
        hits = []
        for i, (kind, line, reach) in enumerate(self._lines(s, wanted, tracks, wp)):
            d = open_km(s.lat, s.lon, line, self.land.on_land, reach, self.step_km, self.lane_km)
            if math.isfinite(d):
                # Land at the same distance on two lines: the heading's counts.
                hits.append((d, i, kind, line, reach))
        if not hits:
            return None
        return min(hits)[2:]

    def _open_side(self, s: Sensors, cog: float, reach_km: float, wanted: float) -> float:
        """+1 (to starboard, clockwise) or -1: the way the track has to swing to
        clear the land. The side the wanted heading is on, unless the other side
        clears with `side_bias_deg` less swing."""
        on_land = self.land.on_land

        def swing(side: float) -> float:
            for k in range(1, 12):
                b = (cog + side * 15.0 * k) % 360.0
                if math.isinf(open_km(s.lat, s.lon, b, on_land, reach_km, 1.0, self.lane_km)):
                    return 15.0 * k
            return 180.0

        prefer = 1.0 if wrap180(wanted - cog) >= 0.0 else -1.0
        return prefer if swing(prefer) <= swing(-prefer) + self.side_bias_deg else -prefer

    def _escape(
        self, s: Sensors, kind: str, line: float, wanted: float, reach_km: float, wp=None
    ) -> float:
        """The heading to steer while land threatens on `line` (see the module
        docstring): round it if the boat is steered at it, across the set if it
        is being carried at it. Each keeps the side it picked until the helm is
        handed back, unless that side closes and the other is open."""
        on_land = self.land.on_land
        if kind == "track":
            if self._cross_side is None:
                # Which side is open is judged over the longest look, whatever found
                # the land: 15 km of clear water alongside a coast is not a way out.
                reach = max(reach_km, self.max_reach_km)
                self._cross_side = self._open_side(s, line, reach, wanted)
            side, ref = self._cross_side, line
        else:
            # Round the land toward the waypoint. The wanted heading itself swings
            # as the waypoint follower tries to get back on its line, so it is no
            # steady mark to go round by.
            ref = wanted if wp is None else bearing_deg(s.lat, s.lon, wp.lat, wp.lon)
            side = self._round_side
        wind = s.wind_from_deg

        def sailable(h: float) -> bool:
            return wind is None or abs(wrap180(h - wind)) >= self.no_go_deg

        clear = {
            15.0 * k: open_km(
                s.lat, s.lon, 15.0 * k, on_land, self.escape_clear_km, 1.0, self.lane_km
            )
            for k in range(24)
        }
        # Clear and sailable; and never with the set, which only gets there sooner.
        either = [
            h
            for h, d in clear.items()
            if math.isinf(d)
            and sailable(h)
            and not (kind == "track" and abs(wrap180(h - ref)) < 45.0)
        ]
        good = [h for h in either if side is None or wrap180(h - ref) * side >= 0.0]
        if either and not good:  # the side it picked has closed: change over
            side, good = -side, either
            if kind == "track":
                self._cross_side = side
            else:
                self._round_side = side
        if good:
            target = (ref + side * self.cross_deg) % 360.0 if kind == "track" else ref
            best = min(good, key=lambda h: (abs(wrap180(h - target)), h))
            if kind == "heading" and self._round_side is None:
                self._round_side = 1.0 if wrap180(best - ref) >= 0.0 else -1.0
            now = self.escape_heading
            if now in good and abs(wrap180(now - best)) <= self.keep_deg:
                return now
            # Going round and crossing a set can want opposite headings, and which of
            # the two applies can change from one step to the next. So no second big
            # turn within `turn_hours` of the last, while the heading it is on is clear.
            if now is not None and abs(wrap180(now - best)) > self.keep_deg:
                recent = self._turned_at is not None and (
                    s.t - self._turned_at < timedelta(hours=self.turn_hours)
                )
                if recent and math.isinf(clear.get(now, 0.0)) and sailable(now):
                    return now
                self._turned_at = s.t
            return best
        # Hemmed in (no heading is both clear and sailable): the most water ahead
        # on a heading it can sail, then most directly away from the land.
        away = (line + 180.0) % 360.0

        def water(h: float):
            return (
                min(clear[h], self.escape_clear_km) if sailable(h) else -1.0,
                -abs(wrap180(h - away)),
            )

        return max(clear, key=water)

    def _hand_back(self) -> None:
        self.escaping_until = self.escape_heading = None
        self._round_side = self._cross_side = None
        self._turned_at = None

    # --- the autopilot interface ----------------------------------------------

    def _freeze_crab(self, on: bool) -> None:
        """While the check has the helm the boat is off its course on purpose, so
        the course it makes good says nothing about the current: tell the waypoint
        follower not to learn a crab angle from it (the flag the sailing tactician
        uses while it tacks, so it is cleared only if this check set it). A boat
        whose motor is off, like the Randolph boats, never learns one anyway."""
        guidance = getattr(self.inner, "guidance", None) if self.freeze_crab else None
        if guidance is not None and hasattr(guidance, "tacking") and (on or self._froze):
            guidance.tacking = self._froze = on

    def update(self, sensors: Sensors, mission: Mission, t: datetime) -> Command:
        from dataclasses import replace

        self._freeze_crab(self.escape_heading is not None)
        cmd = self.inner.update(sensors, mission, t)
        tracks = self._track(sensors)
        if self.land is None:
            return cmd
        if not sensors.gps_ok:
            # No fix: nothing new is known, so an escape under way carries on.
            if self.escape_heading is not None:
                return replace(cmd, heading=self.escape_heading)
            return cmd
        reach_m = (max(self.max_reach_km, self.escape_clear_km) + 2 * self.lane_km + 1.0) * 1100.0
        clear_of = getattr(self.land, "clear_of", None)
        if clear_of is not None and clear_of(sensors.lat, sensors.lon, reach_m):
            self._hand_back()
            return cmd
        wps = mission.waypoints
        wp = wps[min(mission.active_index, len(wps) - 1)] if wps else None
        threat = self._threat(sensors, cmd.heading, tracks, wp)
        if threat is not None:
            kind, line, track_reach = threat
            new = self.escaping_until is None
            self.escape_heading = self._escape(sensors, kind, line, cmd.heading, track_reach, wp)
            self.escaping_until = t + timedelta(hours=self.hold_hours)
            if new:
                self.escapes += 1
                self.history.append((t, kind, self.escape_heading))
        elif self.escaping_until is not None and t >= self.escaping_until:
            self._hand_back()
        if self.escape_heading is None:
            return cmd
        return replace(cmd, heading=self.escape_heading)
