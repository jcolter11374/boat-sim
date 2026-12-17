"""The Cornwall approach study: the last 250 km of the Randolph team's voyage.

The Randolph team (issue #50) found in their runs 044 to 045b that boats arriving
off the Isles of Scilly in an easterly were set north onto the rocks by the tide
while beating, and that their autopilot's land check missed it. They asked for
our input before locking the approach. A whole crossing in our model can't answer
that: our land mask had no Western Rocks and our currents no tide, and only a few
boats a year reach Cornwall on any given week.

So this study sails only the approach, many times. Each voyage starts 250 km out
on the leg in from the Grand Banks waypoint, already 110 days at sea (weed on the
hull, as on a real arrival), on one day between 20 July and 31 October, and sails
to the holding point off the Lizard or for 30 days. Every case sails the same
start days with the same random draws, so cases are compared voyage by voyage.

What a case sets:

* the approach: the plan as first written (about 20 km south of Scilly), plan B
  (40 to 45 km), B60 (60 km), B90 (90 km);
* the coast: our 2 km land mask, or the fine Cornwall patch (runner/detail_coast.py);
* the tide: off (GLORYS daily means, as all our crossings), or the hourly tidal
  stream added (oceandata/smoc.py TideOverlay);
* the onboard land check (autonomy/landwatch.py): none, "distance" (15 km along
  heading and track, like their fine and track checks), or "time" (as well, as
  far as the boat will be carried in 24 hours). CHECKS also has "time" with one
  setting changed, for the trial cases (TRIAL_CASES, not run unless asked for).

Everything here is our model of their boat, not their simulator.

    python -m boatsim.mc.approach run 2025 --out runs/approach
    python -m boatsim.mc.approach report runs/approach/approach_*.csv --out runs/approach
    python -m boatsim.mc.approach trace 2025-08-14 --cases b90_none b90_time
"""

from __future__ import annotations

import argparse
import math
import os
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path

import pandas as pd

from boatsim.geo import bearing_deg, distance_m, heading_to_vector, move
from boatsim.mc.stats import sign_test, wilson

GRAND_BANKS_WP = (42.0, -48.0)  # the waypoint every plan comes in from
START_KM_OUT = 250.0
DAYS_AT_SEA = 110.0  # a typical crossing so far: sets the weed on the hull at the start
MAX_DAYS = 30.0
HOLD_30KM = (49.70, -5.20)  # 30 km south of the Lizard (plan B's hold)
LIZARD_OFFING = (49.85, -5.20)  # 12 km south (the plan as first written)
HOLD_RADIUS_KM = 5.0  # our autopilot's waypoint radius; their circle is 3 km

APPROACHES = {
    # name: (plain words, approach waypoints, holding point)
    "old": (
        "as first planned, about 20 km south of Scilly",
        ((49.60, -7.20), (49.70, -6.40), (49.83, -5.80)),
        LIZARD_OFFING,
    ),
    "b": ("plan B, 40 to 45 km south of Scilly", ((49.35, -7.20), (49.50, -6.40)), HOLD_30KM),
    "b60": ("B60, about 60 km south of Scilly", ((49.15, -7.20), (49.35, -6.30)), HOLD_30KM),
    "b90": ("B90, about 90 km south of Scilly", ((48.90, -7.20), (49.10, -6.20)), HOLD_30KM),
}


@dataclass(frozen=True)
class Case:
    approach: str = "b"
    coast: str = "fine"  # "coarse" = the 2 km mask alone
    tide: bool = True
    check: str = "none"  # "none", or a name in CHECKS
    against: str | None = None  # the case this one is paired with in the report

    @property
    def label(self) -> str:
        words = APPROACHES[self.approach][0]
        coast = "fine coast" if self.coast == "fine" else "2 km coast"
        tide = "tide" if self.tide else "no tide"
        check = "no onboard check" if self.check == "none" else CHECKS[self.check][0]
        return f"{words}; {coast}, {tide}, {check}"


