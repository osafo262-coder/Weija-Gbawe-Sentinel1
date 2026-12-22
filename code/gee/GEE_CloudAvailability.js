// ═══════════════════════════════════════════════════════════════════════════
// Cloud availability: Sentinel-2 (optical) vs Sentinel-1 (SAR) over Weija-Gbawe
// Question: how often, and how soon after a spillage, could each sensor actually observe the district?
//
// Run in the GEE Code Editor, then press RUN on the three tasks in the Tasks tab.
// Outputs (Drive folder WeijaGbawe_v2):
//   S2_scene_usable_fraction.csv   one row per Sentinel-2 scene: fraction of the district that is clear AND covered
//   S1_scene_list.csv              one row per Sentinel-1 IW scene (date, pass, relative orbit)
//   S2_monthly_any_clear.csv       per month: share of the district with >= 1 clear Sentinel-2 observation
// Put the three CSVs in  <PROJECT_ROOT>\data\availability\  and run step 14,
// 14_observation_availability.ipynb, which builds Table S6 and Figure S2.
// ═══════════════════════════════════════════════════════════════════════════

// ── Area of interest ───────────────────────────────────────────────────────
// Default: the bounding box used throughout the thesis. For exact district statistics, upload the district
// shapefile as an asset (Assets > New > Shape files) and use the second line instead.
var AOI = ee.Geometry.Rectangle([-0.378011, 5.510446, -0.271201, 5.603421]);
// var AOI = ee.FeatureCollection('projects/ee-osafo262/assets/Weija-Gbawe_Municipal').geometry();
// (that is the authors' own asset and will not resolve from another account; upload the district
//  shapefile yourself and substitute its ID. The bounding box above is what produced the published
//  availability figures, so leave it active to reproduce them.)

var START = '2016-01-01', END = '2026-01-01';     // study period
var CS_MIN = 0.60;                                  // Cloud Score+ cs_cdf threshold (same as the manuscript)
var FOLDER = 'WeijaGbawe_v2';
Map.centerObject(AOI, 11); Map.addLayer(AOI, {color: 'red'}, 'AOI', true, 0.4);

// ── Sentinel-2 L2A with Cloud Score+ ───────────────────────────────────────
var csPlus = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED');
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(AOI).filterDate(START, END)
  .linkCollection(csPlus, ['cs_cdf']);

// "usable" = pixel is inside the scene footprint AND cs_cdf >= CS_MIN; averaged over the AOI.
// Pixels outside the footprint count as not usable, so a scene covering half the district cannot score above 0.5.
function usableMask(img) {
  return img.select('cs_cdf').gte(CS_MIN).and(img.select('B8').mask()).unmask(0).rename('usable');
}
var s2Table = ee.FeatureCollection(s2.map(function (img) {
  var frac = usableMask(img).reduceRegion({
    reducer: ee.Reducer.mean(), geometry: AOI, scale: 60, maxPixels: 1e9, bestEffort: true
  }).get('usable');
  return ee.Feature(null, {
    date: img.date().format('YYYY-MM-dd'),
    t: img.get('system:time_start'),
    tile: img.get('MGRS_TILE'),
    spacecraft: img.get('SPACECRAFT_NAME'),
    usable_frac: frac,
    cloudy_pct_meta: img.get('CLOUDY_PIXEL_PERCENTAGE')
  });
}));

// ── Sentinel-1 scene list ──────────────────────────────────────────────────
var s1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(AOI).filterDate(START, END)
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'));
var s1Table = ee.FeatureCollection(s1.map(function (img) {
  return ee.Feature(null, {
    date: img.date().format('YYYY-MM-dd'),
    t: img.get('system:time_start'),
    pass: img.get('orbitProperties_pass'),
    rel_orbit: img.get('relativeOrbitNumber_start'),
    platform: img.get('platform_number')
  });
}));

// ── Monthly: share of the district with at least one clear observation ─────
var monthly = ee.FeatureCollection(ee.List.sequence(0, 119).map(function (m) {
  var start = ee.Date(START).advance(m, 'month'), end = start.advance(1, 'month');
  var coll = s2.filterDate(start, end), n = coll.size();
  var cover = ee.Number(ee.Algorithms.If(n.gt(0),
    coll.map(usableMaskSimple).max()
        .reduceRegion({reducer: ee.Reducer.mean(), geometry: AOI, scale: 60, maxPixels: 1e9, bestEffort: true}).get('c'),
    0));
  return ee.Feature(null, {month: start.format('YYYY-MM'), year: start.get('year'), mon: start.get('month'),
                           n_s2_scenes: n, any_clear_frac: cover});
}));
function usableMaskSimple(img) {                    // clear in this scene (footprint handled by unmask)
  return img.select('cs_cdf').gte(CS_MIN).unmask(0).rename('c');
}

// ── Sanity checks (print before exporting) ─────────────────────────────────
print('Sentinel-2 scenes intersecting the AOI, 2016-2025:', s2.size());
print('Sentinel-1 IW scenes, all orbits:', s1.size());
print('Sentinel-1 orbit 147 ASCENDING (the orbit used in the thesis):',
      s1.filter(ee.Filter.eq('relativeOrbitNumber_start', 147)).filter(ee.Filter.eq('orbitProperties_pass', 'ASCENDING')).size());
print('  -> the thesis archive has 443 such scenes for 2016-2025 (462 for 2015-2025); a count within a few scenes of 443 is expected.');
print('First 5 Sentinel-2 rows (usable_frac should be between 0 and 1):', s2Table.limit(5));

// ── Exports ────────────────────────────────────────────────────────────────
Export.table.toDrive({collection: s2Table, description: 'S2_scene_usable_fraction', folder: FOLDER, fileFormat: 'CSV',
  selectors: ['date', 't', 'tile', 'spacecraft', 'usable_frac', 'cloudy_pct_meta']});
Export.table.toDrive({collection: s1Table, description: 'S1_scene_list', folder: FOLDER, fileFormat: 'CSV',
  selectors: ['date', 't', 'pass', 'rel_orbit', 'platform']});
Export.table.toDrive({collection: monthly, description: 'S2_monthly_any_clear', folder: FOLDER, fileFormat: 'CSV',
  selectors: ['month', 'year', 'mon', 'n_s2_scenes', 'any_clear_frac']});
