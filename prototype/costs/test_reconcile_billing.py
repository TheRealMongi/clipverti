import importlib.util
import unittest
from decimal import Decimal
from pathlib import Path

spec = importlib.util.spec_from_file_location("billing", Path(__file__).with_name("reconcile-billing.py"))
billing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(billing)


class BillingTests(unittest.TestCase):
    def test_decimal_sum(self):
        rows = [{"Environment": "main", "Object ID": "app", "Interval Start": str(i), "Cost": cost}
                for i, cost in enumerate(["0.1", "0.2"])]
        _, total = billing.reconcile_modal([("evidence", {"rows": rows, "total": "0.3"}, "rows", "total")])
        self.assertEqual(total, Decimal("0.3"))

    def test_duplicate_row_rejected(self):
        row = {"Environment": "main", "Object ID": "app", "Interval Start": "hour", "Cost": "0.1"}
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            billing.reconcile_modal([("evidence", {"rows": [row, row], "total": "0.2"}, "rows", "total")])

    def test_mismatched_total_rejected(self):
        with self.assertRaisesRegex(ValueError, "total"):
            billing.reconcile_modal([("evidence", {"rows": [], "total": "1"}, "rows", "total")])

    def test_invalid_money_rejected(self):
        for value in ["-1", "NaN", "Infinity"]:
            with self.assertRaises(ValueError):
                billing.money(value)


if __name__ == "__main__":
    unittest.main()
