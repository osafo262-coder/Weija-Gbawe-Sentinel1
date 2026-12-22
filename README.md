# Sentinel-1 radar time series for land-cover change and flood mapping, Weija-Gbawe Municipal District, Ghana

Code, data and derived results supporting the manuscript:

> Osafo-Adjei, M., Obeng, K., Mahmud, K., Totimeh, J.-A.A., Akomba, S., Akrofi, Y.O., Nkuah, M.
> *Sentinel-1 Radar Time Series Analysis for Land-Cover Change and Flood Mapping in
> Weija-Gbawe, Ghana.* Prepared for *Journal of Remote Sensing*.

Contact: Michael Osafo-Adjei, Department of Geomatic Engineering, KNUST, Kumasi, Ghana —
osafo262@gmail.com

---

## 1. Layout

```
code/
  gee/          two Earth Engine scripts (run these first)
  notebooks/    14 notebooks numbered in run order
  saltpan_mask_analysis.py       standalone equivalent of notebook 08
  fig2_experimental_design.py    draws Figure 2, the experimental-design flowchart
  reference_point_labeller.html  the tool used to photo-interpret the reference sample
data/
  boundary_and_masks/  salt-pan polygon (shapefile) and its rasterised mask
  reference_sample/    the 257-point validation sample and the training samples
  lulc/                classified land-cover rasters, 2016 and 2025
  flood_rasters/       per-event flood extents, masked and unmasked, plus frequency rasters
  availability/        Sentinel-1/Sentinel-2 observation-availability tables
results/        every derived table behind a figure or table in the paper
figures/
  manuscript/   the six main figures and the two supplementary figures, named Fig<n>_
  diagnostic/   intermediate figures, not published; named step<nn>_ after the
                notebook that writes them
requirements.txt  Python packages the notebooks import
```

Satellite inputs are **not** redistributed here; see §6.

## 2. Run order

Notebooks are numbered in execution order. Run them in sequence.

| # | Notebook | Produces |
|---|---|---|
| — | `code/gee/GEE_WeijaGbawe_Exports_v2.js` | annual SAR/optical/terrain exports to Google Drive |
| — | `code/gee/GEE_CloudAvailability.js` | the observation-availability CSVs |
| 01 | `01_setup_build_feature_stacks.ipynb` | sorts the download, builds 12-band feature stacks |
| 02 | `02_data_integrity_audit.ipynb` | integrity checks; where 2015 was tested and dropped |
| 03 | `03_terrain_feature_repair.ipynb` | corrected terrain features |
| 04 | `04_bootstrap_first_pass_classification.ipynb` | unsupervised first pass |
| 05 | `05_reference_sample_design.ipynb` | Olofsson-compliant reference design |
| 06 | `06_landcover_classification.ipynb` | annual land-cover maps (RF + XGBoost, SMOTE) |
| 07 | `07_event_flood_mapping.ipynb` | per-event flood extents, **unmasked** |
| 08 | `08_saltpan_mask_analysis.ipynb` | **salt-pan-masked extents — the published values** |
| 09 | `09_accuracy_assessment.ipynb` | accuracy assessment, Table 2 |
| 10 | `10_ablation_sar_vs_optical.ipynb` | feature-set ablation, Figure 3, Tables S1–S2 |
| 11 | `11_ablation_enriched_features.ipynb` | enriched-feature test, Tables S3–S4 |
| 12 | `12_trends_intensity_exposure.ipynb` | trends, intensity analysis, exposure |
| 13 | `13_manuscript_figures.ipynb` | the manuscript figures |
| 14 | `14_observation_availability.ipynb` | Figure S2 and Table S6 |

**Steps 07 and 08 must both be run, in that order.** Step 07 produces unmasked extents; step 08
applies the salt-pan mask. The paper reports masked values throughout. Running 07 alone gives
numbers two to four times larger, because the engineered salt pans in the south-east of the
district behave like open water in C-band backscatter.

Notebooks are stored with outputs cleared, so they hold code only. The values in `results/`
are the saved outputs of the runs reported in the paper.

