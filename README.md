# rollout

A drone that flies itself without training. Every 40 ms, it simulates up to 512 flight paths, checks which ones would hit something, and uses the results to decide how to fly.

The physics and controller are written in [Blood](https://github.com/anomalyco/blood) and compiled to WebAssembly. Everything runs in the browser.

## How it works

Each simulated path is a *rollout*. The controller uses Model Predictive Path Integral (MPPI) control to look 1.28 seconds ahead. It gives more weight to commands that bring the drone closer to the target while keeping it clear of obstacles. The drone executes the first command of the weighted plan, then replans.

Blue lines show a sample of the rollouts. Red paths predict collisions. The white line shows the weighted plan.

The controller gets the drone's state and the obstacles' positions and velocities directly from the simulator. It assumes obstacles keep moving at their current velocity. Dragging a pillar into the drone can still cause a collision.

## Try it

You need Blood 0.0.22 and [Bun](https://bun.sh/).

```sh
bun install --frozen-lockfile
bun run build
bun run preview
```

Open the URL printed by Vite in a browser with WebGL 2.

- **Slalom:** watch the drone fly through the gates.
- **Moving:** see how it avoids drifting pillars.
- **Target:** click the floor to set a waypoint or drag a pillar into the flight path.
- **Space:** hit the drone with a gust and watch it recover.

## Tests

```sh
(cd blood && blood test)
bun run verify web/dist/quad.wasm
```

The second command runs the compiled WebAssembly module. It checks waypoint tracking, obstacle avoidance and gust recovery, and reports how long the controller takes to plan each move.
