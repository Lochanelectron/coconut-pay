"""Explicit offline ingestion command; never changes checkout quotes."""
import json
import math
import statistics
from datetime import date, timedelta
from urllib.request import urlopen
from .main import db, save, now

SOURCE = "https://api.frankfurter.dev/v2/rates"

def validate(rows, start, end):
    if not isinstance(rows, list):
        raise ValueError("Expected a list of observations")
    observations = {}
    for row in rows:
        day = date.fromisoformat(row["date"])
        rate = float(row["rate"])
        if row["base"] != "SGD" or row["quote"] != "INR":
            raise ValueError("Unexpected currency pair")
        if not start <= day <= end or not math.isfinite(rate) or rate <= 0:
            raise ValueError("Invalid observation")
        if day in observations:
            raise ValueError("Duplicate observation")
        observations[day] = rate
    if len(observations) < 30:
        raise ValueError("Insufficient history")
    if (end - max(observations)).days > 7:
        raise ValueError("Stale observations")
    return sorted(observations.items())

def ingest():
    end = now().date()
    start = end - timedelta(days=365)
    url = f"{SOURCE}?base=SGD&quotes=INR&from={start}&to={end}"
    with urlopen(url, timeout=20) as response:
        raw = response.read(2000001)
    if len(raw) > 2000000:
        raise ValueError("Response too large")
    observations = validate(json.loads(raw), start, end)
    fetched = now().isoformat()
    returns = [math.log(b[1]/a[1]) for a,b in zip(observations, observations[1:])]
    summary = {"source":url, "provenance":"observed_reference_rate",
               "fetched_at":fetched, "count":len(observations),
               "latest_date":observations[-1][0].isoformat(),
               "latest_rate":observations[-1][1],
               "daily_log_return_std":statistics.stdev(returns),
               "base":"SGD","quote":"INR"}
    with db() as c:
        for day, rate in observations:
            save(c,"fx_observation",f"SGD-INR:{day}",{
                "date":day.isoformat(),"rate":rate,"base":"SGD","quote":"INR",
                "source":url,"fetched_at":fetched,"provenance":"observed_reference_rate"})
        save(c,"fx_snapshot","SGD-INR",summary)
    return summary

if __name__ == "__main__":
    print(json.dumps(ingest(), indent=2))