### Original filenames

These notebooks were developed under working names carrying revision letters. They were
renumbered for this archive; the mapping is recorded here so the two can be reconciled.

| Archive name | Working name |
|---|---|
| `01_setup_build_feature_stacks.ipynb` | `NB_SETUP_Place_Data_and_Build_Stacks.ipynb` |
| `02_data_integrity_audit.ipynb` | `NB00_Data_Integrity_Audit.ipynb` |
| `03_terrain_feature_repair.ipynb` | `NB01b_DEM_Fix_and_Stack_Repair.ipynb` |
| `04_bootstrap_first_pass_classification.ipynb` | `NB02a_Bootstrap_First_Pass_Classification.ipynb` |
| `05_reference_sample_design.ipynb` | `NB02b_Reference_Sample_Design.ipynb` |
| `06_landcover_classification.ipynb` | `NB03b_LULC_Classification_v2.ipynb` |
| `07_event_flood_mapping.ipynb` | `NB04b_Event_Flood_Mapping.ipynb` |
| `08_saltpan_mask_analysis.ipynb` | `NB04c_SaltPan_Mask_Analysis.ipynb` |
| `09_accuracy_assessment.ipynb` | `NB05b_Accuracy_Assessment_v2.ipynb` |
| `10_ablation_sar_vs_optical.ipynb` | `NB05c_SAR_vs_Optical_Ablation.ipynb` |
| `11_ablation_enriched_features.ipynb` | `NB05d_Enriched_Feature_Comparison.ipynb` |
| `12_trends_intensity_exposure.ipynb` | `NB06b_Trends_Exposure_Figures.ipynb` |
| `13_manuscript_figures.ipynb` | `NB07b_Manuscript_Figures.ipynb` |
| `14_observation_availability.ipynb` | `NB08_Cloud_Availability.ipynb` |

## 3. Where each published number comes from

| Paper item | File |
|---|---|
| Table 1 (areas, trends) | `results/lulc_annual_areas_corrected.csv`, `results/olofsson_area_2025.csv`, `results/trend_analysis_v2.csv` |
| Table 2 (per-class accuracy) | `results/accuracy_tables_v2.xlsx`, sheet `PerClass_SAR` |
| Table 3 (flood extent per event) | `results/flood_events_v2.csv`; masked extents independently in `results/events_zone_exposure.csv` (see §3.1) |
| Figure 1 | ArcGIS Pro layout; salt-pan layer in `data/boundary_and_masks/` |
| Figure 2 | `code/fig2_experimental_design.py` (no data input; drawn from the documented pipeline) |
| Figure 3 | `results/lulc_annual_areas_corrected.csv`, `data/lulc/` |
| Figure 4 | `results/ablation_tables_v2.xlsx` |
| Figure 5 | `data/flood_rasters/flood_*_masked.tif` |
| Figure 6 | `data/flood_rasters/flood_frequency_masked.tif`, `results/urban_flood_exposure.csv` |
| Exposure ratio (0.20) under *Urban expansion and flood exposure* | `results/urban_flood_exposure.csv` |
| Tables S1–S2 | `results/ablation_tables_v2.xlsx`, sheets `Summary` and `McNemar` |
| Tables S3–S4 | `results/ablation2_tables_v2.xlsx` |
| Table S5 (intensity analysis) | `results/intensity_category.csv`, `results/intensity_transition.csv` |
| Table S6, Figure S2 | `data/availability/` |
| Figure S1 (rainfall) | `results/flood_events_with_rainfall.csv` |
| Threshold sensitivity | `results/flood_threshold_sensitivity.csv` (masked extents with the Otsu threshold used at each offset) and `results/threshold_sensitivity.csv` (the same masked values beside the unmasked ones). The two names are similar; they are written by different steps and are kept as the code produces them. |
| Recurrent-zone composition | `results/remaining_zone_patches.csv`, `results/events_zone_exposure.csv` |

### 3.0 Figure files

Filenames follow the numbering in the manuscript. Figure 2 was added when the
experimental-design flowchart was introduced, so the four figures after it are one higher than
in earlier drafts of this archive.

