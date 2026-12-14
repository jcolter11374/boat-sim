"""Boatyard grid (3D roadmap item 2): every build the yard page offers, simulated
ahead of time, because the browser can't run the simulator.

The page looks a build up by its id and gets two things:

* **Finish odds** from an odds batch: April to June launches every 10 days over
  ten years of real weather (ERA5) and currents (GLORYS12), the same paired seeds
  for every build (as mc.sensitivity), with the "unknown failure" guess off and
  swept back in afterwards.
* **Replays** of the six 1st/15th April to June launches of one year, with the
  same seeds as the voyage replays (runner.replay), thinned to one row every few
  hours so the whole grid stays small enough for git and the Pages build.

Builds of the v4 kayak are picked from Sam's parts catalog (sandbox.catalog.GRID,
ids like ``k-p25`` or ``k-p25-thr.one-t200``): the kayak as it stands, each
modelled option changed on its own, the cruise power from 10 to 30 W, and a few
combinations. The browser sandbox runs any other build on one season's weather
and shows the nearest grid build's odds beside it.

Plus two builds of our model of the Randolph Rev B (display only, not their
numbers): as published, and a stronger wing spar (GUESS: a tenth of their
published wing damage per knockdown, standing in for the 30-32 mm spar they are
moving to, until they publish a re-tuned value).

    python -m boatsim.mc.boatyard odds 2015 --out runs/boatyard
    python -m boatsim.mc.boatyard replays 2020 --out runs/boatyard/replays
    python -m boatsim.mc.boatyard build --odds runs/boatyard/odds_*.csv \\
        --replays runs/boatyard/replays --out sea3d/public/boatyard

Owner: Theo (Physics). File format for the page: docs/boatyard.md.
"""

from __future__ import annotations

import argparse
import json
import math
import os
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from boatsim.mc.sensitivity import SensitivityVoyage, Variant, window_launches
from boatsim.runner.replay import DROP_COLUMNS, QUIET_EVENTS, thin  # noqa: F401 (re-exported)
from boatsim.sandbox import catalog

SCHEMA = 2  # 2: builds from the parts catalog
KAYAK = "configs/v4_kayak.yaml"
REV_B = "configs/randolph_rev_b.yaml"
STRIDE_H = 6  # hours between replay rows (the voyage replays are hourly)
CURRENT = "k-p25"  # the kayak as it stands


@dataclass(frozen=True)
class Build:
    id: str
    boat: str  # name shown on the page, and which model to draw
    design_path: str
    label: str  # plain words for John
    variant: Variant
    options: dict  # catalog slot -> option id, plus cruise_w (Rev B: {"wing": ...})
    note: str = ""  # behind the name's "i": our-model notes, the full list of changes


BOAT_NAMES = {
    "kayak": "v4 kayak",
    "revc": "Randolph Rev C",
    "revb": "Randolph Rev B",
    "reve1": "Randolph Rev E1",
    "stock_pearson31_2": "Pearson 31-2",
    "stock_cruiser31": "Beneteau First 31.7",
}
# The names a player reads (Leo, quality audit item 9). Our model of their boats is
# said behind the "i" (MODEL_NOTE), not in the name. configs/randolph_rev_c.yaml is C5 (#304).
LABEL_NAMES = {
    "kayak": "Our kayak",
    "revc": "Randolph Rev C5",
    "revb": "Randolph Rev B",
    "reve1": "Randolph Rev E1",
    "stock_pearson31_2": "Pearson 31-2",
    "stock_cruiser31": "Beneteau First 31.7",
}
MODEL_NOTE = {
    "revc": "Our model of the Randolph team's Rev C5, from their published design.",
    "revb": "Our model of the Randolph team's earlier Rev B, from their published design.",
    "reve1": "Our model of the Randolph team's current design at Rev E1, from the file they wrote for us. Their later Rev E3 and Rev F (stock solar panels, a new modem, a camera) sail the same in their own runs. It leaves out their bilge pump, tail detent, backup controller and weed-shedding manoeuvre.",
    "stock_pearson31_2": "Our model of Randolph and Becky's own boat, from Pearson's published specs.",
    "stock_cruiser31": "Our model, from Beneteau's published specs and an ORC certificate.",
}
BARE_BONES = "k-p15-thr.one-t200-sol.solar-200-bat.one-50ah-mppt.one-mppt-brain.one-box-beacon.none-ais.none-paint.none"
MAX_PHRASES = 2


