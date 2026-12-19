"""Does a sprint over the last stretch pay, and what does it cost?

For each launch day: sail our kayak on the autopilot (as the ghost does) with breakdowns off until
she is within KM of the finish, then (a) ask the game's own forecast look (Game.outlook) what more
power would do, and (b) really sail each power level to the end in the true weather.

  PYTHONPATH=src python3 scripts/qa/sprint_for_the_line.py [KM] [day ...]

Notes: docs/qa/sprint-for-the-line-2026-12.md
"""

import sys
import time

from boatsim.sandbox import run as R
from boatsim.sandbox.helm import Game

BUNDLE = "sea3d/public/sandbox/forcing_2020_parts.json"
LEVELS = [0.5, 0.8, 1.0]


def to_within(env, day, km, breakdowns=False):
    g = Game(env, day=day, breakdowns=breakdowns)
    while not g.status()["over"] and g.status()["boat"]["km_to_finish"] > km:
        g.run(hours=6)
    return g


def main():
    km = float(sys.argv[1]) if len(sys.argv) > 1 else 300.0
    days = sys.argv[2:] or [
        "2020-04-23",
        "2020-04-15",
        "2020-05-01",
        "2020-05-15",
        "2020-06-01",
        "2020-06-15",
    ]
    env = R.open_bundle(BUNDLE)
    for day in days:
        t0 = time.time()
        g = to_within(env, day, km)
        st = g.status()
        if st["over"]:
            print(f"{day}: over before the last {km:.0f} km ({st['boat']['outcome']})")
            continue
        code = g.save()
        print(
            f"\n{day}: day {st['day']:.1f}, {st['boat']['km_to_finish']:.0f} km to go, battery {st['boat']['soc']:.0%} ({time.time() - t0:.0f} s to get here)"
        )
        look = g.outlook([{"heading": "auto"}] + [{"heading": "route", "power": p} for p in LEVELS])
        for o in look["orders"]:
            print(
                f"  forecast {o['heading']!s:>5} {o.get('power') or 0:4.0%}: {o['hours']:5.1f} h, {o['km']:6.0f} km, low battery {o['soc_min']:.0%}, {o['outcome']}"
            )
        for p in [None, *LEVELS]:
            s = Game.load(env, code)
            if p is not None:
                s.order("route", p)
            d0 = s.status()["day"]
            low = 1.0
            while not s.status()["over"] and s.status()["day"] - d0 < 12:
                s.run(hours=1)
                low = min(low, s.status()["boat"]["soc"])
            e = s.status()
            print(
                f"  truth    {'auto' if p is None else f'{p:.0%}':>5}: {(e['day'] - d0) * 24:6.1f} h to {e['boat']['outcome']}, low battery {low:.0%}"
            )


if __name__ == "__main__":
    main()
