"""How often is our kayak snagged (fishing line or weed) in a crossing, for how long, and for how long?

Sails the game's own boat on the autopilot, breakdowns on, from every launch day the game offers, and
reads the simulator's own "entangled" damage flag every 6 hours.

  PYTHONPATH=src python3 scripts/qa/snags_per_crossing.py [max_days_to_try]

Notes: docs/qa/something-caught-on-her-2026-12.md
"""

import sys
import time

from boatsim.sandbox import run as R
from boatsim.sandbox.helm import Game, launch_days

BUNDLE = "sea3d/public/sandbox/forcing_2020_parts.json"


def main():
    env = R.open_bundle(BUNDLE)
    days = [d["date"] for d in launch_days(env)]
    if len(sys.argv) > 1:
        days = days[:: max(1, len(days) // int(sys.argv[1]))]
    crossings = snagged_crossings = spells = 0
    lengths = []
    t0 = time.time()
    for day in days:
        g = Game(env, day=day)
        on = None
        mine = []
        while not g.status()["over"]:
            g.run(hours=6, breakdown=False, ghost_passes=False, silence=False, land_within_km=None)
            st = g.status()
            now = bool(g.mine.state.damage.get("entangled"))
            if now and on is None:
                on = (st["day"], st["boat"]["lat"], st["boat"]["lon"])
            if not now and on is not None:
                mine.append((on, st["day"] - on[0]))
                on = None
        if on is not None:
            mine.append((on, g.status()["day"] - on[0]))
        crossings += 1
        snagged_crossings += bool(mine)
        spells += len(mine)
        lengths += [d for _, d in mine]
        out = g.status()["boat"]["outcome"]
        where = "; ".join(
            f"day {a[0]:.1f} at {a[1]:.1f}N {-a[2]:.1f}W for {d:.1f} d" for a, d in mine
        )
        print(f"{day}: {out:<12} {where}", flush=True)
    lengths.sort()
    print(
        f"\n{crossings} crossings in {time.time() - t0:.0f} s: {snagged_crossings} snagged at least once, {spells} snags in all"
    )
    if lengths:
        mid = len(lengths) // 2
        median = lengths[mid] if len(lengths) % 2 else (lengths[mid - 1] + lengths[mid]) / 2
        print(
            f"snag length, days: median {median:.1f}, longest {lengths[-1]:.1f}, mean {sum(lengths) / len(lengths):.1f}"
        )


if __name__ == "__main__":
    main()
