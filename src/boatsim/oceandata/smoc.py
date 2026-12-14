"""Surface currents from SMOC (Mercator, Copernicus Marine): a second opinion.

SMOC is what the Randolph team's simulator drifts with (through Open-Meteo,
see currents_check.py). SmocSource lets our simulator use it in place of
GLORYS12, so Ravi's drifter check (#73) can score both against real drifters.
It has the same interface as GlorysSource: sample(t, lat, lon) returns
current_u and current_v (m/s, eastward and northward).

Product: Copernicus Marine GLOBAL_ANALYSISFORECAST_PHY_001_024
(doi:10.48670/moi-00016), Mercator's operational ocean model on a
1/12 degree grid. Two kinds, as Ravi asked:

    kind="model"  daily mean of the hourly ocean-model surface current
                  (uo/vo of dataset cmems_mod_glo_phy_anfc_merged-uv_PT1H-i).
                  The same kind of thing GLORYS gives, so it's a like-for-like
                  swap. Stamped 12:00 of the day it averages, like GLORYS.
                  (The product's own daily-mean dataset,
                  cmems_mod_glo_phy-cur_anfc_0.083deg_P1D-m, only starts
                  1 Jun 2022, so we average the hourly one ourselves.)
    kind="total"  hourly current including tides and the waves' Stokes drift
                  (the slow push waves give anything floating at the
                  surface): dataset cmems_mod_glo_phy_anfc_merged-uv_PT1H-i,
                  utotal/vtotal, instantaneous on the hour. CAREFUL: Stokes
                  drift is already inside this, so a model that adds ERA5's
                  Stokes drift on top (the drifter check's "float" and
                  "kayak") counts it twice.

    kind="tide"   hourly tidal stream only (utide/vtide of the same dataset,
                  the model's barotropic tide). For adding tides to another
                  current, GLORYS's daily mean say, in a small coastal box
                  where the tide decides whether a slow boat clears the rocks
                  (TideOverlay below; the Cornwall approach, issue #50).

Coverage: an operational product, so it starts late: the hourly dataset
begins 1 Nov 2020 (checked in Actions, 9 Nov 2026) and runs to the present.
A month the data doesn't fully cover is refused rather than cached half
empty. Not a reanalysis: the model changed versions over the years.

Box: hourly fields are big (about 200 MB a month for the default box), so the
default is the Gulf Stream stretch both teams cross (36-42N, 75-50W, #73)
padded so a 10-day drift stays inside: 33-46N, 78-40W. A full route box
would be about 1.5 GB a month hourly; ask before using one.

ACCOUNT NEEDED: the same free Copernicus Marine login as GLORYS.
One month is cached per file under data/smoc/, one day of padding each side.
"""

from __future__ import annotations

import os
from datetime import date, datetime, timedelta
from pathlib import Path

import numpy as np

from boatsim.oceandata.glorys import SCALE, CopernicusLoginMissing, _have_login, load_tile
from boatsim.oceandata.grid import Box, OutsideCoverage, TileCache, to_datetime64

HOURLY = "cmems_mod_glo_phy_anfc_merged-uv_PT1H-i"
KINDS = {
    # kind: (dataset, (u variable, v variable), daily mean?)
    "model": (HOURLY, ("uo", "vo"), True),
    "total": (HOURLY, ("utotal", "vtotal"), False),
    "tide": (HOURLY, ("utide", "vtide"), False),
}
FIRST_HOUR = datetime(2020, 11, 1)
SMOC_BOX = Box(lat_min=33.0, lat_max=46.0, lon_min=-78.0, lon_max=-40.0)
DEFAULT_CACHE = Path(os.environ.get("BOATSIM_DATA", "data")) / "smoc"
# The Randolph team's landfall (#50): the Western Approaches, Scilly and west Cornwall,
# with room for a boat to be set about for a fortnight. Hourly, about 7 MB a month.
CORNWALL_BOX = Box(lat_min=48.0, lat_max=51.0, lon_min=-9.5, lon_max=-4.0)
CORNWALL_CACHE = DEFAULT_CACHE / "cornwall"  # its own folder: tile names don't carry the box


def _copernicus_open(dataset_id: str, variables, box: Box, start: datetime, end: datetime):
    import copernicusmarine

    return copernicusmarine.open_dataset(
        dataset_id=dataset_id,
        variables=list(variables),
        minimum_longitude=box.lon_min,
        maximum_longitude=box.lon_max,
        minimum_latitude=box.lat_min,
        maximum_latitude=box.lat_max,
        minimum_depth=0.0,
        maximum_depth=1.0,
        start_datetime=start.isoformat(),
        end_datetime=end.isoformat(),
    )


def month_span(year: int, month: int) -> tuple[datetime, datetime]:
    """First and last time to fetch for a month, padded by one day each side."""
    first = datetime(year, month, 1) - timedelta(days=1)
    nxt = date(year + (month == 12), month % 12 + 1, 1)
    return first, datetime.combine(nxt, datetime.min.time()) + timedelta(hours=23)


def tile_path(year: int, month: int, kind: str, cache_dir: Path = DEFAULT_CACHE) -> Path:
    return Path(cache_dir) / f"smoc_{kind}_uv0_{year:04d}{month:02d}.nc"


