"""Fig. 1 — experimental design flowchart for the Weija-Gbawe Sentinel-1 study.
Content is taken only from the manuscript and the deposited notebooks.
Output: vector PDF (journal preference for diagrams) + 600 dpi PNG.
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
from matplotlib.lines import Line2D

plt.rcParams.update({
    "font.family": "serif",
    "font.serif": ["Liberation Serif", "DejaVu Serif"],
    "pdf.fonttype": 42, "ps.fonttype": 42,
})

W, H = 7.09, 5.80          # inches = 180 mm wide, full journal page width
fig = plt.figure(figsize=(W, H))
ax = fig.add_axes([0, 0, 1, 1]); ax.set_xlim(0, 100); ax.set_ylim(0, 100); ax.axis("off")

# muted palette; no red/green pairing, no grayscale fills
ST = [("DATA\nCOLLECTION",      "#3C5A82", "#E7EDF5"),
      ("FEATURE\nCONSTRUCTION", "#2E6F6D", "#E2EFEE"),
      ("MEASUREMENT",          "#9A6B1F", "#F6EEDD"),
      ("ANALYSIS",             "#5E4A80", "#ECE7F3"),
      ("OUTPUTS",              "#37474F", "#EBEEF0")]

LAB_X, LAB_W = 1.2, 9.0
X0, X1 = 11.8, 98.8
ROWS = [(85.0, 98.5), (68.5, 81.5), (40.5, 65.0), (19.5, 37.0), (3.5, 16.5)]


def box(x, y, w, h, title, lines, edge, fill, tsize=7.4, bsize=6.5):
    ax.add_patch(FancyBboxPatch((x, y), w, h,
                 boxstyle="round,pad=0,rounding_size=1.1",
                 linewidth=0.8, edgecolor=edge, facecolor=fill, zorder=2))
    ax.text(x + w / 2, y + h - 2.2, title, ha="center", va="top",
            fontsize=tsize, fontweight="bold", color=edge, zorder=3)
    if lines:
        ax.text(x + w / 2, y + h - 5.4, "\n".join(lines), ha="center", va="top",
                fontsize=bsize, color="#1A1A1A", linespacing=1.38, zorder=3)


def stage(i):
    name, edge, fill = ST[i]; y0, y1 = ROWS[i]
    ax.add_patch(FancyBboxPatch((LAB_X, y0), LAB_W, y1 - y0,
                 boxstyle="round,pad=0,rounding_size=1.1",
                 linewidth=0.8, edgecolor=edge, facecolor=edge, zorder=2))
    ax.text(LAB_X + LAB_W / 2, (y0 + y1) / 2, name, ha="center", va="center",
            rotation=90, fontsize=6.6, fontweight="bold", color="white",
            linespacing=1.6, zorder=3)


def spine(i):
    """downward arrow between stage bands"""
    y_from, y_to = ROWS[i][0], ROWS[i + 1][1]
    ax.add_patch(FancyArrowPatch((LAB_X + LAB_W / 2, y_from), (LAB_X + LAB_W / 2, y_to),
                 arrowstyle="-|>", mutation_scale=11, linewidth=1.1,
                 color="#5A6570", shrinkA=1, shrinkB=1, zorder=1))


def arrow(p, q, style="-|>", lw=0.8, color="#5A6570", ls="-"):
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle=style, mutation_scale=9,
                 linewidth=lw, color=color, linestyle=ls,
                 shrinkA=0, shrinkB=0, zorder=1))


for i in range(5): stage(i)
for i in range(4): spine(i)

# ── row 1 · data collection ────────────────────────────────────────────────
e, f = ST[0][1], ST[0][2]; y0, y1 = ROWS[0]; h = y1 - y0
w = (X1 - X0 - 3 * 1.6) / 4
for k, (t, ls) in enumerate([
    ("Sentinel-1 GRD IW", ["VV and VH, 10 m", "Relative orbit 147,", "ascending, 2016–2025"]),
    ("Sentinel-2 L2A",    ["Cloud Score+ masking", "(cs_cdf ≥ 0.60)", "2016–2025"]),
    ("Terrain and water", ["SRTM 30 m; MERIT Hydro;", "HydroSHEDS flow accumulation;", "JRC Global Surface Water"]),
    ("Ancillary",         ["CHIRPS daily rainfall;", "district boundary;", "salt-pan polygon"])]):
    box(X0 + k * (w + 1.6), y0, w, h, t, ls, e, f)

# ── row 2 · feature construction ───────────────────────────────────────────
e, f = ST[1][1], ST[1][2]; y0, y1 = ROWS[1]; h = y1 - y0
w = (X1 - X0 - 2 * 4.4) / 3
xs = [X0 + k * (w + 4.4) for k in range(3)]
for x, (t, ls) in zip(xs, [
    ("Orbit and speckle control", ["Single relative orbit held fixed", "across all years; no speckle", "filter applied at any stage"]),
    ("Composites",                ["Annual mean and standard", "deviation; wet- and dry-season", "means; terrain layers repaired"]),
    ("Annual feature stack",      ["Twelve bands per year:", "5 SAR, 4 spectral indices,", "3 terrain"])]):
    box(x, y0, w, h, t, ls, e, f)
for a, b in zip(xs[:-1], xs[1:]):
    arrow((a + w, y0 + h / 2), (b, y0 + h / 2))

# ── row 3 · measurement ────────────────────────────────────────────────────
e, f = ST[2][1], ST[2][2]; y0, y1 = ROWS[2]; h = y1 - y0
wref, wmain = 22.0, 29.4
xr = X0
xc = X0 + wref + 3.1
xf = xc + wmain + 3.1
box(xr, y0, wref, h, "Reference sample",
    ["Stratified design from a", "first-pass unsupervised map;", "257 photo-interpreted points,", "independent and disjoint;",
     "2016 and 2025 epochs"], e, f)
box(xc, y0, wmain, h, "Land-cover classification",
    ["Random forest (500 trees) and", "XGBoost (400 estimators),", "soft-voting ensemble; SMOTE within",
     "cross-validation folds; GroupKFold", "on 250-pixel spatial blocks;", "5-pixel minimum mapping unit",
     "→ annual maps, four classes"], e, f)
box(xf, y0, wmain, h, "Event flood delineation",
    ["Paired pre- and post-event scenes", "for six documented spillage events;", "Otsu threshold; ≥ 3 dB backscatter",
     "drop; terrain screen; permanent", "water and salt-pan masks;", "patches ≥ 10 pixels",
     "→ six flood extents"], e, f)
arrow((xr + wref, y0 + h * 0.62), (xc, y0 + h * 0.62))

# ── row 4 · analysis ───────────────────────────────────────────────────────
e, f = ST[3][1], ST[3][2]; y0, y1 = ROWS[3]; h = y1 - y0
w = (X1 - X0 - 3 * 1.6) / 4
for k, (t, ls) in enumerate([
    ("Accuracy", ["Overall accuracy, kappa,", "macro-F1, Wilson 95% intervals;", "Olofsson stratified area", "estimator"]),
    ("Feature-set ablation", ["SAR only, optical only and", "combined sets scored on the", "same points; McNemar test"]),
    ("Land-cover change", ["Mann–Kendall and Theil–Sen", "on annual areas (2017 excluded);", "intensity analysis of", "2016–2025 transitions"]),
    ("Flood and exposure", ["Flood frequency; recurrent zone", "(≥ 2 of 6 events); exposure of", "new built-up land; Spearman", "test against rainfall"])]):
    box(X0 + k * (w + 1.6), y0, w, h, t, ls, e, f)

# ── row 5 · outputs ────────────────────────────────────────────────────────
e, f = ST[4][1], ST[4][2]; y0, y1 = ROWS[4]; h = y1 - y0
box(X0, y0, X1 - X0, h, "Reported outputs",
    ["Annual land-cover maps and area estimates  ·  classification accuracy and the measured contribution of SAR features  ·  flood extent for six spillage events",
     "recurrent inundation zone and the exposure of newly built-up land  ·  comparison of Sentinel-1 and Sentinel-2 observation availability"],
    e, f, bsize=6.4)

fig.savefig("Fig1_experimental_design.pdf", format="pdf")
fig.savefig("Fig1_experimental_design.png", dpi=600)
print("written: Fig1_experimental_design.pdf / .png")
