#!/usr/bin/env python3
"""Unit tests for sync_obsidian_docs.py."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sync_obsidian_docs as sod


class SyncObsidianDocsTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.docs = Path(self.tmp.name) / "Docs"
        self.docs.mkdir()

    def tearDown(self):
        self.tmp.cleanup()

    def _write(self, rel: str, text: str):
        p = self.docs / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8", newline="\n")

    def _valid_canvas(self, files):
        nodes = [{"id": f"n{i}", "type": "file", "file": f, "x": 0, "y": 0, "width": 100, "height": 50}
                 for i, f in enumerate(files)]
        self._write(sod.CANVAS_FILE, json.dumps({"nodes": nodes, "edges": []}))

    def test_write_and_check_idempotent_with_duplicate_basenames(self):
        hdr = "> **Tipo:** Guía · **Alcance:** Test · **Estado:** ✅ Vigente\n\n"
        self._write("README.md", f"# Root\n{hdr}See [GUIDE](GUIDE.md) and [ext](https://example.com).\n```md\n[[FAKE_IN_CODE]]\n```\n")
        self._write("sub/README.md", f"# Sub README\n{hdr}")
        self._write("GUIDE.md", f"# Guide\n{hdr}Back to [sub/README](sub/README.md).\n")
        self._write(sod.MAP_FILE, f"# MOC\n{hdr}\n<!-- AUTO-INVENTORY:START -->\n<!-- AUTO-INVENTORY:END -->\n")
        self._valid_canvas(["README.md", "sub/README.md"])

        rc1 = sod.main(["--docs-dir", str(self.docs), "--write"])
        self.assertEqual(rc1, 0)
        first = (self.docs / sod.MAP_FILE).read_text(encoding="utf-8")
        self.assertIn("[[sub/README|sub/README]]", first)
        self.assertIn("[[GUIDE]]", first)

        rc2 = sod.main(["--docs-dir", str(self.docs), "--write"])
        self.assertEqual(rc2, 0)
        self.assertEqual((self.docs / sod.MAP_FILE).read_text(encoding="utf-8"), first)

        rc_check = sod.main(["--docs-dir", str(self.docs), "--check"])
        self.assertEqual(rc_check, 0)

    def test_detects_orphans_broken_links_canvas_and_governance_errors(self):
        self._write("a.md", "# A\n[[ghost]] [bad](missing.md) file:///C:/bad\n")
        self._write("orphan.md", "# Orphan\n")
        self._write("architecture/long.md", "# Long\n" + "\n".join(["line"] * 405))
        self._write(sod.MAP_FILE, "# MOC\n> **Tipo:** Indice · **Alcance:** Vault · **Estado:** Activo\n\n[[a]]\n[[architecture/long|long]]\n")
        self._valid_canvas(["nope.md"])

        docs, orphans, broken = sod.analyze_vault(self.docs)
        self.assertEqual([d.rel for d in orphans], ["orphan.md"])
        self.assertEqual(len(broken), 2)
        self.assertEqual(len(sod.validate_canvas(self.docs)), 1)
        gov = sod.validate_governance(docs)
        self.assertTrue(any("file:///" in msg for _, msg in gov))
        self.assertTrue(any("wikilink" in msg for _, msg in gov))
        self.assertTrue(any("400" in msg for _, msg in gov))
        self.assertEqual(sod.main(["--docs-dir", str(self.docs), "--check"]), 1)


if __name__ == "__main__":
    unittest.main()
