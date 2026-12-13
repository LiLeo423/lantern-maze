# lantern-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/LiLeo423/lantern-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/LiLeo423/lantern-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Maze is an original maze game about a keeper, a lantern, and three depths of night garden. Each depth is a fresh hedge maze grown from a seed: the First Garden teaches the lantern, the Hedge Rows bar the way out with a brass gate, and the Deep Garden adds a third patrolling wisp and a long way home. Find the brass key in a dead end, open the gate, gather the fireflies and lantern oil hiding where corridors go nowhere, and reach the green EXIT door. Wisps drift the corridors — brush one and it costs five seconds, a gulp of oil, and a trip back to the start. Lantern oil burns down as you walk and faster when you hurry; run dry and the light shrinks to a puddle. The map on the right fills in as you explore, the exit is always marked with a star, and every depth is timed and counted: seconds, steps, fireflies, and map percentage, with a keeper rating at the end of the run.

To play: `node serve.ts`, then open http://localhost:8080 in a desktop browser — or just open `game/index.html`, no build step and no network needed. Controls: WASD or arrow keys walk, mouse click plans a route through explored corridors (clicking into the dark heads for the edge of the known map), Shift hurries, P pauses, R restarts the depth, M toggles sound. All art and sound are generated in code; there are no libraries and no assets to load.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=37aky547&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