| File | Manuscript item |
|---|---|
| `figures/manuscript/Fig1_study_area.jpg` | Figure 1, study area |
| `figures/manuscript/Fig2_experimental_design.png` / `.pdf` | Figure 2, experimental design |
| `figures/manuscript/Fig3_landcover_change.png` | Figure 3, land-cover change |
| `figures/manuscript/Fig4_accuracy_sar_performance.png` | Figure 4, accuracy and SAR performance |
| `figures/manuscript/Fig5_flood_events.png` | Figure 5, per-event flood extent |
| `figures/manuscript/Fig6_flood_frequency_exposure.png` | Figure 6, flood frequency and exposure |
| `figures/manuscript/FigS1_rainfall.png` | Figure S1, rainfall |
| `figures/manuscript/FigS2_observation_availability.png` | Figure S2, observation availability |

The PDF of Figure 2 is the vector original, supplied because the journal asks for vector
formats for diagrams at revision.

### 3.1 Provenance of Table 3 and the exposure figures

`results/flood_events_v2.csv` and `results/urban_flood_exposure.csv` hold the **salt-pan-masked**
values published in Table 3 and under *Urban expansion and flood exposure*, despite names that do not say so. Two points matter for
anyone re-running the pipeline:

- **These two files were assembled by hand, not written directly by a notebook.** They combine the
  column layout produced by notebook 07 (`07_event_flood_mapping`, which computes *unmasked*
  extents) with the masked areas computed by notebook 08 (`08_saltpan_mask_analysis`). The `source`
  field inside `urban_flood_exposure.csv` records this as `event-based (NB04b) with salt-pan mask
  (NB04c)`, using the notebooks' working names.
- **The masked values are independently reproducible.** Notebook 08 writes them to
  `results/events_zone_exposure.csv` under its own schema, and the two files agree exactly:
  21.0, 63.6, 79.4, 88.4, 26.8 and 12.5 ha for the six episodes, and 59.6 ha for the recurrent
  inundation zone. `events_zone_exposure.csv` is therefore the primary record; `flood_events_v2.csv`
  is the same numbers in the paper's table layout, with event dates, pre-event dates, Otsu
  thresholds and source attributions carried over from notebook 07.

A fresh end-to-end run reproduces the masked extents in `events_zone_exposure.csv`, not in a file
named `flood_events_v2.csv`. The numbers are the same; only the filename differs.

### 3.2 Naming cautions

- In `accuracy_tables_v2.xlsx`, the sheet labelled **`PerClass_SAR` is the production map**
  (RF + XGBoost on all twelve features, overall accuracy 0.650), not the SAR-only classifier.
  The genuine SAR-only result (0.459) is in `ablation_tables_v2.xlsx`.
- `flood_rasters/flood_*_unmasked.tif` are retained for the sensitivity comparison in Table 3.
  They are **not** the published extents.

## 4. Verification performed on this archive

Every check below was run against the files as deposited, and all passed:

| Check | Result |
|---|---|
| Flood extents per event | 12.5, 21.0, 26.8, 63.6, 79.4, 88.4 ha — matches Table 3 |
| Recurrent zone | 59.6 ha from a 2-of-6 threshold — matches *Urban expansion and flood exposure* |
| New built-up inside zone | 1.9 ha — matches *Urban expansion and flood exposure* |
| Built-up trend | τ = +0.5556, p = 0.0446 — matches Table 1 (2017 excluded) |
| Bare-soil trend | τ = −0.8889 — matches Table 1 |
| Built-up area 2016 → 2025 | 1753.01 → 2554.82 ha (+801.8, +45.7%) — matches Table 1 |
| SAR-only overall accuracy | 0.459144 — matches *Land-cover accuracy and the performance of SAR features* |
| SAR + optical overall accuracy | 0.642023 — matches *Land-cover accuracy and the performance of SAR features* |
| McNemar, SAR + optical vs optical only | p = 0.504 — matches *Land-cover accuracy and the performance of SAR features* |
| Production map overall accuracy | 0.649805 — matches Table 2 |
| Salt-pan polygon area | 658.23 ha geodesic — matches the 658 ha in *Multi-year, event-based flood mapping* |

