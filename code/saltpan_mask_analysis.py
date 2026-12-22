"""
saltpan_mask_analysis.py  -  Salt-pan mask sensitivity for the Weija-Gbawe flood analysis
=========================================================================================
Re-runs the event-based flood detection on the 12 Sentinel-1 scenes (6 events x pre/post),
with and without the digitised salt-pan polygon(s), and reports:
  1. event areas (Table 3), masked vs unmasked
  2. the recurrent inundation zone (>= 2 of 6 events), masked vs unmasked
  3. new built-up inside the zone and the observed / expected ratio
  4. +/-1 dB Otsu-threshold sensitivity, masked vs unmasked
  5. where the remaining recurrent-zone patches are (to judge other possible salt pans)
It also writes the masked event maps and frequency raster for Figures 5 and 6.

Detection follows step 07 (07_event_flood_mapping): Otsu on the post-event VV scene, confirmed by a >= 3 dB pre->post
drop, minus JRC permanent water (occurrence >= 80), restricted to flood-plausible terrain
(slope < 5 deg OR flow accumulation >= 60th percentile), inside the district, patches >= 10 px.

Run:   python saltpan_mask_analysis.py
Needs: numpy pandas rasterio geopandas scipy scikit-image
Terrain screen: SRTM slope band + HydroSHEDS flow accumulation, as in step 03
(03_terrain_feature_repair).
"""
import os, glob
import numpy as np, pandas as pd, rasterio, geopandas as gpd
from rasterio.warp import reproject, Resampling
from rasterio.features import geometry_mask
from skimage.filters import threshold_otsu
from scipy import ndimage

# ───────────────────────────── CONFIG: edit these paths ─────────────────────────────
ROOT          = r"D:\New Data for Thesis\THESIS_RERUN"
SALTPAN_DIR   = r"D:\New Data for Thesis\Weija_Gbawe\salt_pans"   # the digitised polygon, as exported from ArcGIS Pro

SAR_DATES_DIR = ROOT + r"\data\raw\SAR_dates"   # the 12 S1_flood_*_{PRE,POST}_YYYYMMDD.tif scenes
DATASET_DIR   = ROOT + r"\Dataset"                # JRC_GSW_occurrence.tif, SRTM_DEM_Terrain_5bands.tif,
                                                  # weija_gbawe_district.shp
LULC_DIR      = ROOT + r"\data\lulc_v2"          # LULC_Weija_2016.tif, LULC_Weija_2025.tif (4-class).
                                                  # NOT data\lulc, which holds the provisional
                                                  # bootstrap maps from step 04
HYDROSHEDS_TIF = ROOT + r"\data\raw\dem\HydroSHEDS_FlowAccumulation.tif"   # the same file step 03 used
SALT_PAN_SHPS = [SALTPAN_DIR + r"\salt_pans.shp"]
#   add a second polygon file here to test the Tsokomey patch, e.g.
#   SALT_PAN_SHPS = [SALTPAN_DIR + r"\salt_pans.shp", SALTPAN_DIR + r"\salt_pans_tsokomey.shp"]
OUT_DIR       = ROOT + r"\results_v2\saltmask"
# ───────────────────────────────────────────────────────────────────────────────────

# event (post-event scene date, pre-event scene date) - from flood_events_v2.csv
EVENTS = [("2017_07", "20170719", "20170625"), ("2020_10", "20201013", "20200925"),
          ("2021_03", "20210330", "20210318"), ("2022_10", "20221009", "20220903"),
          ("2024_03", "20240308", "20240225"), ("2025_05", "20250526", "20250508")]
TABLE3 = [40.0, 120.1, 140.8, 320.9, 88.7, 54.8]       # values from the earlier (pre-mask) pipeline, for a sanity check only
DROP_DB, MIN_FLOOD_PX, SLOPE_MAX, FACC_PCT, GSW_MIN, RECUR = -3.0, 10, 5.0, 60, 80, 2
BUILT, WATER = 2, 1
os.makedirs(OUT_DIR, exist_ok=True)

def scene(tag, d):
    return glob.glob(os.path.join(SAR_DATES_DIR, f"*{tag}_{d}.tif"))[0]

# ── reference grid = the 10 m scene grid ────────────────────────────────────────────
with rasterio.open(scene("POST", EVENTS[0][1])) as s:
    TR, SHP, CRS = s.transform, (s.height, s.width), s.crs
