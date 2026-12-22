// ═══════════════════════════════════════════════════════════════════════════════
// GEE_WeijaGbawe_Exports_v2.js
// Project   : Sentinel-1 SAR Time Series for LULC Change & Flood Mapping
// Study area: Weija-Gbawe Municipal District, Ghana
// Exported  : 2015–2025. The paper analyses 2016–2025; see START_YEAR below.
//
// ─────────────────────────────────────────────────────────────────────────────
// BEFORE RUNNING (about ten minutes, once)
//
//  STEP A — Upload the district boundary as an Earth Engine asset.
//     Assets tab (left panel) → NEW → Table upload (Shape files) → select ALL of
//     the .shp .shx .dbf .prj .cpg files together. Wait for the ingest task to
//     finish, then paste the asset ID into AOI_ASSET in section 1. The ID in
//     this file is the authors' own and will not resolve from another account.
//
//  STEP B — Run once with RUN_EXPORTS = false and read the printed checks.
//     Confirm the AOI area reads ≈ 59.4 km², and that the per-orbit-per-year
//     table shows relative orbit 147 (ASCENDING) with scenes in every year.
//
//  STEP C — Set RUN_EXPORTS = true, run again, open the Tasks tab and click RUN
//     on each task. Everything lands in one Drive folder (FOLDER, below).
//
// The exports feed the notebooks in code/notebooks/, beginning with
// 01_setup_build_feature_stacks.
// ═══════════════════════════════════════════════════════════════════════════════
// 0. RUN CONTROL
// ═══════════════════════════════════════════════════════════════════════════════
var RUN_EXPORTS = false;      // false = checks only · true = queue the downloads

var START_YEAR  = 2015;       // 2015 is exported deliberately so that step 02 can
var END_YEAR    = 2025;       //   test it. It was tested, and excluded: see
                              //   section 2. The paper analyses 2016–2025.
var FOLDER      = 'WeijaGbawe_v2';
var CRS         = 'EPSG:4326';
var SAR_SCALE   = 10;
var OPT_SCALE   = 10;
var DEM_SCALE   = 30;


// ═══════════════════════════════════════════════════════════════════════════════
// 1. STUDY AREA — uploaded shapefile
//
// Replace AOI_ASSET with your own asset ID (STEP A above). The district covers
// about 59.4 km²; the printed checks below confirm the right polygon loaded.
// ═══════════════════════════════════════════════════════════════════════════════

var AOI_ASSET = 'projects/ee-osafo262/assets/Weija-Gbawe_Municipal';

var AOI;
try {
  AOI = ee.FeatureCollection(AOI_ASSET).geometry();
} catch (e) {
  throw new Error('Could not load AOI_ASSET. Upload the shapefile (STEP A) and ' +
                  'paste its asset ID into AOI_ASSET.');
}

Map.centerObject(AOI, 12);
Map.addLayer(AOI, {color: 'FF0000', fillColor: '00000000'}, 'AOI — Weija-Gbawe');

// Evidence check: area and bounds should match the values in the header above.
var aoiKm2 = ee.Number(AOI.area(1)).divide(1e6);
print('AOI area (km²):', aoiKm2, '  → expect ≈ 59.4');
print('AOI bounds:', AOI.bounds(), '  → lon ≈ -0.378 to -0.271, lat ≈ 5.510 to 5.603');


// ═══════════════════════════════════════════════════════════════════════════════
// 2. SENTINEL-1 ORBIT SELECTION
//
// Different relative orbits view the ground at different incidence angles, which
// shifts backscatter by 1–3 dB. Mixing them across years injects a sensor
// artefact that mimics land-cover change, so one orbit is held fixed throughout.
//
// ON 2015 — Sentinel-1B launched 25 Apr 2016, so 2015 is Sentinel-1A only.
// Fixing the orbit was expected to resolve the 2015 discrepancy. It did not:
// with orbit 147 held constant, step 02 (02_data_integrity_audit) still measured
// 2015 VV at about +1.7 dB above the 2016–2025 mean over a temporally invariant
// open-water target in Weija Reservoir — a shift no physical change in that
// target explains. 2015 is therefore exported here but EXCLUDED from the
// analysis. This is unrelated to the Sentinel-1B anomaly of 23 Dec 2021, which
// the paper also discusses; that event removed scenes from 2022 onward.
// ═══════════════════════════════════════════════════════════════════════════════

