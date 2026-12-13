# makefun-best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Tiiashtf/makefun-best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Tiiashtf/makefun-best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Salt & Cinder — The Lantern War**: a turn-based tactics campaign in three
missions. Five lantern-keepers cross a drowned salt coast — a causeway held
by husks, a marsh of dead beacons, and the Cinder Saint who collects
extinguished lights.

- **Initiative turn order** shown as a queue; each activation is move-then-act
  (the Scout slips away after striking).
- **Five classes with signature abilities**: Lantern Blade (Cleave), Salt
  Archer (Piercing Shot), Tidecaller (Mend + ward), Pyre Adept (Emberburst
  splash + burn), Marsh Scout (Venom Nick).
- **Terrain that changes the plan**: pine and marsh cover (−hit), hills
  (+ATK, +bow range), tide channels and ruins block movement and shots,
  ember vents burn whoever ends a turn on them, beacons to relight.
- **Honest forecasts**: hover a foe to read hit %, damage, crit, cover and
  the counter before you commit; misses name the cover that caused them.
- **An enemy that thinks**: husks score every reachable square — kills,
  wounded and fragile targets, cover, high ground, keeping ranged distance.
- **Campaign progression**: XP, levels and wounds carry across missions;
  reinforcements arrive mid-fight. Synthesized WebAudio, no assets, no
  network — static files only.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# hand-in check:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Mouse: select → blue squares move, red squares are reach, click a foe to
strike. Keyboard: arrows/WASD cursor, Enter confirm, Tab inspect, 1 ability,
2 attack, Space wait, Esc cancel, M mute.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
