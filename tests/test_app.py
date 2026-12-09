import os
import shutil
import subprocess
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import app as app_module


class SnakeAppPageTest(unittest.TestCase):
    def setUp(self):
        self.client = app_module.app.test_client()

    def test_health(self):
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json()["status"], "ok")

    def test_index_served(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("text/html", resp.headers["Content-Type"])

    def test_difficulty_bar_present(self):
        html = self.client.get("/").get_data(as_text=True)
        self.assertIn('id="difficultyBar"', html)
        for label in ("简单", "普通", "困难"):
            self.assertIn(label, html)

    def test_default_normal_and_config(self):
        html = app_module.GAME_HTML
        self.assertIn("currentDifficulty='normal'", html)
        for token in (
            "obstacles:0,base:150",
            "obstacles:12,base:140",
            "obstacles:24,base:130",
        ):
            self.assertIn(token, html)


class SnakeGameLogicTest(unittest.TestCase):
    def test_embedded_game_logic(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node 不可用，跳过游戏逻辑行为测试")
        harness = os.path.join(ROOT, "tests", "game_logic_check.js")
        proc = subprocess.run(
            [node, harness],
            capture_output=True,
            text=True,
        )
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        self.assertIn("ALL GAME LOGIC TESTS PASSED", proc.stdout)


if __name__ == "__main__":
    unittest.main()