# The onboard land checks a case can ask for: name -> (plain words, LandWatch settings).
# "distance" and "time" are the two kinds; the rest change one setting of "time", to
# show what each guess is worth (docs/qa/landwatch-escape-2026-12.md).
CHECKS: dict[str, tuple[str, dict]] = {
    "distance": ("15 km check", {"mode": "distance"}),
    "time": ("24 hour check", {"mode": "time"}),
    "time_cross90": ("24 hour check, square across the set", {"mode": "time", "cross_deg": 90.0}),
    "time_hold6": ("24 hour check, held 6 hours", {"mode": "time", "hold_hours": 6.0}),
    "time_own0": (
        "24 hour check, its own track never counted as steering",
        {"mode": "time", "own_deg": 0.0},
    ),
    "time_nofreeze": (
        "24 hour check, the waypoint follower left to learn a crab angle",
        {"mode": "time", "freeze_crab": False},
    ),
    "time_cutalways": (
        "24 hour check, every track cut at the waypoint",
        {"mode": "time", "on_purpose_deg": 180.0},
    ),
    "time_net2": (
        "24 hour check, long look on the last 2 hours' track",
        {"mode": "time", "net_hours": 2.0},
    ),
}


CASES: dict[str, Case] = {
    # What each piece of realism does, on plan B with no onboard check:
    "b_coarse_notide": Case("b", "coarse", False, "none"),
    "b_fine_notide": Case("b", "fine", False, "none", against="b_coarse_notide"),
    "b_none": Case("b", "fine", True, "none", against="b_fine_notide"),
    # The checks, on each approach (all with the fine coast and the tide):
    "b_distance": Case("b", check="distance", against="b_none"),
    "b_time": Case("b", check="time", against="b_none"),
    "old_none": Case("old", against="b_none"),
    "old_time": Case("old", check="time", against="old_none"),
    "b60_none": Case("b60", against="b_none"),
    "b60_time": Case("b60", check="time", against="b60_none"),
    "b90_none": Case("b90", against="b_none"),
    "b90_distance": Case("b90", check="distance", against="b90_none"),
    "b90_time": Case("b90", check="time", against="b90_none"),
    # One setting of the 24 hour check changed at a time, on the plan it is hardest on
    # (the hold 12 km off the Lizard) and on plan B:
    "old_distance": Case("old", check="distance", against="old_none"),
    "old_time_cross90": Case("old", check="time_cross90", against="old_time"),
    "old_time_hold6": Case("old", check="time_hold6", against="old_time"),
    "old_time_own0": Case("old", check="time_own0", against="old_time"),
    "old_time_nofreeze": Case("old", check="time_nofreeze", against="old_time"),
    "old_time_cutalways": Case("old", check="time_cutalways", against="old_time"),
    "old_time_net2": Case("old", check="time_net2", against="old_time"),
    "b_time_cross90": Case("b", check="time_cross90", against="b_time"),
    "b_time_hold6": Case("b", check="time_hold6", against="b_time"),
    "b_time_own0": Case("b", check="time_own0", against="b_time"),
    "b_time_nofreeze": Case("b", check="time_nofreeze", against="b_time"),
    "b_time_cutalways": Case("b", check="time_cutalways", against="b_time"),
    "b_time_net2": Case("b", check="time_net2", against="b_time"),
}


# The trial cases: run them with `--cases`. A plain `run` sails the rest.
TRIAL_CASES = tuple(c for c in CASES if CASES[c].check not in ("none", "distance", "time"))
STANDARD_CASES = tuple(c for c in CASES if c not in TRIAL_CASES)


def start_point(approach: str) -> tuple[float, float]:
    """START_KM_OUT back along the leg from the Grand Banks waypoint to the first
    approach waypoint."""
    first = APPROACHES[approach][1][0]
    back = bearing_deg(*first, *GRAND_BANKS_WP)
    east, north = heading_to_vector(back, START_KM_OUT * 1000.0)
    return move(*first, east, north)


def start_days(year: int, every_days: int = 2) -> list[datetime]:
    """Noon UTC every `every_days` days from 20 July to 31 October: when boats
    launched in May reach the approach (their median crossing is about 120 days)."""
    out, t = [], datetime(year, 7, 20, 12)
    while t <= datetime(year, 10, 31, 12):
        out.append(t)
        t += timedelta(days=every_days)
    return out


def where_aground(lat: float, lon: float) -> str:
    """A plain name for where a boat ran ashore."""
    if 49.82 <= lat <= 50.03 and -6.55 <= lon <= -6.20:
        return "Scilly"
    if 50.03 <= lat <= 50.09 and -6.20 <= lon <= -6.00:
        return "Seven Stones"
    if distance_m(lat, lon, 49.945, -5.808) < 3000.0:
        return "Wolf Rock"
    if 49.90 <= lat <= 50.10 and -5.35 <= lon <= -4.95:
        return "the Lizard"
    if lat >= 49.95 and -5.80 <= lon <= -5.35:
        return "Land's End and Mount's Bay"
    if lat < 49.5 and lon > -6.0:
        return "Brittany"
    if lat > 51.0:
        return "Ireland or Wales"
    return "elsewhere"


