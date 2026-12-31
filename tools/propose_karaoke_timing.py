"""Prepare conservative timing corrections from a local ASR reference. Never publishes."""
import argparse
import difflib
import json
import re
import unicodedata
from pathlib import Path


def token(word):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", word).encode("ascii", "ignore").decode().lower())


def propose(rows, segments, duration):
    source = [w for s in segments for w in s.get("words", [])
              if token(w["word"]) and 0 <= w["start"] < w["end"] <= duration + .05]
    result = [dict(row) for row in rows]
    changed = 0
    for i, row in enumerate(rows):
        words = row["text"].split()
        target = [token(w) for w in words]
        if not target:
            continue
        candidates = [w for w in source if w["end"] >= row["start"] - 6 and w["start"] <= row["end"] + 6]
        best = None
        for a in range(len(candidates)):
            for size in range(max(1, len(words)-2), len(words)+3):
                window = candidates[a:a+size]
                if len(window) != size:
                    continue
                match = difflib.SequenceMatcher(None, target, [token(w["word"]) for w in window], autojunk=False)
                hits = [(b.a+k, window[b.b+k]) for b in match.get_matching_blocks() for k in range(b.size)]
                ratio = len(hits) / len(words)
                distance = abs(window[0]["start"] - row["start"])
                score = ratio - min(distance, 12) * .018
                if best is None or score > best[0]:
                    best = (score, ratio, hits)
        if not best or best[1] < .8 or len(best[2]) < min(2, len(words)):
            continue
        hits = dict(best[2])
        first, last = min(hits), max(hits)
        start = max(0, hits[first]["start"] - .22*first)
        end = min(duration, hits[last]["end"] + .22*(len(words)-1-last))
        lower = result[i-1]["end"] if i else 0
        upper = rows[i+1]["start"] if i+1 < len(rows) else duration
        if start < lower or end > upper or end <= start:
            continue
        bounds = [None] * len(words)
        for j, w in hits.items():
            bounds[j] = (w["start"], w["end"])
        points = [-1] + sorted(hits) + [len(words)]
        for left, right in zip(points, points[1:]):
            a = bounds[left][1] if left >= 0 else start
            b = bounds[right][0] if right < len(words) else end
            count = right-left-1
            if b < a:
                break
            for k in range(count):
                bounds[left+1+k] = (a+(b-a)*k/count, a+(b-a)*(k+1)/count)
        else:
            result[i] = dict(row, start=start, end=end, timing="asr-anchored-estimate",
                             words=[dict(word=w, start=a, end=b) for w,(a,b) in zip(words,bounds)])
            changed += 1
    return result, changed


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("metadata", type=Path)
    p.add_argument("reference", type=Path)
    p.add_argument("output", type=Path)
    args = p.parse_args()
    song = json.loads(args.metadata.read_text(encoding="utf8"))
    ref = json.loads(args.reference.read_text(encoding="utf8"))
    rows, changed = propose(song["rows"], ref, song["duration"])
    song["rows"] = rows
    args.output.write_text(json.dumps(song, ensure_ascii=False), encoding="utf8")
    print("Versos ancorados:", changed, "de", len(rows), "- revisar antes de publicar.")
