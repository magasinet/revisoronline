"""Read finalized Google Search Console web search analytics."""
import argparse
import calendar
import csv
import json
import os
import random
import sys
import time
from datetime import date, datetime, timedelta
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zoneinfo import ZoneInfo

PROPERTY = "sc-domain:digitalbok.se"
URL = (
    "https://www.googleapis.com/webmasters/v3/sites/"
    f"{quote(PROPERTY, safe='')}/searchAnalytics/query"
)
PERIODS = ("28d", "90d", "12m", "16m")
DIMENSIONS = {
    "queries": ("query",),
    "pages": ("page",),
    "query_pages": ("query", "page"),
    "countries": ("country",),
    "devices": ("device",),
    "daily": ("date",),
}
METRICS = ("clicks", "impressions", "ctr", "position")
PAGE_SIZE = 25_000
MAX_PAGES = 100
RETRYABLE_REASONS = {"rateLimitExceeded", "userRateLimitExceeded"}


class ReportError(Exception):
    pass


class RejectRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


HTTP = build_opener(RejectRedirects())


def months_before(day, months):
    year, month = divmod(day.year * 12 + day.month - 1 - months, 12)
    return date(year, month + 1, min(day.day, calendar.monthrange(year, month + 1)[1]))


def date_window(period, today):
    end = today - timedelta(days=3)
    if period.endswith("d"):
        start = end - timedelta(days=int(period[:-1]) - 1)
    else:
        start = months_before(end + timedelta(days=1), int(period[:-1]))
    return max(start, months_before(today, 16)), end


def request_rows(token, start, end, dimensions, row_limit, offset):
    body = {
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "dimensions": list(dimensions),
        "type": "web",
        "dataState": "final",
        "rowLimit": row_limit,
        "startRow": offset,
    }
    request = Request(
        URL,
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    for attempt in range(5):
        retry_after = 0
        try:
            with HTTP.open(request, timeout=25) as response:
                result = json.load(response)
            if not isinstance(result, dict) or not isinstance(result.get("rows", []), list):
                raise ReportError("Oväntat svar från Search Console API.")
            return result.get("rows", [])
        except HTTPError as error:
            status = error.code
            retryable = status == 429 or 500 <= status < 600
            with error:
                if status == 403:
                    try:
                        reasons = json.load(error)["error"].get("errors", [])
                        retryable = any(item.get("reason") in RETRYABLE_REASONS for item in reasons)
                    except (ValueError, KeyError, AttributeError, TypeError):
                        retryable = False
                delay = error.headers.get("Retry-After", "")
                if delay.isascii() and delay.isdecimal():
                    retry_after = int(delay)
            if not retryable or attempt == 4 or retry_after > 60:
                help_text = {
                    401: " Kontrollera tokenets giltighet och starta en ny körning.",
                    403: " Kontrollera Search Console-behörighet, API-aktivering och kvot.",
                    429: " API-kvoten är tillfälligt belastad. Försök igen senare.",
                }.get(status, "")
                raise ReportError(f"Search Console API svarade HTTP {status}.{help_text}") from None
        except (URLError, TimeoutError, HTTPException):
            if attempt == 4:
                raise ReportError("Det gick inte att nå Search Console API efter flera försök.") from None
        except (ValueError, TypeError):
            raise ReportError("Search Console API gav ett oläsbart svar.") from None
        time.sleep(max(retry_after, 2 ** attempt + random.random()))


def fetch_report(token, start, end, dimensions):
    results = []
    for page in range(MAX_PAGES):
        rows = request_rows(token, start, end, dimensions, PAGE_SIZE, page * PAGE_SIZE)
        try:
            for row in rows:
                keys = row.get("keys", [])
                if len(keys) != len(dimensions):
                    raise ValueError
                results.append(dict(zip(dimensions, keys)) | {metric: row[metric] for metric in METRICS})
        except (AttributeError, KeyError, TypeError, ValueError):
            raise ReportError("Search Console API gav en rad med ogiltigt format.") from None
        if len(rows) < PAGE_SIZE:
            return results
    raise ReportError("Sidgränsen nåddes. Begär en kortare period för att exportera rapporten.")


def sample_data(end):
    values = {
        "query": "syntetiskt exempel",
        "page": "https://example.invalid/exempel",
        "country": "swe",
        "device": "MOBILE",
        "date": end.isoformat(),
    }
    metrics = {"clicks": 3, "impressions": 50, "ctr": 0.06, "position": 4.2}
    return {
        name: [{key: values[key] for key in dimensions} | metrics]
        for name, dimensions in DIMENSIONS.items()
    }


def csv_value(value):
    if isinstance(value, str) and (
        value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(("=", "+", "-", "@"))
    ):
        # Keep user-controlled cells from being treated as spreadsheet formulas.
        return "'" + value
    return value


def write_reports(output, reports, start, end, synthetic):
    output.mkdir(mode=0o700)
    metadata = {
        "source": "synthetic" if synthetic else PROPERTY,
        "search_type": "web",
        "data_state": "final",
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "timezone": "America/Los_Angeles",
    }
    with (output / "report.json").open("x", encoding="utf-8") as target:
        json.dump(metadata | {"reports": reports}, target, ensure_ascii=False, indent=2)
        target.write("\n")
    for name, dimensions in DIMENSIONS.items():
        with (output / f"{name}.csv").open("x", encoding="utf-8", newline="") as target:
            writer = csv.writer(target)
            columns = (*dimensions, *METRICS)
            writer.writerow(columns)
            writer.writerows([csv_value(row[key]) for key in columns] for row in reports[name])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("probe", "sample", "export"))
    parser.add_argument("--period", choices=PERIODS, default="28d")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    today = datetime.now(ZoneInfo("America/Los_Angeles")).date()
    start, end = date_window(args.period, today)
    if args.mode != "probe":
        if args.output is None:
            parser.error("--output krävs för sample och export")
        output = args.output.resolve()
        if args.mode == "export" and (
            os.environ.get("GITHUB_ACTIONS") == "true"
            or Path(__file__).resolve().parents[2] in output.parents
            or any((path / ".git").exists() for path in (output, *output.parents))
        ):
            raise ReportError("Verkliga rapporter får bara exporteras lokalt utanför repositoryn.")
        if output.exists():
            raise ReportError("Utdatakatalogen måste vara ny.")
    if args.mode == "sample":
        reports = sample_data(end)
    else:
        token = os.environ.pop("SEARCH_CONSOLE_ACCESS_TOKEN", "")
        if not token:
            raise ReportError("Ett kortlivat OAuth-token krävs i SEARCH_CONSOLE_ACCESS_TOKEN.")
        if args.mode == "probe":
            request_rows(token, end, end, (), 1, 0)
            print("Search Console API svarade. Inga analysvärden sparades eller loggades.")
            return
        reports = {
            name: fetch_report(token, start, end, dimensions)
            for name, dimensions in DIMENSIONS.items()
        }
    os.umask(0o077)
    write_reports(output, reports, start, end, args.mode == "sample")
    print("Rapportfiler skapade.")


if __name__ == "__main__":
    try:
        main()
    except ReportError as error:
        sys.exit(str(error))
    except OSError:
        sys.exit("Kunde inte läsa eller skriva lokala rapportfiler.")