def _name(choices: dict) -> tuple[str, str]:
    """A build's name and its "i" note, e.g. ("Our kayak + wing sail", ""),
    ("Our kayak, bigger panels and batteries", ""), ("Randolph Rev C5, one rudder", "Our model ...").
    The boat, then "+" for things added and a comma for other changes, at most two
    phrases (the full list goes in the note)."""
    base = catalog.base_of(choices)
    picked, cruise = catalog.normalise(choices)
    if base == "kayak":
        changed = [(s, o) for s, o in picked.items() if o != catalog.DEFAULTS[s]]
    else:
        changed = [(s, o) for s, o in picked.items() if catalog.matters(s, o, base)]
    head = LABEL_NAMES[base]
    shape = dict(changed).get("shape")
    if shape:
        head = catalog.SHAPE_NAMES[shape]
        changed = [c for c in changed if c[0] != "shape"]
    for pair, words in catalog.MERGED.items():
        if pair <= set(changed):
            changed = [c for c in changed if c not in pair] + [("_merged", words)]
    names = lambda cs: [w if s == "_merged" else catalog.CHANGE_NAMES[(s, w)] for s, w in cs]
    added = names([c for c in changed if c in catalog.ADDED])
    others = names([c for c in changed if c not in catalog.ADDED])
    sail_only = picked.get("drive") == "wing-sail"
    if base == "kayak" and cruise != catalog.DEFAULT_CRUISE_W and not sail_only:
        others.append(catalog.cruise_name(cruise, alone=not others))
    note = MODEL_NOTE.get(base, "")
    phrases = len(added) + len(others)
    if phrases > MAX_PHRASES:
        every = added + others
        note = (note + " " if note else "") + "Changes: " + ", ".join(every) + "."
        keep = (added + others)[:1]
        more = phrases - len(keep)
        added, others = [p for p in keep if p in added], [p for p in keep if p not in added]
        others.append(f"and {more} more changes")
    name = head + "".join(f" + {a}" for a in added)
    if others:
        joined = ", ".join(others) if any(" and " in o for o in others) else " and ".join(others)
        name += ", " + joined
    elif base != "kayak" and not added and not shape:
        name += ", as built"
    return name, note


def _label(choices: dict) -> str:
    return _name(choices)[0]


def _kayak(choices: dict) -> Build:
    base = catalog.base_of(choices)
    picked, cruise = catalog.normalise(choices)
    label, note = _name(choices)
    changes = catalog.design_changes(choices)
    if catalog.grid_id(choices) == BARE_BONES:
        label = "Our kayak, bare-bones build"
        note = (
            "Every cheaper part at once: one motor, 200 W of panels, one battery, one charge "
            "controller, no backup autopilot, beacon or AIS, no bottom paint, motors at 15 W."
        )
    return Build(
        catalog.grid_id(choices),
        BOAT_NAMES[base],
        catalog.BASES[base],
        label,
        Variant("boatyard", label, changes),
        {
            **({"base": base} if base != "kayak" else {}),
            **picked,
            **({"cruise_w": cruise} if cruise is not None else {}),
        },
        note,
    )


def _rev_b_parts(wing_factor: float) -> dict:
    """Rev B's knockdown part-damage table with the wing's entry scaled."""
    from boatsim.config import load_design

    parts = dict(load_design(REV_B).hazards["p_part"])
    parts["sail"] = round(parts["sail"] * wing_factor, 9)
    return parts


CAT_STAYS_OVER = (0.2, 0.8)  # GUESS bracket around the cat's 0.5


