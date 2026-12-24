# Blood Quad

A planar quadrotor simulator. Blood runs the cascaded position and attitude PD controller, clamps each rotor to 0–11 N, and advances the rigid body at 240 Hz with semi-implicit Euler. TypeScript sends waypoints and impulses and draws the shared Wasm state on Canvas.

## Build and check

Use Blood 0.0.22, Bun and a Node runtime compatible with Vite. From the repository root, run

```sh
export PATH="$HOME/.blood/bin:$PATH"
bun install --frozen-lockfile
(cd blood && blood check && blood test)
bun x tsc --noEmit
bun run build
bun run verify web/dist/quad.wasm
```

The build compiles Blood to Wasm and bundles the app in `web/dist`. The headless check exercises waypoint tracking, impulse recovery, reset and the full demo.

## Preview

```sh
bun run preview
```

The preview binds to loopback on port 5173. Select **15s demo** for a waypoint hop, gust, figure eight and return to hover. Click or drag to take control, or use the arrow keys. Right-click, press Space with the canvas focused, or select **Gust** to apply an impulse. **Reset** returns to the origin.

The step readout averages calls into Wasm over 240 ticks. Browser timer precision can limit its accuracy.