@lru_cache(maxsize=4)
def _env(weather: str, tide: bool, for_forecast: bool = False):
    """One environment per worker, role and tide setting (tile caches are reused)."""
    from boatsim.runner.parallel import _environment

    env = _environment(weather, True, for_forecast)
    if not tide or weather == "constant":
        return env
    from boatsim.oceandata.smoc import TideOverlay, cornwall_tide

    return TideOverlay(env, cornwall_tide(fetch=os.environ.get("BOATSIM_NO_FETCH") != "1"))


@dataclass(frozen=True)
class ApproachVoyage:
    """Picklable recipe for one approach voyage of one case."""

    case: str = "b_none"
    design_path: str = "configs/randolph_rev_f.yaml"
    weather: str = "reanalysis"
    max_days: float = MAX_DAYS
    failures: bool = True

    def spec(self) -> Case:
        return CASES[self.case]

    def mission(self):
        from boatsim.types import Mission, Waypoint

        _, wps, hold = APPROACHES[self.spec().approach]
        return Mission(waypoints=[Waypoint(*p) for p in (*wps, hold)])

    def land(self):
        if self.spec().coast == "fine":
            from boatsim.runner.detail_coast import detailed_land

            return detailed_land()
        from boatsim.runner.land import default_land

        return default_land()

    def components(self, seed: int = 0):
        from boatsim.autonomy.landwatch import LandWatch
        from boatsim.basestation import ForecastReplanPolicy
        from boatsim.config import load_design, patched_design
        from boatsim.mc.sensitivity import PointFinish
        from boatsim.runner.simulate import standard_components

        case = self.spec()
        changes = [("hull", "fouling_onset_days", -DAYS_AT_SEA)]
        if not self.failures:
            changes.append(("hazards", "failures_enabled", False))
        design = patched_design(load_design(self.design_path), tuple(changes))
        land = self.land()
        c = standard_components(
            design,
            _env(self.weather, case.tide),
            _env(self.weather, case.tide, True),
            seed=seed,
            land=land,
        )
        # Base plans the same route on the same coast the boat can run aground on.
        c.base = ForecastReplanPolicy(route=self.mission().waypoints)
        c.base.land = land
        # The voyage's own grounding test sweeps each step, so a rock one fine cell
        # wide cannot be stepped over; base and the onboard check read the plain mask.
        from boatsim.runner.detail_coast import SweptLand

        c.land = SweptLand(land)
        hold = APPROACHES[case.approach][2]
        c.finish = PointFinish(*hold, HOLD_RADIUS_KM * 1000.0)
        if case.check != "none":
            # The boat's own closest angle to the wind, so the check prefers
            # headings the sails will hold.
            no_go = getattr(getattr(c.vessel, "sail", None), "min_upwind_twa_deg", 50.0)
            c.autopilot = LandWatch(c.autopilot, land, no_go_deg=no_go, **CHECKS[case.check][1])
        return c

    def __call__(self, start: datetime, seed: int):
        from boatsim.runner import simulate

        c = self.components(seed)
        log = simulate(
            c, start, *start_point(self.spec().approach), self.mission(), seed=seed,
            max_days=self.max_days,
        )  # fmt: skip
        log.escapes = getattr(c.autopilot, "escapes", 0)
        log.escape_history = list(getattr(c.autopilot, "history", ()))
        log.aground_at = c.land.hit
        return log


def summarise(log) -> dict:
    from boatsim.mc.months import cause_of_end
    from boatsim.runner.parallel import summarize

    out = summarize(log)
    out["ending"] = cause_of_end(log)
    out["escapes"] = getattr(log, "escapes", 0)
    # Where it struck, not the last hourly log row (which can be 1 to 3 km back).
    hit = getattr(log, "aground_at", None)
    if out["outcome"] == "aground" and hit is not None:
        out["end_lat"], out["end_lon"] = round(hit[0], 4), round(hit[1], 4)
    out["where"] = (
        where_aground(out["end_lat"], out["end_lon"]) if out["outcome"] == "aground" else ""
    )
    return out


def _tagged(args):
    from boatsim.runner.parallel import _call

    name, task = args
    row = _call(task)
    row["case"] = name
    return row