lat = TR[5] + (np.arange(SHP[0]) + 0.5) * TR[4]
PIX = (np.cos(np.radians(lat)) * 111320 * abs(TR[0])) * (111320 * abs(TR[4])) / 1e4   # ha per pixel, by row
PIXA = PIX[:, None] * np.ones(SHP, np.float32)
ha = lambda m: float((m * PIXA).sum())

def onto(path, band=1, method=Resampling.nearest):
    out = np.full(SHP, np.nan, np.float32)
    with rasterio.open(path) as s:
        reproject(rasterio.band(s, band), out, src_transform=s.transform, src_crs=s.crs,
                  dst_transform=TR, dst_crs=CRS, resampling=method,
                  src_nodata=s.nodata, dst_nodata=np.nan)
    return out

def poly_mask(path):
    g = gpd.read_file(path).to_crs(CRS)
    return geometry_mask(g.geometry, out_shape=SHP, transform=TR, invert=True)

occ   = onto(os.path.join(DATASET_DIR, "JRC_GSW_occurrence.tif"))
# terrain screen built as in step 03: SRTM slope band (bilinear) and HydroSHEDS flow accumulation (nearest)
slope = onto(os.path.join(DATASET_DIR, "SRTM_DEM_Terrain_5bands.tif"), 2, Resampling.bilinear)   # band 2 = slope
facc  = onto(HYDROSHEDS_TIF, 1, Resampling.nearest)
INSIDE = poly_mask(os.path.join(DATASET_DIR, "weija_gbawe_district.shp"))
lf = np.log1p(np.clip(np.where(INSIDE, facc, np.nan), 0, None))   # as step 03's flow_accumulation_log
thr_f = np.nanpercentile(lf[INSIDE & np.isfinite(lf)], FACC_PCT)
TERRAIN_OK = (np.isfinite(slope) & (slope < SLOPE_MAX)) | (np.isfinite(lf) & (lf >= thr_f))
SALT = np.zeros(SHP, bool)
for p in SALT_PAN_SHPS: SALT |= poly_mask(p)
print(f"district {ha(INSIDE):.1f} ha | salt-pan mask {ha(SALT & INSIDE):.1f} ha ({len(SALT_PAN_SHPS)} file(s))")

def rd(tag, d):
    with rasterio.open(scene(tag, d)) as s: a = s.read(1).astype(np.float32)
    a[(a < -40) | (a > 5)] = np.nan
    return a

SC = {e[0]: (rd("POST", e[1]), rd("PRE", e[2])) for e in EVENTS}

def detect(post, pre, off=0.0, salt=None):
    v = np.isfinite(post)
    low = (post < threshold_otsu(post[v]) + off) & v
    d = post - pre
    low &= (d < DROP_DB) | ~np.isfinite(d)
    low &= ~(occ >= GSW_MIN); low &= TERRAIN_OK; low &= INSIDE
    if salt is not None: low &= ~salt                      # mask BEFORE the patch-size filter
    lab, n = ndimage.label(low)
    if n:
        sz = ndimage.sum(low, lab, range(1, n + 1))
        low = np.isin(lab, np.where(sz >= MIN_FLOOD_PX)[0] + 1)
    return low

def load_lulc(y):
    with rasterio.open(os.path.join(LULC_DIR, f"LULC_Weija_{y}.tif")) as s: a = s.read(1).astype(np.float32)
    a[a == -9999] = np.nan; a[a == 255] = np.nan
    assert a.shape == SHP, "LULC grid differs from the scene grid"
    return a
a0, a1 = load_lulc(2016), load_lulc(2025)
BOTH = np.isfinite(a0) & np.isfinite(a1)
NEW = (a0 != BUILT) & (a1 == BUILT) & BOTH
CONV = (a0 != BUILT) & (a0 != WATER) & BOTH

