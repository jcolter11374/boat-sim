"""While she is snagged (drag times four), what is more or less motor power worth?

Sails our kayak on the autopilot, breakdowns off, to day 20, then snags her by hand (the simulator's own
"entangled" flag) for a set number of days and tries three answers: stay on the autopilot, 50% power
while snagged, 10% power while snagged. After the snag every boat is back on the autopilot for 4 days.

  PYTHONPATH=src python3 scripts/qa/snag_choices.py [day ...]

Notes: docs/qa/something-caught-on-her-2026-12.md
"""

import sys

from boatsim.sandbox import run as R
from boatsim.sandbox.helm import Game

BUNDLE = "sea3d/public/sandbox/forcing_2020_parts.json"
AFTER_DAYS = 4


def sail(g, days):
    low = g.status()["boat"]["soc"]
    for _ in range(round(days * 24 / 3)):
        g.run(hours=3, breakdown=False, ghost_passes=False, silence=False, land_within_km=None)
        low = min(low, g.status()["boat"]["soc"])
    return low


def main():
    days = sys.argv[1:] or ["2020-04-23", "2020-05-15", "2020-06-15"]
    env = R.open_bundle(BUNDLE)
    for day in days:
        g = Game(env, day=day, breakdowns=False)
        sail(g, 20)
        code = g.save()
        st = g.status()
        print(
            f"\n{day}: day 20, {st['boat']['km_to_finish']:.0f} km to go, battery {st['boat']['soc']:.0%}"
        )
        for length in (1, 2, 5):
            row = []
            for name, power in (("autopilot", None), ("50%", 0.5), ("10%", 0.1)):
                s = Game.load(env, code)
                km0 = s.status()["boat"]["km_to_finish"]
                s.mine.state.damage["entangled"] = True
                if power is not None:
                    s.order("route", power)
                low = sail(s, length)
                s.mine.state.damage["entangled"] = False
                if power is not None:
                    s.order("auto", 0.25)
                low = min(low, sail(s, AFTER_DAYS))
                e = s.status()["boat"]
                row.append(
                    f"{name}: {km0 - e['km_to_finish']:4.0f} km, low {low:.0%}, ends {e['soc']:.0%}"
                )
            print(f"  snagged {length} d (+{AFTER_DAYS} d after): " + " | ".join(row))
        s = Game.load(env, code)
        km0 = s.status()["boat"]["km_to_finish"]
        sail(s, 5 + AFTER_DAYS)
        print(f"  never snagged, 9 d: {km0 - s.status()['boat']['km_to_finish']:.0f} km")


if __name__ == "__main__":
    main()