def _builds() -> dict[str, Build]:
    out = {}
    for g in catalog.GRID:
        k = _kayak(g)
        out[k.id] = k
    # The cat's odds hang on one GUESS: how often a roll leaves it upside down for
    # good (catalog.SHAPES["cat"], 0.5). Bracket it (Maya). Not in catalog.GRID,
    # so a design never snaps to these; they come after the 0.5 build.
    cat = _kayak({"shape": "cat"})
    for q in CAT_STAYS_OVER:
        label = f"{cat.label}, {'best' if q < 0.5 else 'worst'} case"
        one_in = {0.2: "1 in 5", 0.8: "4 in 5"}[q]
        note = (
            f"If {'only ' if q < 0.5 else ''}{one_in} capsizes {'leaves' if q < 0.5 else 'leave'} it "
            "upside down for good. "
            "We don't know the real figure; 1 in 2 is our middle guess."
        )
        change = ("hazards", "p_capsize_stays_over", q)
        out[f"{cat.id}-over{round(q * 100)}"] = Build(
            f"{cat.id}-over{round(q * 100)}",
            cat.boat,
            KAYAK,
            label,
            Variant("boatyard", label, (*cat.variant.design, change)),
            {**cat.options, "stays_over": q},
            note,
        )
    out["revb-spar"] = Build(
        "revb-spar",
        "Randolph Rev B",
        REV_B,
        "Randolph Rev B, stronger wing spar",
        Variant("boatyard", "Rev B, stronger spar", (("hazards", "p_part", _rev_b_parts(0.1)),)),
        {"wing": "stronger spar"},
        MODEL_NOTE["revb"] + " Our guess: a spar that takes a tenth of the damage.",
    )
    return out


BUILDS = _builds()


@dataclass(frozen=True)
class BoatyardVoyage(SensitivityVoyage):
    """A MonthlyVoyage of one yard build (looked up in BUILDS, not VARIANTS)."""

    def spec(self) -> Variant:
        return BUILDS[self.variant].variant


def job_for(bid: str, **kw) -> BoatyardVoyage:
    return BoatyardVoyage(design_path=BUILDS[bid].design_path, variant=bid, **kw)


def pick(ids: list[str] | None, shard: str | None) -> list[str]:
    """Build ids to run: the given ones (default all), then shard 'i/n' of them."""
    ids = list(ids or BUILDS)
    for b in ids:
        if b not in BUILDS:
            raise SystemExit(f"unknown build {b!r}")
    if shard:
        i, n = (int(x) for x in shard.split("/"))
        ids = ids[i - 1 :: n]
    return ids


# --- Odds batch --------------------------------------------------------------


def _odds_task(args):
    from boatsim.runner.parallel import _call

    bid, task = args
    row = _call(task)
    row["build"] = bid
    return row


def run_odds(year: int, ids, every_days: int = 10, workers: int = 4, **kw):
    """Every build over the same April to June launches and seeds as the
    sensitivity study (seed = year * 1000 + i), unknown failure off."""
    import pandas as pd

    from boatsim.mc.months import summarise

    starts = window_launches(year, every_days)
    tasks = []
    for bid in ids:
        job = job_for(bid, unknown_p_by_60_days=0.0, **kw)
        tasks += [(bid, (job, summarise, s, year * 1000 + i)) for i, s in enumerate(starts)]
    if workers == 1:
        rows = [_odds_task(t) for t in tasks]
    else:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            rows = list(pool.map(_odds_task, tasks, chunksize=4))
    return pd.DataFrame(rows)


def odds_table(df) -> dict[str, dict]:
    """Per build: finish odds with a 95% range, finishes by day 150, median days,
    odds with a 10% unknown-failure chance put back, and how voyages ended."""
    from boatsim.mc.months import swept_odds, wilson

    out = {}
    for bid, g in df.groupby("build"):
        ok = g["outcome"] == "arrived"
        k = int(ok.sum())
        p, lo, hi = wilson(k, len(g))
        med = g.loc[ok, "days"].median() if k else math.nan
        out[bid] = {
            "voyages": len(g),
            "finished": k,
            "odds": _r(p, 3),
            "low95": _r(lo, 3),
            "high95": _r(hi, 3),
            "within_150": int((ok & (g["days"] <= 150.0)).sum()),
            "median_days": _r(med, 1),
            "odds_unknown_10": _r(swept_odds(g, 0.10), 3),
            "endings": {str(e): int(n) for e, n in g["ending"].value_counts().items()},
        }
    return out


def _r(x, nd):
    x = float(x)
    return None if not math.isfinite(x) else round(x, nd)


# --- Replays -----------------------------------------------------------------


class _ReplayReduce:
    def __init__(self, bid: str):
        self.bid = bid

    def __call__(self, log) -> dict:
        from boatsim.runner.replay import to_replay

        rep = thin(to_replay(log, label=BUILDS[self.bid].boat))
        rep["build"] = self.bid
        return rep


def _replay_task(args):
    from boatsim.runner.parallel import _call

    return _call(args)


