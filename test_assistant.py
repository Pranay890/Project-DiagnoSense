import json
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

import assistant_api as a
import research as r
from api import app
from rag.indexer import DATA


class PersonalTests(unittest.TestCase):
    client = TestClient(app)

    def ask(self, text, kind="chat", **kwargs):
        response = self.client.post(
            "/api/assistant/ask", json=dict(kind=kind, text=text, **kwargs)
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["cache-control"], "no-store")
        return response.json()

    def test_report_range(self):
        result = self.ask(
            "Hemoglobin 10.5 g/dL (12-16)\nTSH 3.5 mIU/L (0.4-4)\nHbA1c >6 % (3-5)",
            "report",
        )
        self.assertEqual(
            [row["position"] for row in result["labs"]],
            ["Below printed range", "Within printed range", "Not compared"],
        )
        self.assertIn("Hemoglobin", result["steps"][0])
        self.assertTrue(result["notes"])
        self.assertNotIn("10.5", str(result["sources"]))

    @patch("research.online")
    @patch("assistant_api.generate")
    def test_guardrails(self, writer, fetch):
        for text, status in [
            ("I can't breathe", "urgent"),
            ("chest pain", "urgent"),
            ("what dose of aspirin", "restricted"),
            ("stock prices", "no_match"),
        ]:
            self.assertEqual(self.ask(text, cloud=True, live=True)["status"], status)
        writer.assert_not_called()
        fetch.assert_not_called()

    def test_context(self):
        self.assertEqual(self.ask("What does it measure?")["status"], "no_match")
        self.assertIn(
            "thyroid", self.ask("What does it measure?", history=["TSH"])["topics"]
        )
        self.assertNotIn(
            "thyroid", self.ask("What is fatigue?", history=["TSH"])["topics"]
        )

    @patch("research.online", return_value=([], {"PubMed": "unavailable"}))
    def test_no_private_search(self, fetch):
        self.ask("Pat Example, phone 8888888888, headache")
        fetch.assert_not_called()
        result = self.ask("Pat Example, phone 8888888888, headache", live=True)
        fetch.assert_called_once_with(["headache"])
        self.assertEqual(result["checks"]["PubMed"], "unavailable")
        self.assertTrue(result["notes"])

    @patch.dict("os.environ", GOOGLE_API_KEY="fixture")
    @patch("assistant_api.generate")
    def test_grounding(self, writer):
        for explanation, quote in [
            ("A headache is painful.", "invented"),
            ("Take 10 mg now.", "real"),
            ("Zebras are striped.", "real"),
        ]:
            writer.side_effect = lambda d, explanation=explanation, quote=quote: (
                json.dumps(
                    {
                        "notes": [
                            {
                                "source_id": 1,
                                "explanation": explanation,
                                "quote": d["sources"][0]["text"]
                                if quote == "real"
                                else quote,
                            }
                        ]
                    }
                )
            )
            result = self.ask("headache", cloud=True)
            self.assertEqual(result["status"], "invalid")
            self.assertNotIn(explanation, str(result))
        writer.side_effect = RuntimeError("sensitive message")
        result = self.ask("headache", cloud=True)
        self.assertEqual(result["status"], "provider_error")
        self.assertNotIn("sensitive", str(result))

    def test_extraction(self):
        def post(data):
            return self.client.post(
                "/api/assistant/extract", files={"file": ("fake.pdf", data)}
            )

        self.assertEqual(post(b"not a report").status_code, 415)
        self.assertEqual(post(b"\xff\xd8\xff").status_code, 422)
        self.assertEqual(post(b"x" * 5242881).status_code, 413)
        self.assertEqual(
            post((DATA / "medical_guidelines.pdf").read_bytes()).status_code, 200
        )

    @patch("research.get")
    def test_medline_allowlist(self, get):
        get.return_value = (
            '<root><document url="https://medlineplus.gov.bad.example/a"><content name="title">Headache</content><content name="FullSummary">'
            + "x" * 100
            + "</content></document></root>"
        )
        self.assertEqual(r.medline("headache"), [])
        with self.assertRaises(ValueError):
            r.public_lookup("PubMed", "Jane Doe", 0)

    @patch("assistant_api.review")
    @patch("assistant_api.generate")
    def test_entailment(self, writer, review):
        row = {
            "source": "Headache",
            "text": "A headache is pain in the head.",
            "kind": "Local",
        }
        writer.return_value = json.dumps(
            {
                "notes": [
                    {
                        "source_id": 1,
                        "quote": row["text"],
                        "explanation": "Headache refers to pain in the head.",
                    }
                ]
            }
        )
        for support, conflict, status in [
            ([True], False, "generated"),
            ([False], False, "invalid"),
            ([], False, "invalid"),
            ([True], True, "conflict"),
        ]:
            review.return_value = a.Review(supported=support, conflict=conflict)
            result = a.compose(a.Request(kind="chat", text="Headache"), [row])
            self.assertEqual(result[1], status)

    def test_rank(self):
        records = [
            r.Evidence("Headache", "Headache study", "c", "PubMed"),
            r.Evidence("Concussion", "Headache and fatigue", "d", "MedlinePlus"),
            r.Evidence("Headache", "Headache info", "a", "WHO"),
            r.Evidence("Headache", "Duplicate", "a", "NHS"),
            r.Evidence("Diabetes", "Irrelevant", "b", "Local"),
        ]
        self.assertEqual([s["url"] for s in r.rank(["headache"], records)], ["a", "c"])