var s1_all = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(AOI)
  .filterDate(START_YEAR + '-01-01', (END_YEAR + 1) + '-01-01')
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VH'));

print('── Sentinel-1 orbit evidence ──');
print('Total IW VV+VH scenes:', s1_all.size());
print('Pass histogram:', s1_all.aggregate_histogram('orbitProperties_pass'));
print('Relative-orbit histogram:', s1_all.aggregate_histogram('relativeOrbitNumber_start'));

// Scenes per (orbit, year). Choose the orbit with scenes in EVERY year, not the
// largest total — an orbit missing 2015 or 2016 is useless for a time series.
var orbits = s1_all.aggregate_array('relativeOrbitNumber_start').distinct();
print('Scenes per orbit per year:', orbits.map(function (o) {
  o = ee.Number(o);
  var sub = s1_all.filter(ee.Filter.eq('relativeOrbitNumber_start', o));
  return ee.Dictionary({
    orbit: o,
    pass: sub.first().get('orbitProperties_pass'),
    total: sub.size(),
    per_year: ee.List.sequence(START_YEAR, END_YEAR).map(function (y) {
      y = ee.Number(y);
      return sub.filterDate(ee.Date.fromYMD(y, 1, 1),
                            ee.Date.fromYMD(y.add(1), 1, 1)).size();
    })
  });
}));

var ORBIT = 147;              // relative orbit used throughout the manuscript
var PASS  = 'ASCENDING';      // pass direction of orbit 147 over Weija-Gbawe

if (RUN_EXPORTS && (ORBIT === null || PASS === null)) {
  throw new Error('ORBIT and PASS are not set. Run with RUN_EXPORTS=false, read ' +
                  'the "Scenes per orbit per year" table, then set them.');
}

var s1_fixed = (ORBIT === null) ? s1_all : s1_all
  .filter(ee.Filter.eq('relativeOrbitNumber_start', ORBIT))
  .filter(ee.Filter.eq('orbitProperties_pass', PASS));

if (ORBIT !== null) {
  print('── Fixed-orbit collection ──');
  print('Scenes on orbit ' + ORBIT + ' (' + PASS + '):', s1_fixed.size());
  print('Incidence-angle spread (should be a few degrees, not tens):',
        s1_fixed.select('angle').mean().reduceRegion({
          reducer: ee.Reducer.minMax(), geometry: AOI, scale: 100,
          maxPixels: 1e9, bestEffort: true}));
  print('Acquisition dates (for flood-event matching, section 6):',
        s1_fixed.aggregate_array('system:time_start')
                .map(function (t) { return ee.Date(t).format('YYYY-MM-dd'); }));
}


// ═══════════════════════════════════════════════════════════════════════════════
// 3. SPECKLE FILTERING — OFF, here and everywhere downstream
//
// No speckle filter is applied anywhere in this pipeline. That is a design
// choice, not an omission. Speckle is handled by:
//   • the annual mean and standard-deviation composites, which average roughly
//     30–60 scenes per year and so suppress speckle multi-temporally;
//   • a five-pixel minimum mapping unit sieve on the classification (step 06);
//   • a minimum patch size of ten pixels on flood detections (step 07).
// Explicit filtering on top of these would smooth away the texture that
// separates low-rise built-up from dry bare soil.
//
// The leeFilter below is kept so the alternative can be tested. It runs in
// LINEAR POWER, because speckle is multiplicative in power and additive in dB,
// and GRD in Earth Engine is already dB. Enabling it changes the input to every
// downstream step, so results will no longer match the published ones.
// ═══════════════════════════════════════════════════════════════════════════════

var SPECKLE_FILTER = false;
var LEE_WINDOW = 5;      // pixels
var ENL        = 4.4;    // equivalent number of looks, S1 IW GRD

