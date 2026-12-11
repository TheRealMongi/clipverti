"""Offline reconciliation of saved provider usage; never submits processing calls."""
import hashlib
import json
from decimal import Decimal
from pathlib import Path


def money(value):
    amount = Decimal(str(value))
    if not amount.is_finite() or amount < 0:
        raise ValueError("Usage cost must be finite and nonnegative")
    return amount


def reconcile_modal(reports):
    seen = set()
    groups = []
    for name, report, rows_key, total_key in reports:
        total = Decimal(0)
        for row in report[rows_key]:
            identity = (row["Environment"], row["Object ID"], row["Interval Start"])
            if identity in seen:
                raise ValueError("Duplicate Modal app/environment/hour usage row")
            seen.add(identity)
            total += money(row["Cost"])
        if total != money(report[total_key]):
            raise ValueError("Saved Modal total differs from usage rows")
        groups.append({"evidence": name, "reportedUSD": str(total), "rowCount": len(report[rows_key])})
    return groups, sum((money(group["reportedUSD"]) for group in groups), Decimal(0))


def build_snapshot(root):
    evidence = []

    def read(name):
        data = (root / name).read_bytes()
        evidence.append({"path": str(root / name), "sha256": hashlib.sha256(data).hexdigest()})
        return json.loads(data)

    specs = [
        ("modal-billing-report.json", "rows", "totalReportedUSD"),
        ("modal-render-billing-report.json", "rows", "totalReportedUSD"),
        ("modal-analysis-billing-report.json", "providerRows", "reportedAppUsageUSD"),
        ("modal-startup-billing-report.json", "providerRows", "reportedUsageUSD"),
    ]
    groups, modal = reconcile_modal([(name, read(name), rows, total) for name, rows, total in specs])
    deepgram = read("deepgram-billing-report.json")
    historical = read("deepgram-historical-trial-billing.json")
    requests = deepgram["requests"] + [historical]
    identities = [(request["projectId"], request["requestId"]) for request in requests]
    if len(set(identities)) != len(identities):
        raise ValueError("Duplicate Deepgram request")
    accepted = sum((money(request["details"]["usd"]) for request in deepgram["requests"]), Decimal(0))
    overhead = money(historical["details"]["usd"])
    if accepted != money(deepgram["totalUSD"]) or accepted + overhead != money(historical["knownFourSavedRequestsUSD"]):
        raise ValueError("Saved Deepgram totals differ from request costs")
    return {"schemaVersion": 1,
        "scope": "Saved reported usage subset, including development trials and failures; not an account invoice or production job cost. Billing may lag. Missing rows, electricity, storage, transfer and unrecorded work are not assigned zero.",
        "modalGroups": groups, "modalReportedUSD": str(modal),
        "deepgramAcceptedSourceUSD": str(accepted), "deepgramHistoricalTrialUSD": str(overhead),
        "deepgramKnownSavedRequestsUSD": str(accepted + overhead),
        "knownProviderUsageSubsetUSD": str(modal + accepted + overhead),
        "fullProductionJobUSD": None, "evidence": evidence}


if __name__ == "__main__":
    print(json.dumps(build_snapshot(Path("prototype/costs")), indent=2))
