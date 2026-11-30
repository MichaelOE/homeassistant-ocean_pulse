"""Bounded polling windows with deterministic time and no cloud access."""
from datetime import timedelta
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).parents[1]
PACKAGE = "polling_test"
package = types.ModuleType(PACKAGE)
package.__path__ = [str(ROOT / "custom_components/ocean_pulse")]
sys.modules[PACKAGE] = package
for name in ("homeassistant", "homeassistant.core", "homeassistant.helpers", "homeassistant.helpers.event"):
    sys.modules.setdefault(name, types.ModuleType(name))
sys.modules["homeassistant.core"].callback = lambda fn: fn
sys.modules["homeassistant.helpers.event"].async_call_later = Mock()
spec = importlib.util.spec_from_file_location(PACKAGE + ".command_polling", ROOT / "custom_components/ocean_pulse/command_polling.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class PollingTests(unittest.TestCase):
    def setUp(self):
        self.now = 100.0
        self.timers = []
        def later(hass, delay, callback):
            timer = types.SimpleNamespace(delay=delay, callback=callback, cancel=Mock())
            self.timers.append(timer)
            return timer.cancel
        self.clock = patch.object(module, "monotonic", side_effect=lambda:self.now)
        self.schedule = patch.object(module, "async_call_later", side_effect=later)
        self.clock.start(); self.schedule.start()
        self.addCleanup(self.clock.stop); self.addCleanup(self.schedule.stop)
        self.coordinator = types.SimpleNamespace(hass=object(), data={"POWER_MODE":"off", "CHARGING":0}, update_interval=timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))
        self.window = module.CommandPolling(self.coordinator)

    def test_success_window_uses_ten_seconds_then_restores_parked(self):
        self.window.start()
        self.assertEqual(self.coordinator.update_interval, timedelta(seconds=10))
        self.assertEqual(self.timers[0].delay, 120)
        for elapsed in (10,60,119):
            self.now = 100+elapsed
            self.assertEqual(self.window.interval(self.coordinator.data), timedelta(seconds=10))
        self.now = 220
        self.timers[0].callback(None)
        self.assertEqual(self.coordinator.update_interval, timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))
        self.assertEqual(self.window.interval(self.coordinator.data), timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))

    def test_repeated_commands_extend_one_window_and_ignore_old_timer(self):
        self.window.start(); self.now = 190; self.window.start()
        self.timers[0].cancel.assert_called_once()
        self.timers[0].callback(None)
        self.now = 221
        self.assertEqual(self.window.interval(self.coordinator.data), timedelta(seconds=10))
        self.now = 310; self.timers[1].callback(None)
        self.assertEqual(self.coordinator.update_interval, timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))

    def test_restore_uses_latest_running_or_charging_state(self):
        for state in ({"POWER_MODE":"on"}, {"POWER_MODE":"off", "CHARGING":1}, {"POWER_MODE":"off", "CHARGING":2}):
            self.window.start(); self.coordinator.data = state
            self.timers[-1].callback(None)
            self.assertEqual(self.coordinator.update_interval, timedelta(seconds=60))

    def test_timer_restores_even_without_successful_status_response(self):
        self.window.start(); self.now = 221
        self.timers[0].callback(None)
        self.assertEqual(self.coordinator.update_interval, timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))

    def test_unload_cancels_timer_and_late_callback(self):
        self.window.start(); self.window.cancel()
        self.timers[0].cancel.assert_called_once()
        self.assertEqual(self.coordinator.update_interval, timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))
        self.coordinator.update_interval = timedelta(seconds=60)
        self.timers[0].callback(None)
        self.assertEqual(self.coordinator.update_interval, timedelta(seconds=60))


    def test_one_confirmation_does_not_end_other_commands(self):
        self.window.start("seat_heat_driver")
        self.window.start("steering_wheel_heat")
        self.window.complete("seat_heat_driver")
        self.assertEqual(self.window.interval(self.coordinator.data), timedelta(seconds=10))
        self.window.complete("steering_wheel_heat")
        self.assertEqual(self.window.interval(self.coordinator.data), timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))

    def test_unconfirmed_button_keeps_bounded_window(self):
        self.window.start("trunk_activate")
        self.window.start("seat_heat_driver")
        self.window.complete("seat_heat_driver")
        self.assertEqual(self.window.interval(self.coordinator.data), timedelta(seconds=10))
        self.now = 221
        self.timers[-1].callback(None)
        self.assertEqual(self.window.interval(self.coordinator.data), timedelta(seconds=module.SCAN_INTERVAL_DEFAULT))
