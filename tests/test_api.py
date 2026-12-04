"""Run skill file and read-only agent workflows on a disposable NeoCloud app."""
import json
import os
import unittest
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from uuid import uuid4

BASE = os.environ.get("SKILLS_TEST_API")


@unittest.skipUnless(BASE, "Set SKILLS_TEST_API to a disposable Skills deployment")
class SkillsTest(unittest.TestCase):
    def call(self, path, method="GET", body=None, status=200):
        encoding = json.dumps(body).encode() if body is not None else None
        request = Request(BASE + path, encoding, {"Content-Type": "application/json"}, method=method)
        try:
            with urlopen(request, timeout=10) as response:
                self.assertEqual(status, response.status)
                return json.load(response) if response.status != 204 else None
        except HTTPError as error:
            self.assertEqual(status, error.code, error.read().decode())

    def test_file_and_agent_lifecycle(self):
        name = "review-" + uuid4().hex[:7]
        made = self.call("skills", "POST", {"name": name, "description": "Check evidence\nKeep it safe."}, 201)
        skill = made["id"]
        root = made["file_id"]
        self.addCleanup(self.call, f"skills/{skill}", "DELETE", status=204)
        bundle = self.call(f"skills/{skill}")
        self.assertEqual("Check evidence\nKeep it safe.", bundle["metadata"]["description"])
        self.call(f"skills/{skill}/files/{root}", "DELETE", status=409)
        self.call(f"skills/{skill}/files/{root}", "PATCH", {"path": "rename.md"}, 409)
        self.call(f"skills/{skill}/files", "POST", {"path": "../outside"}, 400)
        added = self.call(f"skills/{skill}/files", "POST", {"path": "guides/checks.md", "text": "First"}, 201)
        other = self.call(f"skills/{skill}/files", "POST", {"path": "guide.md", "text": "Unchanged"}, 201)
        path = f"skills/{skill}/files/{added['id']}"
        revision = added["revision"]
        updated = self.call(path, "PATCH", {"text": "Second", "revision": revision})
        self.assertEqual(revision + 1, updated["revision"])
        self.call(path, "PATCH", {"text": "Stale", "revision": revision}, 409)
        self.assertEqual("guides/check.md", self.call(path, "PATCH", {"path": "guides/check.md"})["path"])
        prior = self.call("agent/skill?" + urlencode({"name": name.upper()}))
        self.assertEqual({"guide.md": "Unchanged", "guides/check.md": "Second"}, {f["path"]: f["text"] for f in prior["files"]})
        self.call(path, "DELETE", status=204)
        new = self.call("agent/skill?" + urlencode({"name": name}))
        self.assertEqual([{"path": "guide.md", "text": "Unchanged"}], new["files"])
        self.assertEqual(2, len(prior["files"]))
        self.call("agent/skills", "POST", {"name": "not-authorized"}, 405)
        self.assertEqual(other["text"], new["files"][0]["text"])
