"""Deterministic simulation of the economic-warfare drone's operating cycle."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from enum import Enum


class DroneState(str, Enum):
    SEEKING = "seeking"
    CHARGING = "charging"
    READY = "ready"
    HIDDEN = "hidden"


@dataclass
class PowerLine:
    name: str
    is_cut: bool = False


@dataclass
class Section:
    name: str
    lines: list[PowerLine]

    @property
    def remaining(self) -> list[PowerLine]:
        return [line for line in self.lines if not line.is_cut]

    def next_line(self) -> PowerLine | None:
        return next((line for line in self.lines if not line.is_cut), None)


class Drone:
    def __init__(self, hide_duration: timedelta = timedelta(days=7)) -> None:
        self.hide_duration = hide_duration
        self.state = DroneState.SEEKING
        self.battery_level = 0.0
        self.current_line: PowerLine | None = None
        self.hidden_until: datetime | None = None
        self.cut_count = 0

    def find_line(self, section: Section) -> PowerLine | None:
        if self.state is not DroneState.SEEKING:
            raise RuntimeError(f"cannot seek while {self.state.value}")
        line = section.next_line()
        if line is None:
            return None
        self.current_line = line
        self.state = DroneState.CHARGING
        return line

    def charge(self) -> None:
        if self.state is not DroneState.CHARGING or self.current_line is None:
            raise RuntimeError("charging requires an attached, uncut line")
        if self.current_line.is_cut:
            raise RuntimeError("cannot charge from a cut line")
        self.battery_level = 1.0
        self.state = DroneState.READY

    def cut_current_line(self) -> PowerLine:
        if self.state is not DroneState.READY or self.current_line is None:
            raise RuntimeError("cutting requires a charged drone")
        line = self.current_line
        line.is_cut = True
        self.cut_count += 1
        self.battery_level = 0.0
        self.current_line = None
        self.state = DroneState.SEEKING
        return line

    def hide(self, section: Section, now: datetime) -> None:
        if self.state is not DroneState.SEEKING or self.current_line is not None:
            raise RuntimeError("drone must be between lines before hiding")
        if section.remaining:
            raise RuntimeError("cannot hide until the whole section is cut")
        self.state = DroneState.HIDDEN
        self.hidden_until = now + self.hide_duration

    def reactivate(self, now: datetime, section: Section) -> PowerLine | None:
        if self.state is not DroneState.HIDDEN or self.hidden_until is None:
            raise RuntimeError("drone is not hidden")
        if now < self.hidden_until:
            raise RuntimeError("drone is still dormant")
        self.state = DroneState.SEEKING
        self.hidden_until = None
        return self.find_line(section)


def run_cycle(
    drone: Drone,
    section: Section,
    now: datetime,
    on_update: Callable[[Drone, Section, str], None] | None = None,
) -> list[str]:
    """Run one section cycle and optionally report each state transition."""
    if drone.state is DroneState.HIDDEN:
        raise RuntimeError("reactivate the drone before running a cycle")

    events: list[str] = []

    def record(message: str) -> None:
        events.append(message)
        if on_update is not None:
            on_update(drone, section, message)

    while section.remaining:
        if drone.state is DroneState.SEEKING:
            line = drone.find_line(section)
            if line is None:
                break
            record(f"{section.name}: attached to {line.name}")
        if drone.state is DroneState.CHARGING:
            line = drone.current_line
            drone.charge()
            record(f"{section.name}: charged from {line.name}")
        if drone.state is DroneState.READY:
            line = drone.cut_current_line()
            record(f"{section.name}: cut {line.name}")
        if drone.state is DroneState.HIDDEN:
            raise RuntimeError("drone hid before the section was complete")

    drone.hide(section, now)
    record(
        f"{section.name}: section cut; hiding until {drone.hidden_until.isoformat()}"
    )
    return events


def main() -> None:
    now = datetime(2026, 1, 1, tzinfo=timezone.utc)
    drone = Drone()
    sections = [
        Section("north", [PowerLine("N1"), PowerLine("N2"), PowerLine("N3")]),
        Section("south", [PowerLine("S1"), PowerLine("S2")]),
    ]

    for event in run_cycle(drone, sections[0], now):
        print(event)

    reactivation = now + drone.hide_duration
    drone.reactivate(reactivation, sections[1])
    for event in run_cycle(drone, sections[1], reactivation):
        print(event)


if __name__ == "__main__":
    main()
