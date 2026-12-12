"""Release tracking uses public metadata and never modifies model assets."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).parents[1]
spec = importlib.util.spec_from_file_location("model_tracker", ROOT / "scripts/update-model-releases.py")
tracker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tracker)
CONFIG = {"repository": "example/model", "reviews": {}}


def release(tag, **fields):
    return {"tag_name": tag, "html_url": f"https://github.com/example/model/releases/tag/{tag}",
            "published_at": "2026-11-30T12:00:00Z", "body": "Changes\n- Windows", **fields}


class ModelTrackerTests(unittest.TestCase):
    def test_current_pin_is_detected_from_actual_asset_notice(self):
        self.assertRegex(tracker.bundled_tag(), r"^v\d+\.\d+\.\d+$")

    def test_newer_releases_are_pending_and_older_drafts_are_excluded(self):
        report = tracker.render([release("v3.0.0"), release("v2.9.0"), release("v3.1.0"), release("v4.0.0", draft=True)], CONFIG, "v3.0.0")
        self.assertIn("1 release(s) need review", report)
        self.assertIn("Needs review", report)
        self.assertNotIn("v2.9.0", report)
        self.assertNotIn("v4.0.0", report)
        self.assertIn("> - Windows", report)

    def test_review_decisions_survive_refresh_and_only_new_tags_need_review(self):
        config = {**CONFIG, "reviews": {"v3.1.0": {"decision": "reviewed", "note": "Waiting for renderer"}}}
        report = tracker.render([release("v3.1.0"), release("v3.2.0")], config, "v3.0.0")
        self.assertIn("1 release(s) need review", report)
        self.assertIn("Reviewed | Waiting for renderer", report)

    def test_prereleases_and_unusual_tags_remain_visible(self):
        report = tracker.render([release("v3.1.0-rc1", prerelease=True), release("preview-windows")], CONFIG, "v3.0.0")
        self.assertIn("Prerelease", report)
        self.assertIn("preview-windows", report)

    def test_unchanged_input_produces_identical_output(self):
        data = [release("v3.1.0")]
        self.assertEqual(tracker.render(data, CONFIG, "v3.0.0"), tracker.render(data, CONFIG, "v3.0.0"))

    def test_pagination_and_api_failure_do_not_return_partial_catalogue(self):
        calls = []
        def page(number):
            calls.append(number)
            return [release("v3.1.0")] * 100 if number == 1 else [release("v3.2.0")]
        self.assertEqual(len(tracker.fetch_releases("example/model", page)), 101)
        self.assertEqual(calls, [1, 2])
        def broken(number):
            return [release("v3.1.0")] * 100 if number == 1 else {"message":"rate limited"}
        with self.assertRaises(ValueError):
            tracker.fetch_releases("example/model", broken)

    def test_invalid_review_or_release_url_is_rejected(self):
        with self.assertRaises(ValueError):
            tracker.render([], {**CONFIG, "reviews":{"v3.1.0":{"decision":"oops"}}}, "v3.0.0")
        with self.assertRaises(ValueError):
            tracker.render([release("v3.1.0", html_url="https://example.org/elsewhere")], CONFIG, "v3.0.0")
