"""ssl_context fallback order and Kokoro download failure must leave tts_state != downloading."""
from __future__ import annotations

import ssl
import sys
import threading
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).parent))
import server
import ssl_util


class SslContextTests(unittest.TestCase):
    def test_prefers_truststore(self):
        fake_ts = MagicMock()
        fake_ts.SSLContext.return_value = "from-truststore"
        with patch.dict(sys.modules, {"truststore": fake_ts}):
            self.assertEqual(ssl_util.ssl_context(), "from-truststore")
        fake_ts.SSLContext.assert_called_once_with(ssl.PROTOCOL_TLS_CLIENT)

    def test_falls_back_to_certifi(self):
        fake_ts = MagicMock()
        fake_ts.SSLContext.side_effect = RuntimeError("no truststore")
        fake_certifi = MagicMock()
        fake_certifi.where.return_value = "bundle.pem"
        expected = object()
        with patch.dict(sys.modules, {"truststore": fake_ts, "certifi": fake_certifi}):
            with patch.object(ssl, "create_default_context", return_value=expected) as create:
                self.assertIs(ssl_util.ssl_context(), expected)
            create.assert_called_once_with(cafile="bundle.pem")

    def test_falls_back_to_default(self):
        fake_ts = MagicMock()
        fake_ts.SSLContext.side_effect = RuntimeError("no truststore")
        fake_certifi = MagicMock()
        fake_certifi.where.side_effect = RuntimeError("no certifi")
        expected = object()
        with patch.dict(sys.modules, {"truststore": fake_ts, "certifi": fake_certifi}):
            with patch.object(ssl, "create_default_context", return_value=expected) as create:
                self.assertIs(ssl_util.ssl_context(), expected)
            create.assert_called_once_with()


class KokoroDownloadStateTests(unittest.TestCase):
    def test_download_failure_leaves_state_not_downloading(self):
        events = []
        eng = server.Engine.__new__(server.Engine)
        eng.cfg = {"ttsSpeed": 1.0}
        eng._tts_lock = threading.Lock()
        eng._tts = None
        eng._tts_state = ("off", "off")
        eng._tts_announced = False
        eng._downloads = 0
        eng.broadcast = events.append

        with patch.object(server, "kokoro_on_disk", return_value=False), \
             patch.object(
                 server, "load_kokoro",
                 side_effect=ssl_util.KokoroDownloadError(ssl_util.KOKORO_DOWNLOAD_MSG),
             ), \
             patch.object(server, "log"):
            eng._ensure_kokoro()

        self.assertEqual(eng._downloads, 0)
        self.assertEqual(eng._tts_state, ("kokoro", "error"))
        states = [e for e in events if e.get("type") == "tts_state"]
        self.assertTrue(states, events)
        self.assertEqual(states[-1].get("state"), "error", states)
        self.assertNotEqual(eng._tts_state[1], "downloading")
        notices = [e for e in events if e.get("type") == "notice"]
        self.assertTrue(notices and "antivirus" in notices[-1]["message"], notices)


if __name__ == "__main__":
    unittest.main()