def fetch_month(
    year: int,
    month: int,
    kind: str = "model",
    cache_dir: Path = DEFAULT_CACHE,
    box: Box = SMOC_BOX,
    opener=_copernicus_open,
) -> Path:
    """Subset one month of SMOC surface current and cache it. Returns the path."""
    import xarray as xr

    dataset_id, (vu, vv), daily = KINDS[kind]
    path = tile_path(year, month, kind, cache_dir)
    if path.exists():
        return path
    if opener is _copernicus_open and not _have_login():
        raise CopernicusLoginMissing(
            "SMOC currents need a free Copernicus Marine login (the same one as GLORYS): "
            "set COPERNICUSMARINE_SERVICE_USERNAME / COPERNICUSMARINE_SERVICE_PASSWORD."
        )
    start, end = month_span(year, month)
    first_needed = datetime(year, month, 1)
    if first_needed < FIRST_HOUR:
        raise ValueError(f"no SMOC data for {year}-{month:02d}: it starts {FIRST_HOUR:%Y-%m-%d}")
    ds = opener(dataset_id, (vu, vv), box, max(start, FIRST_HOUR), end)
    ds = ds.sel(time=slice(np.datetime64(start), np.datetime64(end)))
    last_needed = np.datetime64(end - timedelta(days=1))  # last hour of the month itself
    t = ds.time.values
    if not len(t) or t[0] > np.datetime64(first_needed) or t[-1] < last_needed:
        raise ValueError(f"SMOC does not cover all of {year}-{month:02d}")
    if "depth" in ds.dims:
        ds = ds.isel(depth=0)
    ds = ds.rename({"latitude": "lat", "longitude": "lon"}).sortby("lat").sortby("lon")
    if daily:  # mean of each whole day, stamped at its middle
        hours = ds.time.resample(time="1D").count()
        ds = ds.resample(time="1D").mean().sel(time=hours.time[hours.values == 24])
        ds = ds.assign_coords(time=ds.time + np.timedelta64(12, "h"))
    out = xr.Dataset(
        {
            "current_u": (("time", "lat", "lon"), ds[vu].values.astype(np.float32)),
            "current_v": (("time", "lat", "lon"), ds[vv].values.astype(np.float32)),
        },
        coords={"time": ds.time.values, "lat": ds.lat.values, "lon": ds.lon.values},
        attrs={
            "source": f"Copernicus Marine GLOBAL_ANALYSISFORECAST_PHY_001_024 {dataset_id}, "
            "doi:10.48670/moi-00016",
            "kind": kind,
            "variables": f"{vu}, {vv}",
            "box": f"{box}",
        },
    )
    enc = {
        "dtype": "int16",
        "scale_factor": SCALE,
        "_FillValue": np.int16(-32768),
        "zlib": True,
        "complevel": 4,
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".nc.part")
    out.to_netcdf(tmp, encoding={"current_u": enc, "current_v": enc}, engine="netcdf4")
    tmp.rename(path)
    return path


class SmocSource:
    """Samples SMOC surface current; a drop-in for GlorysSource."""

    def __init__(
        self,
        kind: str = "model",
        cache_dir: str | Path = DEFAULT_CACHE,
        box: Box = SMOC_BOX,
        fetch: bool = True,
        opener=_copernicus_open,
        max_tiles: int = 2,  # month-tiles kept in memory (hourly: ~400 MB each)
    ):
        if kind not in KINDS:
            raise ValueError(f"kind must be one of {sorted(KINDS)}, not {kind!r}")
        self.kind = kind
        self.cache_dir = Path(cache_dir)
        self.box = box
        self.fetch = fetch
        self.opener = opener
        self._tiles = TileCache(self._load_month, max_tiles=max_tiles)

    def _load_month(self, key: tuple[int, int]):
        path = tile_path(*key, self.kind, self.cache_dir)
        if not path.exists():
            if not self.fetch:
                raise FileNotFoundError(f"{path} not cached and fetching is off")
            fetch_month(*key, self.kind, self.cache_dir, self.box, self.opener)
        return load_tile(path)

    def sample(self, t: datetime, lat: float, lon: float) -> dict[str, float]:
        if not self.box.contains(lat, lon):
            raise OutsideCoverage(f"({lat}, {lon}) is outside the SMOC box {self.box}")
        t64 = to_datetime64(t)
        d = t64.astype("datetime64[D]").astype(object)
        return self._tiles.get((d.year, d.month)).sample(t64, lat, lon, ["current_u", "current_v"])


class TideOverlay:
    """An environment with the tidal stream added inside one box.

    Our voyages run on GLORYS12 daily-mean currents, which hold no tide. Off
    Cornwall the tide runs at 0.3 to 0.6 m/s, as fast as a small wing-sail boat
    beats to windward, so there it decides who clears the rocks. Inside `tide`'s
    box this adds its hourly stream to the wrapped environment's current; outside
    it, and where the tide model has no value (land), nothing changes."""

    def __init__(self, env, tide: SmocSource):
        self.env = env
        self.tide = tide

    def __getattr__(self, name):  # ships, era5 and the rest: the wrapped environment's
        return getattr(self.env, name)

    def sample(self, t: datetime, lat: float, lon: float):
        from dataclasses import replace

        state = self.env.sample(t, lat, lon)
        if not self.tide.box.contains(lat, lon):
            return state
        c = self.tide.sample(t, lat, lon)
        u, v = c["current_u"], c["current_v"]
        if not (np.isfinite(u) and np.isfinite(v)):
            return state
        return replace(
            state, current_u=state.current_u + float(u), current_v=state.current_v + float(v)
        )


def cornwall_tide(fetch: bool = True, max_tiles: int = 3) -> SmocSource:
    """The hourly tidal stream in CORNWALL_BOX, cached under data/smoc/cornwall."""
    return SmocSource("tide", CORNWALL_CACHE, CORNWALL_BOX, fetch=fetch, max_tiles=max_tiles)