function leeFilter(imgDb) {
  var lin  = ee.Image(10).pow(imgDb.divide(10));
  var k    = ee.Kernel.square(LEE_WINDOW, 'pixels');
  var mean = lin.reduceNeighborhood(ee.Reducer.mean(),     k).rename(lin.bandNames());
  var vari = lin.reduceNeighborhood(ee.Reducer.variance(), k).rename(lin.bandNames());
  var Cu2  = ee.Image(1.0 / ENL);
  var Ci2  = vari.divide(mean.pow(2).max(1e-10));
  var W    = ee.Image(1).subtract(Cu2.divide(Ci2.max(1e-10))).clamp(0, 1);
  var out  = mean.add(W.multiply(lin.subtract(mean)));
  return out.max(1e-10).log10().multiply(10).rename(imgDb.bandNames());
}
function maskSAR(img) {
  var vv = img.select('VV'), vh = img.select('VH');
  return img.updateMask(vv.gt(-40).and(vv.lt(5)).and(vh.gt(-40)).and(vh.lt(5)));
}
function prepS1(img) {
  var out = maskSAR(img).select(['VV', 'VH']);
  if (SPECKLE_FILTER) out = leeFilter(out);
  return out.copyProperties(img, ['system:time_start', 'relativeOrbitNumber_start']);
}
var s1_prep = s1_fixed.map(prepS1);


// ═══════════════════════════════════════════════════════════════════════════════
// 4. EXPORT HELPER
// `folder` is a single Drive folder NAME (not a path) — products are told apart
// by their filenames, each carrying a _yr#### token so a glob cannot collide.
// ═══════════════════════════════════════════════════════════════════════════════

var queued = 0;
function exportImg(img, desc, scale) {
  if (!RUN_EXPORTS) { print('would export:', desc); return; }
  Export.image.toDrive({
    image: img.toFloat(), description: desc, folder: FOLDER,
    fileNamePrefix: desc, region: AOI, scale: scale, crs: CRS,
    maxPixels: 1e13, fileFormat: 'GeoTIFF'
  });
  queued += 1;
}


// ═══════════════════════════════════════════════════════════════════════════════
// 5. ANNUAL AND SEASONAL SAR COMPOSITES
// Southern Ghana: major rains Apr–Jul, minor Sep–Nov.
// ═══════════════════════════════════════════════════════════════════════════════

for (var yr = START_YEAR; yr <= END_YEAR; yr++) {
  var yc = s1_prep.filterDate(ee.Date.fromYMD(yr, 1, 1), ee.Date.fromYMD(yr + 1, 1, 1));
  exportImg(yc.mean().clip(AOI),                                    'S1_AnnualMean_yr'   + yr, SAR_SCALE);
  exportImg(yc.reduce(ee.Reducer.stdDev()).rename(['VV','VH']).clip(AOI), 'S1_AnnualStdDev_yr' + yr, SAR_SCALE);
  exportImg(s1_prep.filterDate(ee.Date.fromYMD(yr,4,1), ee.Date.fromYMD(yr,8,1)).mean().clip(AOI),
            'S1_WetSeasonMean_yr' + yr, SAR_SCALE);
  exportImg(s1_prep.filterDate(ee.Date.fromYMD(yr,12,1), ee.Date.fromYMD(yr+1,3,1)).mean().clip(AOI),
            'S1_DrySeasonMean_yr' + yr, SAR_SCALE);
}
// (No annual-MIN composite: a per-pixel minimum over ~30 speckled scenes returns
//  the noise floor, not the wettest state. Use per-date scenes for floods.)


