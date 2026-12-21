"""Sail the onboard land check past random made-up coasts, with and without its least
time between big turns, and count endings and big swings (over 60 degrees between two
steps). A point-mass boat making 0.4 m/s, not the simulator's boat: it shows steering
faults, not odds. Used in docs/qa/landwatch-escape-2026-12.md.

    python tools/landwatch_random_coasts.py 4 11        # seeds; about 1 min a run a seed
"""

import itertools
import math
import random
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from datetime import UTC, datetime, timedelta

from boatsim.autonomy.guidance import WaypointAutopilot
from boatsim.autonomy.landwatch import LandWatch
from boatsim.autonomy.sphere import wrap180
from boatsim.geo import distance_m, heading_to_vector, move
from boatsim.types import Mission, Sensors, Waypoint

START = (49.5, -5.4)


class Coast:
    def __init__(self, boxes):
        self.boxes = boxes

    def on_land(self, lat, lon):
        return any(a <= lat <= b and c <= lon <= d for a, b, c, d in self.boxes)


class Follower:
    def __init__(self):
        self.guidance = WaypointAutopilot(steer="track")

    def update(self, sensors, mission, t):
        return self.guidance.update(sensors, mission, t)


def coasts(seed, n=250):
    rng = random.Random(seed)
    for _ in range(n):
        boxes = []
        for _ in range(rng.choice((1, 2, 3))):
            a, c = 49.2 + rng.random() * 0.6, -5.0 + rng.random() * 0.6
            boxes.append((a, a + 0.04 + rng.random() * 0.2, c, c + 0.04 + rng.random() * 0.35))
        wps = [(49.5 + rng.uniform(-0.1, 0.1), -4.6), (49.5 + rng.uniform(-0.3, 0.3), -3.9)]
        if any(Coast(boxes).on_land(*w) for w in wps):
            continue
        th, sp = rng.random() * 6.28, rng.choice((0, 0.1, 0.2, 0.3))
        yield boxes, wps, (sp * math.sin(th), sp * math.cos(th)), rng.choice((0, 0.5))


def sail(boxes, wps, drift, tide, settings, days=6):
    """(ending, big swings while the check had the helm)"""
    land = Coast(boxes)
    watch = LandWatch(Follower(), land, **settings)
    mission = Mission(waypoints=[Waypoint(*w) for w in wps])
    (lat, lon), t, bow = START, datetime(2025, 8, 17, tzinfo=UTC), 90.0
    helm, pick = [], watch._escape

    def picked(*a, **k):
        helm.append(pick(*a, **k))
        return helm[-1]

    watch._escape = picked
    end = "still at sea"
    for i in range(days * 144):
        bow = watch.update(Sensors(t=t, lat=lat, lon=lon, heading=bow, soc=1.0), mission, t).heading
        e, n = heading_to_vector(bow, 240.0)
        north = drift[1] + tide * math.sin(2 * math.pi * i / 74.4)
        lat, lon = move(lat, lon, e + drift[0] * 600, n + north * 600)
        t += timedelta(minutes=10)
        if land.on_land(lat, lon):
            end = "aground"
            break
        if distance_m(lat, lon, *wps[-1]) < 5000:
            end = "arrived"
            break
    return end, sum(abs(wrap180(a - b)) > 60 for a, b in itertools.pairwise(helm))


def run(job):
    seed, mode, hours = job
    out = [sail(*c, {"mode": mode, "turn_hours": hours}) for c in coasts(seed)]
    swings = [s for _, s in out]
    return (
        f"seed {seed}, {mode}, {hours:.0f} h between big turns: {dict(Counter(e for e, _ in out))}, "
        f"{sum(s > 20 for s in swings)} runs over 20 big swings, most {max(swings)}"
    )


if __name__ == "__main__":
    seeds = [int(x) for x in sys.argv[1:]] or [4]
    jobs = [(s, "time", h) for s in seeds for h in (0.0, 2.0)]
    with ProcessPoolExecutor() as pool:
        for line in pool.map(run, jobs):
            print(line, flush=True)
