# EMBERGARDEN — 12 crops, 6 beds, 24 plots, 4 growth stages, 5 pests, 9 tools, 4 seasons, 12 season quests

Suggested entry title: EMBERGARDEN — 12 crops, 6 beds, 24 plots, 4 growth stages, 5 pests, 9 tools, 4 seasons, 12 season quests

[![Gardening game competition](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![EMBERGARDEN rank](https://make.fun/badge/best-gardening-game-20261201-2200/didinska21/gardening-game-01/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![EMBERGARDEN reward](https://make.fun/badge/best-gardening-game-20261201-2200/didinska21/gardening-game-01/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

EMBERGARDEN is a small, hand-drawn browser garden that grows through spring, summer, autumn and winter. Tend six raised beds, watch twelve crops pass through four visible growth stages, and protect your harvest from five kinds of hungry visitors. Each season lasts seven days, with three season quests to reward careful tending. The game uses local JavaScript, canvas artwork and synthesized sound, with no external assets or runtime downloads.

## What is inside

- 12 crops across 4 growth stages
- 6 beds with 24 plots
- 5 pest types
- 9 tools
- 4 seasons of 7 days, 28 days a year
- 12 season quests
- Day/night lighting
- Soil moisture that carries between days
- Season-end harvest tally

Choose a seed from the left shelf and click an empty plot to plant it. Select the watering can to keep the soil moist, and click the well to refill. Chase pests by clicking them, or protect beds with spray and scarecrows. End the day to advance crop growth; dry soil stalls it. Gather ripe crops with the trowel or shears, complete the season quests shown at the right, and sell the stored harvest at the market for coins and score. The featured seasonal crop earns a bonus. Continue after each season tally to play the full 28-day year.

Use the mouse to choose seeds, tools, plots, pests and buttons. Keys **1–9** select the nine tools: water, plant, aerate, clear, harvest, protect, nourish, guard and recycle. Press **Space** to end the day, **H** for help, **M** to mute or unmute, and **P** to pause. Shift plus a seed's displayed shortcut selects that seed.

Run locally with Node 22.18 or newer, using only the standard library:

```sh
node serve.ts
```

Open http://127.0.0.1:8080/ in a desktop browser. No installation or build step is required.

To package the static game, four screenshots and canonical dossier into a separate directory:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Without `MAKEFUN_OUTPUT_DIR`, the output directory is `/output`. The first screenshot by filename is the harvest cover. The four reproducible scenes use `?shot=harvest&seed=1`, `?shot=watering&seed=1`, `?shot=tally&seed=1` and `?shot=pests&seed=1`.