// ═══════════════════════════════════════════════════════════════════════════════
// 6. PER-DATE SCENES FOR EVENT-BASED FLOOD MAPPING
//
// Objective 2 needs individual acquisitions bracketing documented floods; annual
// composites cannot resolve an event lasting hours to days.
//
//   FLOOD_EVENTS below holds the DOCUMENTED spillage dates (the day Ghana Water
//   opened the gates), each with its source. Those are verified facts.
//   The script does NOT assume a satellite pass on those days. Instead, for each
//   event it QUERIES the catalogue and picks:
//     • post = the FIRST real S1 acquisition on/after the spill date
//     • pre  = the LAST real S1 acquisition in a dry window 10-35 days before
//   It exports only scenes that actually exist, and it PRINTS the exact pass
//   date it found for each, so every exported file is traceable to a real
//   acquisition.
//
// Documented Weija Dam spillage events, 2015-2025 (verified — see event list doc).
// `use:true` selects an event for export. Six are selected, matching Table 3 of
// the paper. 2023_04 is held at false: a GWCL warning was issued, but downstream
// inundation is not corroborated. Nothing here is a satellite date.
var FLOOD_EVENTS = [
  {id: '2017_07', spill: '2017-07-10', use: true,
   note: '10 Jul 2017, flood emergency declared; Weija and Tetegu inundated (IFRC EPoA MDRGH014; ReliefWeb FL-2017-000095-GHA)'},
  {id: '2020_10', spill: '2020-10-11', use: true,
   note: '11 Oct 2020, 46.8->48.4 ft (Citinewsroom; Asare et al. 2024 Jambaa)'},
  {id: '2021_03', spill: '2021-03-30', use: true,
   note: '30 Mar 2021, 46.2->48.1 ft (Angel Online; YEN)'},
  {id: '2022_10', spill: '2022-10-03', use: true,
   note: 'early Oct 2022, ~1000 houses flooded (FloodList; Xinhua; Ghanaian Times)'},
  {id: '2023_04', spill: '2023-04-28', use: false,
   note: '28 Apr 2023 GWCL warning (confirm inundation before use)'},
  {id: '2024_03', spill: '2024-03-07', use: true,
   note: '7 Mar 2024 NADMO/GWCL notice'},
  {id: '2025_05', spill: '2025-05-23', use: true,
   note: '~23 May 2025 GWL spill (late in window)'}
];

// Search windows (days). Post: how long after the spill to accept a scene.
// Pre: a dry reference window before the spill.
var POST_WINDOW_DAYS = 24;   // ~2 S1A revisits, so a scene almost always exists
var PRE_MIN_DAYS = 10, PRE_MAX_DAYS = 35;

function firstSceneOnOrAfter(dateStr, maxDays) {
  var d0 = ee.Date(dateStr);
  var col = s1_prep.filterDate(d0, d0.advance(maxDays, 'day'))
                   .sort('system:time_start');            // earliest first
  return col;
}
function lastSceneBefore(dateStr, minDays, maxDays) {
  var d0 = ee.Date(dateStr);
  var col = s1_prep.filterDate(d0.advance(-maxDays, 'day'), d0.advance(-minDays, 'day'))
                   .sort('system:time_start', false);     // latest first
  return col;
}

FLOOD_EVENTS.forEach(function (ev) {
  if (!ev.use) return;

  var postCol = firstSceneOnOrAfter(ev.spill, POST_WINDOW_DAYS);
  var preCol  = lastSceneBefore(ev.spill, PRE_MIN_DAYS, PRE_MAX_DAYS);

  // Report what the catalogue actually contains for this event.
  print('── Flood event ' + ev.id + ' (spill ' + ev.spill + ') ──');
  print('   ' + ev.note);
  print('   post-event scenes in +0..' + POST_WINDOW_DAYS + 'd:', postCol.size(),
        postCol.aggregate_array('system:time_start')
               .map(function (t){ return ee.Date(t).format('YYYY-MM-dd'); }));
  print('   pre-event scenes in -' + PRE_MAX_DAYS + '..-' + PRE_MIN_DAYS + 'd:', preCol.size(),
        preCol.aggregate_array('system:time_start')
              .map(function (t){ return ee.Date(t).format('YYYY-MM-dd'); }));

  // Export the chosen scenes, tagged with their REAL acquisition date.
  var post = ee.Image(postCol.first());
  var pre  = ee.Image(preCol.first());

  if (RUN_EXPORTS) {
    // Guard: skip cleanly if the catalogue has no scene in a window.
    var postN = postCol.size(), preN = preCol.size();
    postN.evaluate(function (n) {
      if (n > 0) {
        var dstr = ee.Date(post.get('system:time_start')).format('YYYYMMdd').getInfo();
        exportImg(post.clip(AOI), 'S1_flood_' + ev.id + '_POST_' + dstr, SAR_SCALE);
      } else {
        print('   [!] ' + ev.id + ': NO post-event scene within ' + POST_WINDOW_DAYS +
              ' days — widen POST_WINDOW_DAYS or check the orbit covers this date.');
      }
    });
    preN.evaluate(function (n) {
      if (n > 0) {
        var dstr = ee.Date(pre.get('system:time_start')).format('YYYYMMdd').getInfo();
        exportImg(pre.clip(AOI), 'S1_flood_' + ev.id + '_PRE_' + dstr, SAR_SCALE);
      } else {
        print('   [!] ' + ev.id + ': NO pre-event scene in the dry window.');
      }
    });
  } else {
    print('   (diagnostic pass — set RUN_EXPORTS=true to export the POST and PRE scenes above)');
  }
});

