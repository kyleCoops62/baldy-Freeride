# Mocap report

22 clips captured in 1 min. Targets compared: origin/claude/project-thread-ebmr8e:tools/feel/targets.json.

| clip | kind | cat | frames | posed | usable | not riding | turns | edge ch. | compr. | spins | hipApex | angul. | counter | landMin |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| ath_goguen_verbier24 | athlete | freeride | 6138 | 27% | 2% | 0 | 4 | 3 | 0 | 0 | 0.93 | 8.70 | 9.75 |  |
| ath_eder_ultimate | athlete | freeride | 15004 | 26% | 2% | 2 | 8 | 1 | 0 | 0 | 0.91 | 4.39 | 18.60 |  |
| ath_richards_verbier26 | athlete | freeride | 4058 | 50% | 6% | 0 | 3 | 0 | 0 | 0 | 0.92 | 1.41 | 32.51 |  |
| ath_ligety_gs_slomo | athlete | carve | 4268 | 94% | 44% | 1 | 48 | 9 | 0 | 0 | 0.78 | 26.64 | 15.25 |  |
| ath_pow_squaw_slomo | athlete | pow | 787 | 85% | 0% | 3 | 0 | 0 | 0 | 0 |  |  |  |  |
| ath_pow_slomo_2016 | athlete | pow | 1642 | 34% | 1% | 0 | 1 | 0 | 0 | 0 | 0.74 | 3.54 | 19.19 |  |
| game_A_full | game | park | 14556 | 88% | 2% | 3 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B_full | game | park | 11492 | 66% | 4% | 10 | 11 | 2 | 3 | 0 | 0.85 | 6.11 | 18.69 | 0.72 |
| game_A01_rail_swap | game | park | 480 | 69% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A02_butter_180_360 | game | park | 480 | 99% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A03_backflip | game | park | 480 | 75% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A04_rock_drop | game | freeride | 480 | 99% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_A05_270_pretzel | game | park | 480 | 80% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B01_rail_spin_carve | game | park | 480 | 62% | 15% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B02_bigair_flip | game | freeride | 480 | 49% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B03_kicker_flip | game | park | 480 | 55% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B04_carve_spray | game | carve | 480 | 50% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B05_hop_powder | game | pow | 480 | 60% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B06_log_rail_drop | game | park | 480 | 49% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| game_B07_rock_rail | game | park | 480 | 51% | 9% | 0 | 1 | 0 | 0 | 0 | 0.98 | 3.73 | 10.18 |  |
| kyle_sikrun_clip | kyle | freeride | 402 | 13% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |
| kyle_pov_clip | kyle | carve | 564 | 24% | 0% | 0 | 0 | 0 | 0 | 0 |  |  |  |  |

## Real athletes vs current targets.json

| scenario | key | measured p25-p75 (n) | target | overlap |
|---|---|---|---|---|
| carve | hipApex | 0.764..0.9 (63) | [0.5, 0.78] | 12% |
| carve | hipCross | 0.852..0.908 (13) | [0.86, 0.98] | 86% |
| carve | angulation | 10.113..30.064 (63) | [8, 26] | 80% |
| carve | counter | 8.059..26.877 (63) | [8, 35] | 100% |
| carve | handFwd | -0.0..0.14 (63) | [0.22, 0.45] | 0% |
| carve | handUp | -0.283..-0.118 (63) | [-0.38, -0.08] | 100% |
| carve | edgeChange | 0.31..0.45 (4) | [0.2, 0.4] | 64% |
| carve | incl | 20.039..53.842 (63) | [38, 56] | 47% |
| landing | hipPreLand | too few | [0.84, 1.0] | |
| landing | landMin | too few | [0.42, 0.65] | |
| landing | tToMin | too few | [0.12, 0.32] | |
| landing | recover | too few | [0.35, 0.9] | |
| pow | hipApex | too few | [0.58, 0.76] | |
| pow | hipCross | too few | [0.82, 0.98] | |
| pow | angulation | too few | [0, 18] | |
| pow | counter | too few | [10, 40] | |
| pow | handFwd | too few | [0.24, 0.5] | |
| pow | handUp | too few | [-0.38, -0.05] | |
| pow | edgeChange | too few | [0.2, 0.45] | |
| pow | incl | too few | [18, 40] | |

## Differs (measured IQR overlaps target < 50%)

- carve.hipApex measured 0.764..0.9 vs target 0.5..0.78
- carve.handFwd measured -0.0..0.14 vs target 0.22..0.45
- carve.incl measured 20.039..53.842 vs target 38..56
