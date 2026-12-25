import unittest
from datetime import datetime, timedelta, timezone

from drone_sim import Drone, DroneState, PowerLine, Section, run_cycle
from visual_demo import build_demo_frames, render_frame


class DroneSimulationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.now = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.drone = Drone()

    def test_cycle_cuts_every_line_and_hides_for_a_week(self) -> None:
        section = Section("north", [PowerLine("N1"), PowerLine("N2"), PowerLine("N3")])

        run_cycle(self.drone, section, self.now)

        self.assertEqual(section.remaining, [])
        self.assertEqual(self.drone.state, DroneState.HIDDEN)
        self.assertEqual(self.drone.hidden_until, self.now + timedelta(days=7))
        self.assertEqual(self.drone.cut_count, 3)

    def test_reactivation_waits_until_the_week_has_elapsed(self) -> None:
        first = Section("north", [PowerLine("N1")])
        run_cycle(self.drone, first, self.now)
        next_section = Section("south", [PowerLine("S1")])

        with self.assertRaises(RuntimeError):
            self.drone.reactivate(self.now + timedelta(days=6, hours=23), next_section)

        self.assertEqual(self.drone.state, DroneState.HIDDEN)

    def test_reactivation_finds_a_line_and_repeats_the_cycle(self) -> None:
        first = Section("north", [PowerLine("N1"), PowerLine("N2")])
        run_cycle(self.drone, first, self.now)
        second = Section("south", [PowerLine("S1"), PowerLine("S2")])

        line = self.drone.reactivate(self.now + timedelta(days=7), second)
        self.assertEqual(line.name, "S1")
        self.assertEqual(self.drone.state, DroneState.CHARGING)

        run_cycle(self.drone, second, self.now + timedelta(days=7))
        self.assertEqual(second.remaining, [])
        self.assertEqual(self.drone.cut_count, 4)

    def test_cannot_charge_without_an_attached_line(self) -> None:
        with self.assertRaises(RuntimeError):
            self.drone.charge()

    def test_mission_control_replays_battery_and_line_status(self) -> None:
        frames = build_demo_frames()
        output = "\n".join(render_frame(frame, color=False) for frame in frames)

        self.assertIn("BATTERY", output)
        self.assertIn("CHARGING", output)
        self.assertIn("HIDDEN", output)
        self.assertIn("N1", output)
        self.assertNotIn("\x1b[", output)


if __name__ == "__main__":
    unittest.main()