var nFlood = FLOOD_EVENTS.filter(function (e){ return e.use; }).length;
if (nFlood === 0) print('No flood events selected (all use:false) — section 6 exports nothing.');


// ═══════════════════════════════════════════════════════════════════════════════
// 7. SENTINEL-2 OPTICAL — Cloud Score+ masking
// QA60 is not reliably populated for processing baseline 04.00+, so QA60 masking
// silently passes cloud through on recent years. Cloud Score+ is used instead;
// both are printed side by side to see the difference in the data.
// ═══════════════════════════════════════════════════════════════════════════════

var S2  = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED');
var CSP = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
var CS_BAND = 'cs_cdf', CS_THRESH = 0.60;

function maskS2_csp(img) {
  return img.updateMask(img.select(CS_BAND).gte(CS_THRESH))
            .divide(10000).copyProperties(img, ['system:time_start']);
}

print('── Sentinel-2 availability (valid-pixel fraction; the empirical case for SAR) ──');
print(ee.List.sequence(START_YEAR, END_YEAR).map(function (y) {
  y = ee.Number(y);
  var d0 = ee.Date.fromYMD(y,1,1), d1 = ee.Date.fromYMD(y.add(1),1,1);
  var raw = S2.filterBounds(AOI).filterDate(d0, d1);
  var lnk = raw.linkCollection(CSP, [CS_BAND]);
  var validFrac = lnk.map(maskS2_csp).select('B4').count().clip(AOI)
                     .divide(ee.Number(raw.size()).max(1))
                     .reduceRegion({reducer: ee.Reducer.mean(), geometry: AOI,
                                    scale: 100, maxPixels: 1e9, bestEffort: true}).get('B4');
  return ee.Dictionary({year: y, s2_scenes: raw.size(),
                        s1_scenes: s1_fixed.filterDate(d0, d1).size(),
                        valid_frac_after_cloudmask: validFrac});
}));

for (var yr2 = START_YEAR; yr2 <= END_YEAR; yr2++) {
  var s2y = S2.filterBounds(AOI)
              .filterDate(ee.Date.fromYMD(yr2,1,1), ee.Date.fromYMD(yr2+1,1,1))
              .linkCollection(CSP, [CS_BAND]).map(maskS2_csp);
  exportImg(s2y.median().select(['B2','B3','B4','B8','B11','B12']).clip(AOI),
            'S2_Median_yr' + yr2, OPT_SCALE);
}


// ═══════════════════════════════════════════════════════════════════════════════
// 8. TERRAIN — 5 bands, matching existing SRTM_DEM_Terrain_5bands.tif
// elevation, slope, aspect, hillshade, TWI. TWI is computed from MERIT Hydro
// upstream area (Yamazaki et al. 2019) so its scale roughly matches slope.
// ═══════════════════════════════════════════════════════════════════════════════

var srtm  = ee.Image('USGS/SRTMGL1_003');
var merit = ee.Image('MERIT/Hydro/v1_0_1');
print('MERIT Hydro bands:', merit.bandNames());

