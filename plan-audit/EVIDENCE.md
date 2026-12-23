# Levy House — Evidence Register (`lanai-at-velzyland`)

Project: **The Lanai at Velzyland** (Joe Lancor Architecture · Pupukea, North Shore Oahu)  
Live Repo: `C-00974/lanai-at-velzyland` · Live App: https://c-00974.github.io/lanai-at-velzyland/

## Authority Hierarchy

When sources disagree, decisions follow this strict ranking:

1. **Tier 1 — Dated Site Photograph** (highest authority: what was physically built on site, e.g. `IMG_0919.jpeg` Jan 21, 2025, `IMG_1354.jpeg` Jan 18, 2026, `IMG_5452.jpeg`, drone `roofs.jpg`, `poolwork.jpg`)
2. **Tier 2 — Revised Permit Sheet** (`LevyRes_PermitRevisions_2024.07.12.pdf` & Permit Set `04/20/24`: `A001`–`A028`)
3. **Tier 3 — Architectural Rendering** (Joe Lancor pre-build renderings: `entry4.jpg`, `1.4.jpg`, `2.4.jpg`, `Levy_Stairs_View1..4_c1.jpg`, `Levy_view2_c3-3.jpg`)
4. **Tier 4 — Working Assumption** (logged explicitly in `OPEN-ITEMS.csv` until Chris/Joe confirm)

---

## Verified & Settled Corrections (Rounds 26–28)

| Item | Verified Decision | Primary Evidence | Shipped Commit |
|------|-------------------|------------------|----------------|
| **Oceanfront Line A.1 Columns** | Exactly **2 columns** on line `A.1` at **Grids 6 & 8** (no columns at Grids 5 or 7; clear corner at Living NW). | `A003`, `A007`, `A020`, `IMG_0919.jpeg` (Jan 21, 2025), `IMG_1354.jpeg` (Jan 18, 2026), `1.4.jpg` | `c8bb78f` (Round 27) |
| **75'-0" Multi-Arm Infinity Pool & Lower Terrace** | Full `A003` geometry: Main Basin + 11'-6" East Arm + 11'-0" South Arm + raised `+22.5'` NW waterfall basin + flush `+21.8'` east spa + planted angled pocket; honed-coral Lower Terrace (`+20.67'`) with two 12" teak steps down (`DN`) from Main Deck. | `A003`, `A002`, `A001`, `poolwork.jpg`, `IMG_0919.jpeg` | `c8bb78f` (Round 27) |
| **Entry Approach & Pivot Opening** | **10 open-riser honey-teak treads** + `+17.5'` horizontal wood bridge spanning wet-basalt cascade stream + **4 Cut Basalt Walk Stones** to motor court; widened `~86" × 98"` (`2.18 × 2.49 m`) entry pivot opening. | `A003`, `2/A010`, `6/A017`, `A009`, `A020` | `c8bb78f` (Round 27) |
| **True North Solar Azimuth** | Surveyed True North is **27.8° off +X toward the sea** (ocean ~298° WNW) at Pupukea `21.65° N`, aligning midday trade-wind light and ocean sunsets accurately over Velzyland. | `A001` Site Plan north arrow | `c8bb78f` (Round 27) |
| **Kitchen 18 Layout & Cooktop** | Flush double-sided curly-koa dining bar (storage both sides, no stools, no pendants), **36" induction cooktop + pop-up stainless rear downdraft** (no overhead hood, no upper wall cabinets), full-height curly-koa east niche tower & solid wood bar canopy. | `A003`, `A007`, `7/A011`, `12/A012` (elev D), `IMG_5452.jpeg` | `b65d856` (Round 26) |
| **Interior Ceilings** | Smooth white gypsum ceilings at **9'-10"** (Main), **8'-10"** (Guest Wing), **8'-0"** (Upper); **OPEN TO STRUCTURE** cedar T&G / Douglas-fir glulam preserved strictly in Living 22, Stair 23, Study 26, and exterior soffits. | `A007`, `A011`, `A013`, `A014` | `b65d856` (Round 26) |
| **Y-Staircase Stringers** | **Three** curved laminated `10×10` timber stringers (23 treads per `Levy-Stair-Trace.json`) with three mezzanine knife-plate steel gussets. | `A028` Detail 4, `A003`, `A004`, `Levy-Stair-Trace.json` | `b65d856` (Round 26) |
| **Exterior Spiral Stair** | **18 risers at 7.00"** (`126.0"` total rise) in matte dark steel with radial wedge pans, continuous helical outer stringer/handrail, and thin vertical balusters. | `4/A010`, `IMG_1354.jpeg` (Jan 18, 2026) | `b65d856` (Round 26) |
| **Compare Overlay & Automated QA** | Photo/rendering Compare Overlay (Wipe / Fade / Tap-to-Flip across 8 matched cameras) + automated `0.5 mm` z-fighting flicker, walkability, and raycast door-clearance suite (`npm run qa`). | Pack 002 matched cameras + `scripts/qa-check.mjs` | Round 28 |

---

## Contested Items Flagged for Chris / Joe

See `plan-audit/OPEN-ITEMS.csv` for full tracking. Summary of the 5 active items:

1. **OI-01 — East Spa Footprint & Rim Elevation**: `A003` tags a flush `+21.8'` east spa inside the east pool arm, whereas early renderings (`1.4.jpg` / `lawn.jpg`) show a continuous pool rim without a raised spa divider. *Current default*: Flush `+21.8'` east spa per revised `A003`.
2. **OI-02 — Living 22 Sea-Side Deck Depth**: `A003` scales the upper teak deck to `z = -9.60 m` before stepping down two 12" risers to the `+20.67'` Lower Terrace, while `IMG_0919.jpeg` perspective appears slightly deeper on the west end. *Current default*: Permit `A003` dimensions (`z = -9.60 m` deck edge, `z = -10.21 m` terrace).
3. **OI-03 — Kitchen 18 East Wall Cabinetry vs. Sink/Ref**: `A003` shows the east wall niche with refrigerator + tall pantry tower and prep sink on the island, while `12/A012` elevations show subtle variations in upper niche reveal depth. *Current default*: Full-height curly-koa east niche tower + island workstation sink per `A003` & `IMG_5452.jpeg`.
4. **OI-04 — Entry Pivot Door Glazing & Pivot Geometry**: `A003`/`A020` list a ~86" × 98" (`D20 54"` + `D21 30"` sidelite) opening, whereas `Levy_Stairs_View` / `stair_entry_door_glass.jpg` renders a single wide center-pivot horizontal-mullion glazed wood leaf. *Current default*: `2.18 × 2.49 m` opening with 6-bar horizontal-mullion koa/glass center-pivot leaf.
5. **OI-05 — Y-Stair Guardrail Glass Inset (4" Inside vs. Flush)**: `A028` Detail 4 notes guardrail glass set 4" inside tread ends, while Joe's stair renderings (`Levy_Stairs_View1..4_c1.jpg`) depict curved Starphire glass mounted near-flush along the outer tread edge. *Current default*: Smooth curved Starphire glass hugging outer tread profile (pending Joe/Chris preference).
