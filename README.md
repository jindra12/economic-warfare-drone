# Economic Warfare Drone

A public experiment for an autonomous drone that uses inductive charging on power lines, cuts sections line by line, hides for a week, and repeats after reactivation. The repository now includes both the original simulation and a playable 3D game.

These are software experiments and hardware concepts; no physical aircraft or electrical installation is claimed to be built or validated.

## Play the 3D game

**Wire Runner** is a browser game built with Three.js and Vite. Fly a drone through a 3D grid, cut as many of the 12 wires as possible, and avoid the patrol drones' red detection rings.

Requirements: Node.js 22.12+ and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Use **WASD** or the arrow keys to fly, **Space** to cut a nearby wire, and **R** to restart. Hover beside an uncut wire without moving to recharge inductively. Flying drains the battery, and each cut costs charge.

Detection fills while inside a patrol ring and decays outside it. A full detection meter or an empty battery ends the run; cutting every wire clears the section.

Validate the frontend with:

```sh
npm test
npm run build
```

## Original simulation

The deterministic Python simulation has no third-party dependencies and requires Python 3.10 or newer.

```sh
python3 visual_demo.py          # color mission-control replay
python3 visual_demo.py --no-color
python3 drone_sim.py            # plain event log
python3 -m unittest -v
```

The visual demo runs two complete cycles and renders each attachment, charge, cut, and dormancy transition as a compact dashboard frame.

## Design

See [DESIGN.md](DESIGN.md) for the hardware concept, simulation state machine, game rules, safety constraints, and validation limits.
