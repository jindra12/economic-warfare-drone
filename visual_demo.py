"""Terminal mission-control visualization for the drone simulation."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from datetime import datetime, timezone

from drone_sim import Drone, DroneState, PowerLine, Section, run_cycle


@dataclass(frozen=True)
class Frame:
    message: str
    state: DroneState
    battery_level: float
    section_name: str
    line_status: tuple[tuple[str, bool], ...]
    current_line: str | None
    cut_count: int
    hidden_until: datetime | None


def capture_frame(drone: Drone, section: Section, message: str) -> Frame:
    return Frame(
        message=message,
        state=drone.state,
        battery_level=drone.battery_level,
        section_name=section.name,
        line_status=tuple((line.name, line.is_cut) for line in section.lines),
        current_line=drone.current_line.name if drone.current_line else None,
        cut_count=drone.cut_count,
        hidden_until=drone.hidden_until,
    )


def build_demo_frames() -> list[Frame]:
    """Build two complete mission cycles for the terminal replay."""
    now = datetime(2026, 1, 1, tzinfo=timezone.utc)
    drone = Drone()
    sections = [
        Section("north", [PowerLine("N1"), PowerLine("N2"), PowerLine("N3")]),
        Section("south", [PowerLine("S1"), PowerLine("S2")]),
    ]
    frames: list[Frame] = []

    def record(current_drone: Drone, current_section: Section, message: str) -> None:
        frames.append(capture_frame(current_drone, current_section, message))

    run_cycle(drone, sections[0], now, on_update=record)
    reactivation = now + drone.hide_duration
    line = drone.reactivate(reactivation, sections[1])
    if line is not None:
        record(drone, sections[1], f"reactivated; attached to {line.name}")
    run_cycle(drone, sections[1], reactivation, on_update=record)
    return frames


def paint(text: str, code: str, enabled: bool) -> str:
    return f"\033[{code}m{text}\033[0m" if enabled else text


def render_frame(frame: Frame, color: bool = True) -> str:
    """Render one compact mission-control frame without external dependencies."""
    state_colors = {
        DroneState.SEEKING: "36",
        DroneState.CHARGING: "33",
        DroneState.READY: "32",
        DroneState.HIDDEN: "35",
    }
    filled = round(frame.battery_level * 10)
    battery = "█" * filled + "░" * (10 - filled)
    def render_line(name: str, is_cut: bool) -> str:
        marker = "➤" if frame.current_line == name else " "
        text = f"{marker}{name} {'✓' if is_cut else '○'}"
        return paint(text, "1;33", color) if frame.current_line == name else text

    lines = "  ".join(
        render_line(name, is_cut) for name, is_cut in frame.line_status
    )
    state = paint(frame.state.value.upper(), state_colors[frame.state], color)
    return "\n".join(
        [
            paint(f"◆ {frame.section_name.upper()} / {state}", "1;36", color),
            f"  BATTERY [{battery}] {frame.battery_level:.0%}   CUTS {frame.cut_count}",
            f"  {lines}",
            f"  > {frame.message}",
        ]
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-color", action="store_true", help="disable ANSI colors")
    args = parser.parse_args()
    color = not args.no_color
    frames = build_demo_frames()

    print(paint("ECONOMIC WARFARE DRONE // MISSION CONTROL", "1;36", color))
    print("Inductive charging  •  sectional cutting  •  weekly dormancy")
    for frame in frames:
        print()
        print(render_frame(frame, color=color))

    last = frames[-1]
    print()
    print(paint("MISSION COMPLETE", "1;32", color))
    print(f"  {last.cut_count} lines cut across two sections")
    if last.hidden_until is not None:
        print(f"  next wake: {last.hidden_until.isoformat()}")


if __name__ == "__main__":
    main()