def run_year(
    year: int, cases=STANDARD_CASES, every_days: int = 2, workers: int | None = 4, **job_kw
) -> pd.DataFrame:
    """Every case over the same start days and seeds (seed = year * 1000 + i)."""
    starts = start_days(year, every_days)
    tasks = []
    for name in cases:
        job = ApproachVoyage(case=name, **job_kw)
        tasks += [(name, (job, summarise, s, year * 1000 + i)) for i, s in enumerate(starts)]
    workers = workers or os.cpu_count() or 1
    if workers == 1:
        rows = [_tagged(t) for t in tasks]
    else:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            rows = list(pool.map(_tagged, tasks, chunksize=4))
    return pd.DataFrame(rows)


# --- Report -----------------------------------------------------------------


def compare(df: pd.DataFrame) -> pd.DataFrame:
    """One row per case; paired against its `against` case start by start."""
    key = ["start", "seed"]
    rows = []
    for name in [c for c in CASES if c in set(df["case"])]:
        d = df[df["case"] == name].set_index(key)
        n = len(d)
        arrived = d["outcome"] == "arrived"
        aground = d["outcome"] == "aground"
        row = {
            "case": name,
            "label": CASES[name].label,
            "n": n,
            "arrived": int(arrived.sum()),
            "aground": int(aground.sum()),
            "scilly": int((d["where"] == "Scilly").sum()),
            "lizard": int((d["where"] == "the Lizard").sum()),
            "other_rocks": int((aground & ~d["where"].isin(["Scilly", "the Lizard"])).sum()),
            # Lost, or any other ending that is not one of the three named ones
            # (a disqualified voyage, say), so every row adds up to n.
            "lost": int((~arrived & ~aground & (d["outcome"] != "timeout")).sum()),
            "at_sea": int((d["outcome"] == "timeout").sum()),
            "median_days": float(d.loc[arrived, "days"].median()) if arrived.any() else math.nan,
            "escapes_per_voyage": float(d["escapes"].mean()),
            "against": CASES[name].against or "",
        }
        ref = CASES[name].against
        if ref and ref in set(df["case"]):
            r = df[df["case"] == ref].set_index(key)
            both = d.index.intersection(r.index)
            a, b = aground.loc[both], (r["outcome"] == "aground").loc[both]
            row["saved"] = int((b & ~a).sum())  # aground in the other case, not in this one
            row["newly_aground"] = int((a & ~b).sum())
            row["p"] = sign_test(row["saved"], row["newly_aground"])
        rows.append(row)
    return pd.DataFrame(rows)


