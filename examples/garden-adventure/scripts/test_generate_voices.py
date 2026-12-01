"""Contract checks for the draft voice review, independent of the JS toolchain."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("voice_review", HERE / "generate-voices.py")
REVIEW = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(REVIEW)
MANIFEST = HERE.parent / "src/content/voice/narration.json"


class VoiceReviewTests(unittest.TestCase):
    def test_manifest(self):
        manifest = REVIEW.load_manifest(MANIFEST)
        self.assertEqual(len(manifest["lines"]), 8)
        self.assertEqual({line["speaker"] for line in manifest["lines"]}, {"narrator", "simurgh"})
        self.assertTrue(all(line["sources"] for line in manifest["lines"] if line["kind"] == "retelling"))

    def test_rejects_bad_ids_and_unsourced_retellings(self):
        for change in ("duplicate", "traversal", "source", "approval"):
            with self.subTest(change=change), tempfile.TemporaryDirectory() as temporary:
                manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
                if change == "duplicate":
                    manifest["lines"][1]["id"] = manifest["lines"][0]["id"]
                elif change == "traversal":
                    manifest["lines"][0]["id"] = "../unsafe"
                elif change == "source":
                    manifest["lines"][1]["sources"] = []
                else:
                    manifest["status"] = "approved"
                path = Path(temporary) / "manifest.json"
                path.write_text(json.dumps(manifest), encoding="utf-8")
                with self.assertRaises(ValueError):
                    REVIEW.load_manifest(path)

    def test_text_only_review_contains_all_lines_and_no_audio(self):
        manifest = REVIEW.load_manifest(MANIFEST)
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary)
            REVIEW.render_review(manifest, output, [], "none")
            page = (output / "review.html").read_text(encoding="utf-8")
            self.assertIn('lang="fa" dir="rtl"', page)
            self.assertNotIn("<audio controls", page)
            for line in manifest["lines"]:
                self.assertIn(f'data-line="{line["id"]}"', page)
                self.assertIn(REVIEW.html.escape(line["text"]), page)
            self.assertIn("narrative-review.json", page)

    def test_digest(self):
        self.assertEqual(REVIEW.digest(MANIFEST), hashlib.sha256(MANIFEST.read_bytes()).hexdigest())


if __name__ == "__main__":
    unittest.main()