var slopeDeg = ee.Terrain.slope(srtm);
var slopeRad = slopeDeg.multiply(Math.PI / 180);
var upa_m2   = merit.select('upa').multiply(1e6);
var twi      = upa_m2.divide(30).divide(slopeRad.tan().max(0.001)).max(1).log().rename('TWI');

var terrain = srtm.rename('elevation')
  .addBands(slopeDeg.rename('slope'))
  .addBands(ee.Terrain.aspect(srtm).rename('aspect'))
  .addBands(ee.Terrain.hillshade(srtm).rename('hillshade'))
  .addBands(twi).clip(AOI);

print('Terrain stats (elevation should peak well under 400 m):',
      terrain.reduceRegion({reducer: ee.Reducer.minMax(), geometry: AOI,
                            scale: DEM_SCALE, maxPixels: 1e9, bestEffort: true}));
exportImg(terrain, 'SRTM_DEM_Terrain_5bands', DEM_SCALE);

// Hydrology at a fitting resolution. 'hnd' = height above nearest drainage, the
// standard HAND layer for flood plausibility (better than a slope proxy).
exportImg(merit.select(['upa','hnd','elv']).rename(['flow_acc_km2','HAND_m','merit_elev']).clip(AOI),
          'MERIT_Hydro_upa_hand', 90);


// ═══════════════════════════════════════════════════════════════════════════════
// 9. PERMANENT WATER, RAINFALL, AOI
// ═══════════════════════════════════════════════════════════════════════════════

exportImg(ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('occurrence').clip(AOI),
          'JRC_GSW_occurrence', 30);

var chirps = ee.ImageCollection('UCSB-CHG/CHIRPS/DAILY')
  .filterDate(START_YEAR + '-01-01', (END_YEAR + 1) + '-01-01')
  .map(function (img) {
    var m = img.reduceRegion({reducer: ee.Reducer.mean(), geometry: AOI,
                              scale: 5566, maxPixels: 1e9, bestEffort: true});
    return ee.Feature(null, {date: img.date().format('YYYY-MM-dd'), precip_mm: m.get('precipitation')});
  });
if (RUN_EXPORTS) {
  Export.table.toDrive({collection: ee.FeatureCollection(chirps),
    description: 'CHIRPS_daily_WeijaGbawe', folder: FOLDER,
    fileFormat: 'CSV', selectors: ['date','precip_mm']});
  queued += 1;
} else { print('would export: CHIRPS_daily_WeijaGbawe'); }

// Re-export the AOI so the Python side clips to exactly what GEE used.
if (RUN_EXPORTS) {
  Export.table.toDrive({
    collection: ee.FeatureCollection([ee.Feature(AOI, {name: 'Weija-Gbawe'})]),
    description: 'weija_gbawe_district', folder: FOLDER, fileFormat: 'SHP'});
  queued += 1;
} else { print('would export: weija_gbawe_district (SHP)'); }


// ═══════════════════════════════════════════════════════════════════════════════
// 10. PREVIEW + SUMMARY
// ═══════════════════════════════════════════════════════════════════════════════

if (ORBIT !== null) {
  Map.addLayer(s1_prep.filterDate('2022-01-01','2023-01-01').mean().select('VV'),
               {min:-25, max:0, palette:['black','white']}, 'VV 2022 mean');
}
Map.addLayer(terrain.select('elevation'),
             {min:0, max:120, palette:['#2c7bb6','#ffffbf','#d7191c']}, 'Elevation', false);

print('═══════════════════════════════════════════════════════');
if (!RUN_EXPORTS) {
  print('CHECK PASS — nothing queued.');
  print('1) confirm AOI area ≈ 59.4 km²');
  print('2) set ORBIT + PASS from the per-orbit-per-year table (need every year)');
  print('3) flood events: 6 selected (2017/2020/2021/2022/2024/2025), 2023 held back;');
  print('   the script auto-finds the real pre/post S1 scenes — check the printed dates');
  print('then set RUN_EXPORTS = true and run again.');
} else {
  print('Queued ' + queued + ' tasks — open Tasks and click RUN on each.');
  print('All outputs land in one Drive folder: ' + FOLDER);
}
print('═══════════════════════════════════════════════════════');



