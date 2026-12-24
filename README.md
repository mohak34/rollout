# Blood Quad

A six-degree-of-freedom quadrotor with a model predictive path integral (MPPI) controller. Blood 0.0.22 compiles the plant and optimizer to WebAssembly. Blood also generates the concrete hall, drone mesh, chase camera and path buffers. A small TypeScript bridge sends those buffers to WebGL 2 for lighting, shadows and drawing. There is no third-party rendering engine.

## Build and verify

With Blood, Bun and Node installed, run these from the repository root.

```sh
export PATH="$HOME/.blood/bin:$PATH"
bun install --frozen-lockfile
(cd blood && blood check && blood test)
bun x tsc --noEmit
bun run build
bun run verify web/dist/quad.wasm
```

The headless run checks the production module against a blocked waypoint, an impulse, slalom laps and moving pillars. It times Wasm solves on the current machine, excluding rendering. Throughput counts prediction steps.

## Run

```sh
bun run preview
```

The server binds to loopback on port 5173. Use a WebGL 2 browser. Slalom starts immediately. Moving adds drifting pillars. In Target, click the floor to set a waypoint or drag a pillar. Orbit enables camera drag and wheel zoom. Gust or Space kicks the drone away from the nearest pillar and adds angular velocity. Reset restarts the current scenario.

## Flight model

The 1 kg rigid body integrates quaternion attitude, body rates, thrust, gravity and linear drag at 250 Hz. The controller limits banking rates and turns the nose toward the predicted direction of travel. Near hover it holds heading. Motor thrust follows each command with a 20 ms time constant and a 6.5 N limit.

Every 40 ms, one single-threaded Wasm call samples 128, 256 or 512 candidate control sequences with xorshift noise. Each predicts 32 steps using a reduced translation model with thrust lag. On the course, each rollout tracks the approach to the gate and previews the exit toward the following gate. Costs include tracking, gate alignment, velocity, actuator effort, smoothness, arena limits and clearance from up to 12 moving cylinders or spheres. The solver weights samples by exp(-(cost - minimum) / 14), filters and applies the first weighted command and shifts the rest for the next solve. Avoidance is a cost penalty and cannot guarantee safety if a pillar is dragged onto the drone.

The renderer interpolates position and orientation between adjacent physics ticks. Follow tracks a point 440 ms along the predicted path with a damped turn rate. The renderer reads 128 paths and the weighted plan from persistent views into Wasm memory. Red paths predict collisions. The white line shows the weighted plan. The moving obstacles use constant-velocity prediction over the 1.28-second horizon.
