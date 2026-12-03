# Elevation coverage (12-03)

## Wood River Valley (Ketchum to Bellevue, the game's open-world box + 500 m)
100% USGS 3DEP 1 m lidar, no fallback: 20.9 x 32.1 km, 1549-3033 m, 7 LODs, 434 MB of 16-bit PNG tiles
(ID_SouthernID_2018_D19 66%, ID_SouthernGaps_D23 34%, ID_2023BlaineCaribou_C25 a sliver).
Build: `python3 tools/resorts/terrain_3dep.py wood-river-valley --box 43.445 43.72 -114.47 -114.235 --state ID` (22 min in the cloud).

## Western US, 215 operating downhill areas (`python3 tools/resorts/coverage_west.py`, tile level)
| | Areas |
|---|---|
| 1 m lidar DEM over the whole area | 189 |
| 1 m over part of it | 3 (Red Lodge MT, Hoodoo OR, Willamette Pass OR) |
| No 1 m DEM product (10 m fallback today) | 23: all 15 in Alaska; Oregon's Mt Hood areas (Meadows, Timberline, Skibowl, Cooper Spur), Mt Bachelor, 1 more OR; Hurricane Ridge WA; Cottonwood Butte ID |

By state (full 1 m / areas): AZ 3/3, CA 33/33, CO 43/43, NM 10/10, NV 6/6, UT 21/21, WY 13/13, WA 18/19, ID 22/23, MT 14/15, OR 6/14, AK 0/15.
The gaps aren't hopeless: Oregon's state lidar (DOGAMI) and USGS raw point clouds (LPC: Mat-Su 2019, Juneau 2021, Fairbanks 2017) cover some
of them and can be gridded to 1 m ourselves; Alaska everywhere else has 3DEP 5 m IfSAR. Tile level means a 1 m project touches every
10 km tile; terrain_3dep.py measures the real pixel coverage when it builds a resort.

## World (free data, to confirm per country when the pipeline gets there)
| Region | Best free elevation |
|---|---|
| Switzerland | swissALTI3D 0.5 m, whole country |
| France | IGN RGE ALTI 1 m, whole country (LiDAR HD rolling out) |
| Austria | state lidar 1 m (Tirol, Salzburg, Vorarlberg, ...), 10 m national |
| Italy | regional lidar 0.5-2 m (South Tyrol, Trentino, Aosta), 10 m national |
| Germany (Bavaria) | DGM1 1 m |
| Slovenia | 1 m lidar, whole country |
| Norway / Sweden / Finland | 1 m / 1 m / 2 m lidar, national |
| Spain, Andorra | PNOA lidar 2-5 m (Spain) |
| Canada | HRDEM 1-2 m lidar in patches (BC fairly good), 20-30 m elsewhere |
| Japan | GSI 5 m (lidar-based in many areas), 10 m everywhere |
| New Zealand | LINZ 1 m lidar, most of the country |
| Australia | ELVIS 1-5 m in places |
| Chile, Argentina, China, Korea, most of the rest | Copernicus GLO-30 (30 m) only |