## 5. Files deliberately excluded

Earlier versions of several files exist in the working project. They would **contradict the
paper** if cited, and are not included:

| Excluded | Why |
|---|---|
| `old_pre_mask/` (whole folder) | pre-mask extents (40.0–320.9 ha) and a 176.2 ha zone; superseded by the masked results |
| `mask unmasked/` (whole folder) | byte-identical duplicate of files already at the top level |
| `figures.zip`, `manuscript.zip`, `mask unmasked.zip` | archives duplicating folders beside them |
| `lulc_annual_areas_v2.csv` | same values as `lulc_annual_areas_corrected.csv`, differing only in a column name |
| `sar_vs_optical_mcnemar.csv` | an early comparison (0.650 vs 0.572, p = 0.011) matching no published value |
| `Fig3_accuracy_separability.png` | superseded accuracy figure; the paper uses `Fig4_accuracy_sar_performance.png` |
| `NB07_Manuscript_Figures.ipynb` | superseded by `NB07b`, which builds the published accuracy figure |
| `NB04c_SaltPan_Mask_Sensitivity.ipynb` | earlier variant of the salt-pan step; its outputs are not the published ones |
| Ghana national GIS layers | third-party licensed data used only for the Figure 1 base map |

If you hold copies of these from an earlier version of the project, discard them.

## 6. Obtaining the satellite inputs

| Dataset | Source |
|---|---|
| Sentinel-1 GRD IW (relative orbit 147, ascending) | Earth Engine `COPERNICUS/S1_GRD` |
| Sentinel-2 L2A + Cloud Score+ | Earth Engine `COPERNICUS/S2_SR_HARMONIZED`, `GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED` |
| SRTM 30 m | Earth Engine `USGS/SRTMGL1_003` |
| JRC Global Surface Water | Earth Engine `JRC/GSW1_4/GlobalSurfaceWater` |
| CHIRPS daily | Earth Engine `UCSB-CHG/CHIRPS/DAILY` |
| MERIT Hydro | https://hydro.iis.u-tokyo.ac.jp/~yamadai/MERIT_Hydro/ |
| HydroSHEDS | https://www.hydrosheds.org/ |

Running the export script requires a Google Earth Engine account and the district boundary
uploaded as an asset; paste its ID into `AOI_ASSET` (section 1 of the script, line 47 — the ID
in the file is the authors' own asset and will not resolve from another account). Run once with
`RUN_EXPORTS = false` and confirm the printed area reads ≈ 59.4 km² before exporting.

`GEE_WeijaGbawe_Exports_v2.js` exports 2015 as well as 2016–2025, deliberately: step 02 tests
2015 and excludes it, and the export is what makes that test reproducible. Six flood episodes
are selected (`use:true`), matching Table 3; `2023_04` is held back. No speckle filter is
applied here or in any notebook — see section 3 of the script for why.

## 7. Licence

Code (`code/`): MIT. Derived data, results and figures: CC BY 4.0. Please cite the manuscript.

Third-party datasets retain their own terms: Copernicus Sentinel data under the Copernicus
open licence, CHIRPS under its own terms, MERIT Hydro CC BY-NC 4.0 / ODbL.

## 8. Known limitations

- Flood extents were not validated against independent reference inundation data. They are
  internally assessed only; `flood_threshold_sensitivity.csv` is the available robustness evidence.
- Low-backscatter detection is insensitive to flooding beneath or between buildings, so the
  urban exposure figures are a lower bound.
- Antecedent-rainfall windows end on the post-event scene date, which lags the documented
  spillage by 0–9 days. See the Figure S1 caption.
- The reference sample was photo-interpreted by a single interpreter; inter-rater reliability
  was not quantified.

The manuscript follows the Journal of Remote Sensing structure, whose headings are not
numbered; subsections are therefore cited by name above rather than by section number.
