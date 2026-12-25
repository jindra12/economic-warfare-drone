# Economic Warfare Drone

A separate public experiment for an autonomous drone that uses inductive charging on power lines, cuts a section line by line, hides for a week, and repeats after reactivation.

This repository contains a hardware concept, a deterministic software simulation, and an ANSI terminal mission-control replay. It does **not** claim that a physical aircraft or electrical installation has been built or validated.

## Operating cycle

1. **Seek and attach:** the drone finds an uncut, energized line and attaches to it.
2. **Inductive charge:** while attached, a receiver coil charges the drone battery from the line's magnetic field.
3. **Cut and move:** once charged, it cuts that line, releases, and seeks the next uncut line in the same section.
4. **Hide:** after every line in the section is cut, it moves to a perch and enters dormancy for seven days.
5. **Reactivate:** after the dormancy period, it finds a line in a new or restored section and repeats the cycle.

The simulation uses a fresh section for the second cycle, representing a new or repaired section. A real deployment must define how sections are selected and how lines are restored.

## Run the simulation

Python 3.10 or newer is sufficient; there are no third-party dependencies.

```sh
python3 visual_demo.py          # color mission-control replay
python3 visual_demo.py --no-color
python3 drone_sim.py            # plain event log
python3 -m unittest -v
```

The visual demo runs two complete cycles and renders each attachment, charge, cut, and dormancy transition as a compact dashboard frame. The battery gauge, line status, state, and event feed are updated after every transition.

## Design

See [DESIGN.md](DESIGN.md) for the proposed hardware architecture, state machine, safety constraints, and validation limits.
