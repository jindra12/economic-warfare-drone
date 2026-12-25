# Design notes

## Concept

The drone is a small quadcopter with a magnetic docking mechanism, an inductive receiver, a battery, and a replaceable cutting end effector. “Economic warfare” is the experiment's theme; the repository does not assume a particular real-world market or infrastructure outcome.

## Proposed architecture

| Subsystem | Concept |
| --- | --- |
| Airframe | Quadcopter for station keeping while attached to a conductor |
| Docking | Magnetic or mechanical clamp with a fail-safe release |
| Charging | Receiver coil, rectifier, charge controller, and protected battery |
| Navigation | GNSS plus onboard vision or another line-detection sensor |
| Cutting | Replaceable mechanical cutter or laser, abstracted by the simulation |
| Controller | Explicit seek, charging, ready, and hidden states |
| Dormancy | Low-power perch with a timer or wake-up command |

## State machine

`SEEKING -> CHARGING -> READY -> SEEKING` repeats for each uncut line. When the section has no remaining lines, the drone enters `HIDDEN` for seven days. `reactivate` returns it to `SEEKING` and immediately attaches to the first available line in the supplied section.

The simulation enforces two important invariants: charging requires an attached, uncut line, and hiding is allowed only after the entire section has been cut.

## Mission-control visualization

`visual_demo.py` uses the simulation's update callback to render compact terminal frames. Each frame shows the current state, battery gauge, cut count, line status, and latest event. ANSI colors are optional with `--no-color`; the renderer uses only the Python standard library.

## 3D game adaptation

`Wire Runner` is a browser game using Three.js and Vite. The player controls a quadcopter with WASD or arrow keys and cuts nearby wires with Space. Twelve wire segments form the section; each cut costs battery charge. Hovering beside an uncut wire without moving enables inductive charging.

Three patrol drones move along fixed routes. Their red rings represent detection range. Detection increases inside a ring and decays outside it; reaching 100% ends the run. Cutting all wires clears the section, while an empty battery also ends the run. `src/gameLogic.js` contains pure movement, cutting, detection, and battery rules so they can be tested with Node's built-in test runner.

## Safety and engineering limits

- A physical design needs electrical isolation, mechanical guards, battery protection, and a manual abort.
- Live-line cutting requires a suitable rated cutter and a defined safe working distance.
- Inductive charging must be tested for coupling, temperature, and charging current on the actual conductor.
- The drone needs a safe behavior when a line is already cut, a dock fails, or navigation is lost.
- The seven-day dormant period is a simulation parameter, not a validated battery or power budget.
- The demo uses separate sections for successive cycles; it does not model repairs, weather, collisions, or electrical grid behavior.

## Validation

Run the standard-library test suite with `python3 -m unittest -v`. Run the frontend checks with `npm test` and `npm run build`. Hardware validation remains a separate phase and should include docking, charging, cutting, fail-safe behavior, and a complete dormancy/reactivation test.