def run_replays(year: int, ids, months=(4, 5, 6), workers: int = 4, **kw) -> list[dict]:
    """The 1st and 15th launches of the months, seeds as runner.replay."""
    from boatsim.mc.months import launches

    every = launches(year)
    starts = [t for t in every if t.month in months]
    tasks = []
    for bid in ids:
        job = job_for(bid, **kw)
        tasks += [(job, _ReplayReduce(bid), s, year * 1000 + every.index(s)) for s in starts]
    if workers == 1:
        return [_replay_task(t) for t in tasks]
    with ProcessPoolExecutor(max_workers=workers) as pool:
        return list(pool.map(_replay_task, tasks))


def replay_file(bid: str, start: str) -> str:
    return f"{bid}/{start[:10]}.json"


def write_replays(reps: list[dict], out: Path) -> None:
    for rep in reps:
        p = out / replay_file(rep["build"], rep["start"])
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(rep, separators=(",", ":")))


# --- Index for the page --------------------------------------------------------


def build_index(odds: dict[str, dict], replay_dir: Path, meta: dict) -> dict:
    builds = []
    for bid, b in BUILDS.items():
        reps = []
        for f in sorted((replay_dir / bid).glob("*.json")) if (replay_dir / bid).exists() else []:
            r = json.loads(f.read_text())
            reps.append(
                {
                    "file": replay_file(bid, r["start"]),
                    "start": r["start"],
                    "outcome": r["outcome"],
                    "days": r["days"],
                }
            )
        builds.append(
            {
                "id": bid,
                "boat": b.boat,
                "label": b.label,
                **({"note": b.note} if b.note else {}),
                "options": b.options,
                "current": bid == CURRENT,
                "odds": odds.get(bid),
                "replays": reps,
            }
        )
    return {
        "schema": SCHEMA,
        "slots": {k: list(v) for k, v in catalog.SLOTS.items()},
        "defaults": {**catalog.DEFAULTS, "cruise_w": catalog.DEFAULT_CRUISE_W},
        "current": CURRENT,
        "stride_h": STRIDE_H,
        "units": _units(),
        **meta,
        "builds": builds,
    }


def merge_into(out: Path, odds: dict[str, dict], replay_dir: Path, meta: dict) -> dict:
    """A partial regrid: put these builds' new odds and replays into the grid
    already in `out`, keeping every other build as it was. A build's replays are
    replaced only when the new run has some for it; its odds only when the new
    run has odds for it. The regrid is recorded in the index's "regrids"."""
    import shutil

    old = json.loads((out / "index.json").read_text())
    kept = {b["id"]: b["odds"] for b in old["builds"] if b.get("odds")}
    redone = sorted(set(odds) | {b for b in BUILDS if (replay_dir / b).is_dir()})
    for bid in redone:
        if (replay_dir / bid).is_dir() and replay_dir.resolve() != out.resolve():
            shutil.rmtree(out / bid, ignore_errors=True)
            shutil.copytree(replay_dir / bid, out / bid)
    keep_meta = {k: v for k, v in old.items() if k in ("odds_source", "commit", "regrids")}
    regrid = {"builds": redone, **({"commit": meta["commit"]} if "commit" in meta else {})}
    keep_meta["regrids"] = [*keep_meta.get("regrids", []), regrid]
    return build_index({**kept, **odds}, out, keep_meta)


def _units() -> dict:
    """Column units, as in the voyage replays, less the columns the yard drops."""
    from types import SimpleNamespace

    from boatsim.runner.replay import to_replay

    log = SimpleNamespace(
        start=None, rows=[], events=[], end=None, seed=0, outcome="", days=0.0,
        t_start_line=None, t_finish_line=None,
    )  # fmt: skip
    units = to_replay(log)["units"]
    return {k: v for k, v in units.items() if k not in DROP_COLUMNS}