# ── 1-3. events, zone, exposure ─────────────────────────────────────────────────────
res, maps = {}, {}
for label, salt in [("unmasked", None), ("masked", SALT)]:
    ms = [detect(*SC[e[0]], 0.0, salt) for e in EVENTS]
    freq = np.sum(ms, axis=0).astype(np.float32); zone = (freq >= RECUR) & BOTH
    nh, ch, ni, ci = ha(NEW), ha(CONV), ha(NEW & zone), ha(CONV & zone)
    res[label] = dict(**{f"event_{e[0]}_ha": round(ha(m), 1) for e, m in zip(EVENTS, ms)},
        zone_ha=round(ha(zone), 1), zone_pct_district=round(100 * ha(zone) / ha(BOTH), 2),
        zone_in_saltpan_ha=round(ha(zone & SALT), 1), new_builtup_ha=round(nh, 1),
        new_builtup_in_zone_ha=round(ni, 1), observed_pct=round(100 * ni / nh, 2),
        convertible_ha=round(ch, 1), convertible_in_zone_ha=round(ci, 1),
        expected_pct=round(100 * ci / ch, 2), observed_over_expected=round((ni / nh) / (ci / ch), 3))
    maps[label] = (ms, freq, zone)
tab = pd.DataFrame(res); print("\n", tab.to_string()); tab.to_csv(os.path.join(OUT_DIR, "events_zone_exposure.csv"))

print("\nCHECK vs earlier pre-mask pipeline (unmasked should be within ~3%; small differences expected):")
for e, t, m in zip(EVENTS, TABLE3, maps["unmasked"][0]): print(f"  {e[0]}  earlier {t:6.1f}  recomputed {ha(m):6.1f}")
print("  earlier pipeline: zone 176.2 ha | ratio 0.11  ->  this run:", res["unmasked"]["zone_ha"], "ha |", res["unmasked"]["observed_over_expected"])

# ── 4. threshold sensitivity ────────────────────────────────────────────────────────
OFFS = [-1.0, -0.5, 0.0, 0.5, 1.0]
sens = {}
for label, salt in [("unmasked", None), ("masked", SALT)]:
    t = pd.DataFrame({e[0]: [ha(detect(*SC[e[0]], o, salt)) for o in OFFS] for e in EVENTS}, index=OFFS).T
    sens[label] = t.round(1)
    pc = (t.sub(t[0.0], axis=0).div(t[0.0], axis=0) * 100).round(1)
    print(f"\nSensitivity ({label}), ha:\n{t.round(1).to_string()}\n% change vs offset 0:\n{pc.to_string()}")
    print("  rank order unchanged at every offset:", all(list(np.argsort(t[o])) == list(np.argsort(t[0.0])) for o in OFFS))
pd.concat(sens, axis=1).to_csv(os.path.join(OUT_DIR, "threshold_sensitivity.csv"))

# ── 5. remaining recurrent-zone patches (is anything else a salt pan?) ──────────────
zone = maps["masked"][2]; lab, n = ndimage.label(zone)
rows = []
for i in range(1, n + 1):
    m = lab == i; a = ha(m)
    if a >= 1.0:
        rr, cc = np.where(m); x, y = TR * (cc.mean() + .5, rr.mean() + .5)
        rows.append(dict(patch=i, area_ha=round(a, 1), lon=round(x, 4), lat=round(y, 4)))
patches = pd.DataFrame(rows).sort_values("area_ha", ascending=False)
print("\nRemaining recurrent-zone patches >= 1 ha (check the largest against imagery):\n", patches.head(15).to_string(index=False))
patches.to_csv(os.path.join(OUT_DIR, "remaining_zone_patches.csv"), index=False)

# ── rasters for Figures 5 and 6 ─────────────────────────────────────────────────────
prof = dict(driver="GTiff", count=1, height=SHP[0], width=SHP[1], crs=CRS, transform=TR, compress="lzw")
for label in ("unmasked", "masked"):
    ms, freq, _ = maps[label]
    for e, m in zip(EVENTS, ms):
        with rasterio.open(os.path.join(OUT_DIR, f"flood_{e[1]}_{label}.tif"), "w", dtype="uint8", nodata=255, **prof) as d:
            d.write(np.where(INSIDE, m.astype("uint8"), 255)[None].astype("uint8"))
    with rasterio.open(os.path.join(OUT_DIR, f"flood_frequency_{label}.tif"), "w", dtype="float32", nodata=-9999.0, **prof) as d:
        d.write(np.where(INSIDE, freq, -9999.0).astype("float32")[None])
with rasterio.open(os.path.join(OUT_DIR, "salt_pan_mask.tif"), "w", dtype="uint8", nodata=255, **prof) as d:
    d.write(SALT.astype("uint8")[None])
print("\nDone. Outputs in", OUT_DIR)
