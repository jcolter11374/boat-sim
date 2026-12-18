"""Take the helm: the player's orders, as an autopilot the runner can use.

An order is a heading and a power level. The heading is one of:

* a compass number (degrees, through the water: a side current still pushes
  the boat off that line, the way it would a real boat);
* ``"finish"``: point straight at the finish circle, re-aimed every step;
* ``"route"``: follow the stored route with the normal waypoint follower,
  which also crabs into the current (see guidance.py).

On a sailboat with a polar (the 31 ft cruiser), "finish" and "route" tack and
gybe with the sailing tactician (sailing.py) when the mark is upwind or dead
downwind. A compass number is steered as given; if it points into the wind
the boat sails as close as it can on the nearer tack (the vessel's limit).

Power is a fraction of the motors' full drive power (0 to 1). On a keelboat
that is the engine's power.

Sailboats with a polar also take two optional orders (None = the boat decides):

* ``sails``: a sail plan, "full", "reef1", "reef2", "storm" (smallest sails)
  or "down" (bare poles). Left to itself the boat reefs to stay under its heel
  limit.
* ``engine``: True to motor at `power`, False to keep it off. Left to itself
  it motors only in a calm.

Safe mode is off by default, so the battery is the player's to manage. The
hardware still cuts out at empty (the vessel model turns the electronics off
and back on as the sun recharges it). With ``safe=True`` the STM32 rules from
safemode.py apply on top of the order: throttle back on low charge, stop and
recharge below 15%, and give a lone surviving thruster the whole drive power.

Owner: Sam.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from itertools import pairwise
from dataclasses import dataclass
from datetime import datetime

from boatsim.autonomy.guidance import WaypointAutopilot
from boatsim.autonomy.safemode import SafeModeAutopilot
from boatsim.autonomy.sailing import Tactician, open_water_km
from boatsim.geo import bearing_deg
from boatsim.types import Command, Mission, Sensors
from boatsim.vessel.keelboat import DOWN

HEADING_MODES = ("finish", "route")

# Going by the Azores (John, 24 Nov 2026: "Azores and a dock in Portugal"): a way
# to the finish that passes in sight of land. Two marks, sailed in order from the
# west, then the finish as ever (the finish rule is untouched):
#  - 38.30N 32.50W, in open water 120 km south of Flores, so the turn in towards
#    the islands is made well clear of Flores and Corvo;
#  - 38.10N 28.35W, about 30 km south of Pico's south shore, with the mountain
#    (2,351 m) 41 km to the north: outside base's 20 km land margin
#    (basestation/replan.py), so base will still route her to it. From there the
#    straight line to the finish comes within about 22 km of land (measured on the
#    land mask), just outside that margin.
# Hands on, the order hands her to the autopilot with these marks as its planned
# route (base re-plans round weather and land as ever); from base, they are the
# uplinked waypoints.
# The order is only taken west of AZORES_TAKEN_WEST_OF: from further east the
# straight line to the second mark can cross Faial or Pico.
AZORES_MARKS = ((38.30, -32.50), (38.10, -28.35))
AZORES_TAKEN_WEST_OF = -33.0


def azores_marks_ahead(lon: float) -> list[tuple[float, float]]:
    """The Azores marks still to be passed by a boat at this longitude (she has
    passed a mark once she is east of it), nearest first."""
    return [m for m in AZORES_MARKS if lon < m[1]]


# Going round the Azores (new-player playtest, 18 Dec 2026): the hazard model risks a boat
# being taken or snagged by fishing boats within 150 km of land (vessel/hazards.py
# capture_near_land_km), and a boat that has strayed south of the planned route is led
# through the islands by the straight line to her next mark. The box is the island group with
# that margin and a little more: measured on the land mask, its edges are 168 km or more from
# any land. (south, north, west, east) in degrees.
AZORES_CLEAR_BOX = (35.4, 41.3, -33.2, -23.1)


def _crosses_azores_box(a: tuple[float, float], b: tuple[float, float]) -> bool:
    """True if the straight line a to b (lat, lon; flat-map, good enough at this size) passes
    through the inside of the box. Touching an edge or a corner is not crossing."""
    s, n, w, e = AZORES_CLEAR_BOX
    eps = 1e-6
    t0, t1 = 0.0, 1.0
    dlat, dlon = b[0] - a[0], b[1] - a[1]
    for d, lo, hi, x in ((dlat, s + eps, n - eps, a[0]), (dlon, w + eps, e - eps, a[1])):
        if abs(d) < 1e-12:
            if not lo < x < hi:
                return False
            continue
        ta, tb = (lo - x) / d, (hi - x) / d
        t0, t1 = max(t0, min(ta, tb)), min(t1, max(ta, tb))
        if t0 >= t1:
            return False
    return True


def azores_clear_marks(
    lat: float, lon: float, finish: tuple[float, float]
) -> list[tuple[float, float]]:
    """Marks that take a boat at (lat, lon) to the finish round the Azores box instead of
    through it: the box's corners on the shorter side, north or south, that are still ahead
    of her. Empty when her straight line to the finish is already clear, or she is already
    inside the box (too late to go round)."""
    from boatsim.geo import distance_m

    s, n, w, e = AZORES_CLEAR_BOX
    here = (lat, lon)
    if (s < lat < n and w < lon < e) or not _crosses_azores_box(here, finish):
        return []
    best: list[tuple[float, float]] = []
    best_m = math.inf
    for side in (n, s):
        marks = [m for m in ((side, w), (side, e)) if lon < m[1]]
        while len(marks) > 1 and not _crosses_azores_box(here, marks[1]):
            marks = marks[1:]
        pts = [here, *marks, finish]
        if any(_crosses_azores_box(p, q) for p, q in pairwise(pts)):
            continue
        m = sum(distance_m(*p, *q) for p, q in pairwise(pts))
        if m < best_m:
            best, best_m = marks, m
    return best


def sail_orders_for(vessel) -> tuple[tuple[str, ...], bool]:
    """What a player may order on this boat: its own sail plans (from its polar,
    biggest first, plus "down" for bare poles) and whether it has an engine.
    A boat with no polar (the kayak, Rev B/C) has neither."""
    polar = getattr(vessel, "polar", None)
    if polar is None:
        return (), False
    return (*polar.plans, DOWN), float(getattr(vessel, "engine_kn", 0.0)) > 0.0


@dataclass
class OrderMission(Mission):
    """A route from base that also sets the motor power ("Real base station"
    mode). On the real boat this is the normal route uplink plus one byte of
    power; the boat follows the waypoints and runs the motors at `power`."""

    power: float = 0.0
    sails: str | None = None
    engine: bool | None = None


class HelmAutopilot:
    """Implements `Autopilot` from the player's current order."""

    def __init__(
        self,
        finish: tuple[float, float],
        thruster_count: int = 2,
        safe: bool = False,
        heading: float | str = "route",
        power: float = 0.0,
        tactician: Tactician | None = None,
        sails: str | None = None,
        engine: bool | None = None,
        sail_plans: Sequence[str] = (),
        has_engine: bool = False,
    ):
        """sail_plans and has_engine: what this boat can be ordered to do
        (sail_orders_for(vessel)); the defaults, none and no, suit a boat
        without sails."""
        self.finish = finish
        self.sail_plans = tuple(sail_plans)
        self.has_engine = has_engine
        self.safe = safe
        self.tactician = tactician
        self.guidance = WaypointAutopilot()
        self._rules = SafeModeAutopilot(
            cruise_fraction=1.0, guidance=self.guidance, thruster_count=thruster_count
        )
        self.heading: float | str = "route"
        self.power = 0.0
        self.sails: str | None = None
        self.engine: bool | None = None
        self.set_order(heading, power, sails, engine)
        self.last: Command | None = None
        self._mission_seen: Mission | None = None

    def set_order(
        self,
        heading: float | str,
        power: float,
        sails: str | None = None,
        engine: bool | None = None,
    ) -> None:
        if sails is not None and sails not in self.sail_plans:
            if not self.sail_plans:
                raise ValueError("this boat has no sails to order")
            raise ValueError(f"sails must be one of {self.sail_plans} (or None: the boat decides)")
        if engine is not None:
            if not isinstance(engine, bool):
                raise ValueError("engine must be True, False or None (the boat decides)")
            if not self.has_engine:
                raise ValueError("this boat has no engine to order")
        if isinstance(heading, str):
            if heading not in HEADING_MODES:
                raise ValueError(f"heading must be degrees or one of {HEADING_MODES}")
        else:
            heading = float(heading) % 360.0
        if not 0.0 <= power <= 1.0:
            raise ValueError("power is a fraction of full drive power, 0 to 1")
        self.heading, self.power = heading, float(power)
        self.sails, self.engine = sails, engine

    def on_message_received(self, t: datetime) -> None:
        self._rules.on_message_received(t)

    def update(self, sensors: Sensors, mission: Mission, t: datetime) -> Command:
        if mission is not self._mission_seen:
            # An order delivered by satellite: follow its route at its power.
            self._mission_seen = mission
            if isinstance(mission, OrderMission):
                self.set_order("route", mission.power, mission.sails, mission.engine)
        # Keep the waypoint follower's crab estimate current even when it isn't
        # steering, so switching to "route" mid-voyage starts from a good guess.
        self.guidance.hold_crab = self.last is not None and self.last.thrust_fraction <= 0.0
        follow = self.guidance.update(sensors, mission, t)
        if self.heading == "route":
            heading = follow.heading
            wp = mission.waypoints[mission.active_index]
            mark = (wp.lat, wp.lon)
        elif self.heading == "finish":
            heading = bearing_deg(sensors.lat, sensors.lon, *self.finish)
            mark = self.finish

        else:
            heading, mark = self.heading, None
        tacking = False
        if (
            self.tactician is not None
            and mark is not None
            and sensors.gps_ok
            and sensors.wind_from_deg is not None
            and sensors.wind_speed_ms is not None
        ):
            to_mark = bearing_deg(sensors.lat, sensors.lon, *mark)
            lat, lon = sensors.lat, sensors.lon
            heading = self.tactician.heading(
                to_mark,
                heading,
                sensors.wind_from_deg,
                sensors.wind_speed_ms,
                sensors.heading,
                t,
                open_water=lambda h: open_water_km(lat, lon, h),
            )
            tacking = self.tactician.mode != "reach" or self.tactician.escaping
        self.guidance.tacking = tacking
        frac = self.power
        if self.safe:
            frac = min(
                1.0,
                frac
                * self._rules.throttle_scale(sensors.soc)
                * self._rules.thruster_scale(sensors),
            )
        self.last = Command(
            heading=heading, thrust_fraction=frac, sail_plan=self.sails, engine=self.engine
        )
        return self.last