def report_markdown(df: pd.DataFrame) -> str:
    c = compare(df)
    years = sorted({pd.Timestamp(s).year for s in df["start"]})
    n = int(c["n"].max()) if len(c) else 0
    lines = [
        "# Cornwall approach study",
        "",
        (
            f"Our model of the Randolph team's boat, not their simulator. {n} approach voyages "
            f"a case, starting 250 km out between 20 July and 31 October of {years[0]} to "
            f"{years[-1]}, each up to {MAX_DAYS:.0f} days. Every case sails the same start days "
            "with the same random draws."
        ),
        "",
        (
            "| Case | Reached the hold (95% range) | Aground | on Scilly | on the Lizard "
            "| other rocks | Lost | Still at sea | Median days | Against "
            "| Saved / newly aground (p) |"
        ),
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for r in c.to_dict("records"):
        f, lo, hi = wilson(r["arrived"], r["n"])
        pair = ""
        if r.get("against") and not pd.isna(r.get("saved", math.nan)):
            pair = f"{int(r['saved'])} / {int(r['newly_aground'])} (p {r['p']:.2f})"
        lines.append(
            f"| `{r['case']}`: {r['label']} | {f:.1%} ({lo:.1%} to {hi:.1%}) | {r['aground']} "
            f"| {r['scilly']} | {r['lizard']} | {r['other_rocks']} | {r['lost']} | {r['at_sea']} "
            f"| {r['median_days']:.1f} | {r['against']} | {pair} |"
        )
    lines += ["", "## Groundings by month and year", ""]
    g = df[df["outcome"] == "aground"].copy()
    if len(g):
        g["when"] = pd.to_datetime(g["start"]).dt.strftime("%Y-%m")
        t = g.pivot_table(index="case", columns="when", values="seed", aggfunc="count").fillna(0)
        t = t.astype(int)
        lines.append("| Case | " + " | ".join(t.columns) + " |")
        lines.append("|---|" + "---|" * len(t.columns))
        for name, row in t.iterrows():
            lines.append(f"| `{name}` | " + " | ".join(str(v) for v in row.values) + " |")
    else:
        lines.append("No groundings.")
    return "\n".join(lines) + "\n"


def trace_lines(log, every_hours: float = 6.0) -> list[str]:
    """One voyage as printed lines: its events, then its position every few hours."""
    out = [f"  outcome {log.outcome.value} after {log.days:.2f} days, escapes {log.escapes}"]
    for e in log.events:
        if e.kind.value not in ("report_sent", "mission_updated", "ping"):
            day = (e.t - log.start).total_seconds() / 86400.0
            out.append(f"  day {day:6.2f}  {e.kind.value}  {e.detail or ''}")
    why = {"heading": "steered at land", "track": "carried at land"}
    for when, kind, heading in getattr(log, "escape_history", ()):
        day = (when - log.start).total_seconds() / 86400.0
        out.append(f"  day {day:6.2f}  land check took the helm ({why[kind]}): steer {heading:.0f}")
    out.append("   day     lat      lon  hdg   stw  wind_from  m/s   cur_e  cur_n")
    step = max(1, round(every_hours))
    for r in log.rows[::step]:
        day = (r["t"] - log.start).total_seconds() / 86400.0
        wind_from = (math.degrees(math.atan2(-r["wind_u"], -r["wind_v"]))) % 360.0
        out.append(
            f"{day:6.2f}  {r['lat']:6.3f}  {r['lon']:7.3f}  {r['heading']:3.0f}  "
            f"{r.get('stw', math.nan):4.2f}        {wind_from:3.0f}  "
            f"{math.hypot(r['wind_u'], r['wind_v']):4.1f}  {r['current_u']:6.2f} {r['current_v']:6.2f}"
        )
    return out


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(prog="python -m boatsim.mc.approach")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="every case over one year's start days")
    r.add_argument("year", type=int)
    r.add_argument("--cases", nargs="*", default=list(STANDARD_CASES), choices=list(CASES))
    r.add_argument("--every-days", type=int, default=2)
    r.add_argument("--design", default="configs/randolph_rev_f.yaml")
    r.add_argument("--out", default="runs/approach")
    r.add_argument("--workers", type=int, default=4)
    r.add_argument("--no-failures", action="store_true", help="switch the failure dice off")
    r.add_argument("--constant", action="store_true", help="test only: constant made-up weather")
    t = sub.add_parser("trace", help="one start day, step by step, printed to the log")
    t.add_argument("start", help="start day, YYYY-MM-DD (noon UTC)")
    t.add_argument("--cases", nargs="*", default=["b_none"], choices=list(CASES))
    t.add_argument("--every-days", type=int, default=2, help="as in run: sets the seed")
    t.add_argument("--design", default="configs/randolph_rev_f.yaml")
    t.add_argument("--no-failures", action="store_true")
    t.add_argument("--constant", action="store_true")
    s = sub.add_parser("report", help="combine per-year CSVs into the report")
    s.add_argument("csvs", nargs="+")
    s.add_argument("--out", default="runs/approach")
    a = p.parse_args(argv)

    if a.cmd == "trace":
        start = datetime.fromisoformat(a.start).replace(hour=12)
        starts = start_days(start.year, a.every_days)
        seed = start.year * 1000 + (starts.index(start) if start in starts else 999)
        for name in a.cases:
            job = ApproachVoyage(
                case=name,
                design_path=a.design,
                weather="constant" if a.constant else "reanalysis",
                failures=not a.no_failures,
            )
            print(f"== {name}: {CASES[name].label}; start {start:%Y-%m-%d}, seed {seed}")
            print("\n".join(trace_lines(job(start, seed))), flush=True)
        return
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    if a.cmd == "run":
        df = run_year(
            a.year,
            a.cases,
            a.every_days,
            a.workers,
            design_path=a.design,
            weather="constant" if a.constant else "reanalysis",
            failures=not a.no_failures,
        )
        df.to_csv(out / f"approach_{a.year}.csv", index=False)
        cols = ["case", "start", "outcome", "days", "ending", "where", "escapes", "end_lat"]
        print(df[cols + ["end_lon"]].to_string())
    else:
        df = pd.concat([pd.read_csv(x, parse_dates=["start"]) for x in a.csvs], ignore_index=True)
        df["where"] = df["where"].fillna("")
        df.to_csv(out / "approach_all.csv", index=False)
        compare(df).to_csv(out / "approach_compare.csv", index=False)
        md = report_markdown(df)
        (out / "approach_report.md").write_text(md)
        print(md)


if __name__ == "__main__":
    main()