def relabel(index: Path) -> int:
    """Labels are words, not results: rewrite them in place without re-running."""
    d = json.loads(index.read_text())
    n = 0
    for b in d["builds"]:
        new = BUILDS.get(b["id"])
        if new is None:
            continue
        before = (b["label"], b.get("note"))
        b["label"] = new.label
        b.pop("note", None)
        if new.note:
            b["note"] = new.note
        n += before != (b["label"], b.get("note"))
    index.write_text(json.dumps(d, indent=1))  # as `build` writes it
    return n


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(prog="python -m boatsim.mc.boatyard")
    sub = p.add_subparsers(dest="cmd", required=True)
    for name in ("odds", "replays"):
        r = sub.add_parser(name)
        r.add_argument("year", type=int)
        r.add_argument("--builds", nargs="*", default=None)
        r.add_argument("--shard", default=None, help="i/n: run every n-th build from the i-th")
        r.add_argument("--workers", type=int, default=os.cpu_count() or 4)
        r.add_argument("--max-days", type=float, default=150.0)
        r.add_argument("--out", required=True)
        r.add_argument("--no-currents", action="store_true", help="try-out only: zero current")
    sub.choices["odds"].add_argument("--every-days", type=int, default=10)
    sub.choices["replays"].add_argument("--months", type=int, nargs="*", default=[4, 5, 6])
    b = sub.add_parser("build", help="combine odds CSVs and replays into the page's index")
    b.add_argument("--odds", nargs="*", default=[])
    b.add_argument("--replays", required=True)
    b.add_argument("--out", required=True)
    b.add_argument("--commit", default=None)
    b.add_argument(
        "--merge",
        action="store_true",
        help="partial regrid: merge these builds into the grid already in --out",
    )
    rl = sub.add_parser(
        "relabel", help="rewrite the grid's build labels from today's names (no runs)"
    )
    rl.add_argument("index", help="the page's boatyard/index.json")
    a = p.parse_args(argv)

    if a.cmd == "relabel":
        n = relabel(Path(a.index))
        print(f"relabelled {n} builds")
        return
    if a.cmd == "odds":
        ids = pick(a.builds, a.shard)
        df = run_odds(
            a.year, ids, a.every_days, a.workers,
            max_days=a.max_days, currents=not a.no_currents,
        )  # fmt: skip
        out = Path(a.out)
        out.mkdir(parents=True, exist_ok=True)
        tag = f"_{a.shard.replace('/', 'of')}" if a.shard else ""
        df.to_csv(out / f"odds_{a.year}{tag}.csv", index=False)
        print(df.groupby("build")["outcome"].apply(lambda s: (s == "arrived").mean()).to_string())
    elif a.cmd == "replays":
        ids = pick(a.builds, a.shard)
        reps = run_replays(
            a.year, ids, tuple(a.months), a.workers,
            max_days=a.max_days, currents=not a.no_currents,
        )  # fmt: skip
        write_replays(reps, Path(a.out))
        for r in reps:
            print(f"{r['build']:<16} {r['start']}  {r['outcome']:<12} {r['days']:6.1f} d")
    else:
        import pandas as pd

        out = Path(a.out)
        replay_dir = Path(a.replays)
        odds, meta = {}, {}
        if a.odds:
            df = pd.concat([pd.read_csv(x) for x in a.odds], ignore_index=True)
            odds = odds_table(df)
            meta["odds_source"] = {
                "years": [int(df["year"].min()), int(df["year"].max())],
                "months": sorted(int(m) for m in df["month"].unique()),
                "voyages_per_build": int(df.groupby("build").size().max()),
                "note": (
                    "April to June launches every 10 days, real weather and currents, same "
                    "seeds for every build; unknown failure off (odds_unknown_10 puts a 10% "
                    "chance by day 60 back in). Microtransat finish on our target."
                ),
            }
        if a.commit:
            meta["commit"] = a.commit
        if a.merge:
            idx = merge_into(out, odds, replay_dir, meta)
            (out / "index.json").write_text(json.dumps(idx, indent=1))
            done = idx["regrids"][-1]["builds"]
            print(f"merged {len(done)} builds into {out}: {' '.join(done)}")
            return
        if replay_dir.resolve() != out.resolve():
            import shutil

            for bid in BUILDS:
                if (replay_dir / bid).exists():
                    shutil.copytree(replay_dir / bid, out / bid, dirs_exist_ok=True)
        out.mkdir(parents=True, exist_ok=True)
        idx = build_index(odds, out, meta)
        (out / "index.json").write_text(json.dumps(idx, indent=1))
        size = sum(f.stat().st_size for f in out.rglob("*.json"))
        print(f"{len(idx['builds'])} builds, {size / 1e6:.1f} MB in {out}")


if __name__ == "__main__":
    main()
