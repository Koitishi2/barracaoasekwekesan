"""Conservative alignment of ASR word offsets to the displayed transcript."""
import difflib
import math
import re
import unicodedata

def token(value):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", str(value)).encode("ascii", "ignore").decode().lower())

def align_transcript(lines, duration, annotations):
    duration = max(0.0, float(duration or 0))
    words = [word for line in lines for word in line.split()]
    if not words:
        return []
    timed = []
    previous = 0.0
    for item in annotations or []:
        try:
            start, end = float(item["start"]), float(item["end"])
            word = str(item["word"]).strip()
        except (KeyError, TypeError, ValueError):
            continue
        if not math.isfinite(start + end) or start < previous - .03 or end <= start or (duration and end > duration + .1):
            continue
        parts = word.split()
        if not parts:
            continue
        for i, part in enumerate(parts):
            timed.append((part, start + (end-start)*i/len(parts), start + (end-start)*(i+1)/len(parts)))
        previous = end
    target = [token(w) for w in words]
    source = [token(w[0]) for w in timed]
    anchors = {}
    for block in difflib.SequenceMatcher(None, target, source, autojunk=False).get_matching_blocks():
        for k in range(block.size):
            if target[block.a+k]:
                anchors[block.a+k] = timed[block.b+k][1:]
    # Sparse or contradictory offsets cannot support word highlighting.
    if not duration or len(anchors) < max(1, math.ceil(len(words)*.8)):
        total = len(words); cursor = 0; result = []
        for line in lines:
            count = len(line.split())
            result.append({"start":duration*cursor/total,"end":duration*(cursor+count)/total,
                           "text":line,"words":[],"timing":"estimated-verse"})
            cursor += count
        return result
    bounds = [None] * len(words)
    for index, pair in anchors.items():
        bounds[index] = pair
    points = [-1] + sorted(anchors) + [len(words)]
    for left, right in zip(points, points[1:]):
        a = bounds[left][1] if left >= 0 else 0.0
        b = bounds[right][0] if right < len(words) else duration
        count = right-left-1
        for k in range(count):
            bounds[left+1+k] = (a+(b-a)*k/count, a+(b-a)*(k+1)/count)
    result = []; cursor = 0
    for line in lines:
        group = []
        for word in line.split():
            a,b = bounds[cursor];cursor += 1
            group.append({"word":word,"start":a,"end":max(a,b)})
        if group:
            result.append({"start":group[0]["start"],"end":group[-1]["end"],"text":line,
                           "words":group,"timing":"word" if len(anchors)==len(words) else "word-aligned-estimate"})
    return result


def timing_mode(rows):
    """Describe alignment without presenting estimates as exact word timing."""
    if not rows or any(not r.get("words") for r in rows):
        return "estimated-verse"
    return "word" if all(r.get("timing") == "word" for r in rows) else "word-aligned-estimate"


def align_existing_lyrics(lines, duration, source_rows):
    """Reject uncertain repeats instead of stretching the published lyrics over missing audio."""
    if not lines or not math.isfinite(duration) or duration <= 0:
        raise ValueError("Duração ou letra inválida.")
    if not source_rows or any(r.get("timing") != "word" for r in source_rows):
        raise ValueError("A IA não forneceu tempos de palavras confiáveis. Revise o texto e tente novamente.")
    timed = [w for row in source_rows for w in row.get("words", [])]
    target = [token(w) for line in lines for w in line.split()]
    source = [token(w.get("word", "")) for w in timed]
    if not target or not source:
        raise ValueError("Não há palavras temporizadas para comparar.")
    matched = set()
    for block in difflib.SequenceMatcher(None, target, source, autojunk=False).get_matching_blocks():
        matched.update(block.a + i for i in range(block.size) if target[block.a+i])
    cursor = 0
    weak = []
    for i, line in enumerate(lines, 1):
        count = len(line.split())
        hits = sum(p in matched for p in range(cursor, cursor+count))
        if not count or hits / count < .9 or cursor not in matched or cursor+count-1 not in matched:
            weak.append(str(i))
        cursor += count
    if weak:
        raise ValueError("Versos com correspondência incerta: " + ", ".join(weak[:12]) +
                         ". Revise repetições e palavras antes de sincronizar.")
    rows = align_transcript(lines, duration, timed)
    if not rows or any(not r.get("words") for r in rows):
        raise ValueError("Não foi possível obter tempos confiáveis para todos os versos.")
    return rows


def same_alignment(current, candidate, tolerance=.15):
    """A repeated ASR result cannot fix a user-reported timing problem."""
    if len(current) != len(candidate) or not current:
        return False
    offsets = []
    for old, new in zip(current, candidate):
        if token(old.get("text", "")) != token(new.get("text", "")):
            return False
        try:
            offsets.extend(abs(float(old[k])-float(new[k])) for k in ("start", "end"))
            a, b = old.get("words", []), new.get("words", [])
            if len(a) != len(b):
                return False
            for x, y in zip(a, b):
                if token(x.get("word", "")) != token(y.get("word", "")):
                    return False
                offsets.extend(abs(float(x[k])-float(y[k])) for k in ("start", "end"))
        except (KeyError, TypeError, ValueError):
            return False
    return bool(offsets) and max(offsets) <= tolerance
