"""Read-only catalog audit. Optional local ASR references are never uploaded."""
import argparse
import collections
import difflib
import json
import math
import pathlib
import re
import statistics
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor


def normalized(value):
    value = unicodedata.normalize("NFD", str(value).lower())
    return "".join(re.findall(r"[a-z0-9]+", "".join(c for c in value if not unicodedata.combining(c))))


def inspect(song, reference=None):
    rows = song.get("rows") or []
    duration = float(song.get("duration") or 0)
    issues = collections.Counter()
    timings = collections.Counter()
    words = []
    last = 0.0
    for row in rows:
        try:
            start, end = float(row["start"]), float(row["end"])
            if not all(map(math.isfinite, (start, end))) or start < last - .05 or end <= start or end > duration + .1:
                issues["invalid_row"] += 1
            if start - last > 5:
                issues["long_gap"] += 1
            last = end
            timings[row.get("timing", "unspecified")] += 1
            if not str(row.get("text", "")).strip():
                issues["empty_text"] += 1
            if row.get("timing") != "word":
                issues["estimated_rows"] += 1
            previous = start
            for word in row.get("words") or []:
                a, b = float(word["start"]), float(word["end"])
                if not all(map(math.isfinite, (a, b))) or a < previous - .05 or a < start - .1 or b > end + .1 or b < a:
                    issues["invalid_word"] += 1
                previous = b
                if normalized(word.get("word", "")):
                    words.append((normalized(word["word"]), (a + b) / 2))
        except (KeyError, ValueError, TypeError):
            issues["malformed_row"] += 1
    if not rows:
        issues["missing_rows"] += 1
    result = {"rows": len(rows), "issues": dict(issues), "timing": dict(timings)}
    if reference:
        ref = [(normalized(w.get("word", "")), (w["start"] + w["end"]) / 2)
               for segment in reference for w in segment.get("words", [])
               if normalized(w.get("word", "")) and "start" in w and "end" in w]
        matcher = difflib.SequenceMatcher(None, [w[0] for w in words], [w[0] for w in ref], autojunk=False)
        drift = []
        for block in matcher.get_matching_blocks():
            for i in range(block.size):
                drift.append(abs(words[block.a+i][1] - ref[block.b+i][1]))
        result["asr_comparison"] = {
            "matched_words": len(drift), "display_words": len(words), "reference_words": len(ref),
            "median_drift_seconds": round(statistics.median(drift), 2) if drift else None,
            "over_two_seconds": sum(d > 2 for d in drift)
        }
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="https://cantos.umaamigaarquiteta.cloud")
    parser.add_argument("--references", type=pathlib.Path)
    parser.add_argument("--output", type=pathlib.Path)
    args = parser.parse_args()
    def fetch(path):
        with urllib.request.urlopen(args.base.rstrip("/") + path, timeout=40) as response:
            return json.load(response)
    catalog = fetch("/api/catalog")["songs"]
    def check(item):
        song = fetch("/api/songs/" + item["id"])
        ref = None
        if args.references:
            path = args.references / (item["id"] + ".asr.json")
            if path.is_file():
                ref = json.loads(path.read_text(encoding="utf8"))
        return {"id": item["id"], "title": item["title"], "revision": song.get("revision"), **inspect(song, ref)}
    with ThreadPoolExecutor(max_workers=4) as pool:
        report = list(pool.map(check, catalog))
    output = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8")
    else:
        print(output)


if __name__ == "__main__":
    main()
