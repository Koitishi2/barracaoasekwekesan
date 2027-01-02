"""Content-addressed audio inventory and review-based karaoke calibration."""
import hashlib
import json
import math
import time
import uuid
from pathlib import Path


def digest_file(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def initialize(db, root):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS audio_bank(
      sha256 TEXT PRIMARY KEY, stream_sha256 TEXT NOT NULL, wav_bytes INTEGER NOT NULL,
      stream_bytes INTEGER NOT NULL, verified INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS karaoke_proposals(
      id TEXT PRIMARY KEY, song_id TEXT NOT NULL, revision INTEGER NOT NULL,
      sha256 TEXT NOT NULL, model TEXT NOT NULL, rows_json TEXT NOT NULL,
      scores_json TEXT NOT NULL, created INTEGER NOT NULL, status TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS karaoke_feedback(
      proposal_id TEXT NOT NULL, row_index INTEGER NOT NULL, model TEXT NOT NULL,
      score REAL NOT NULL, accepted INTEGER NOT NULL, reviewer TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(proposal_id,row_index));
    """)
    for row in db.execute("SELECT DISTINCT sha256 FROM songs").fetchall():
        sha = row[0]
        if not db.execute("SELECT 1 FROM audio_bank WHERE sha256=?", (sha,)).fetchone():
            try:
                register(db, root, sha)
            except ValueError:
                pass  # Report invalid legacy assets as missing without blocking startup.


def register(db, root, sha):
    if len(sha) != 64 or any(c not in "0123456789abcdef" for c in sha):
        raise ValueError("Identificador de áudio inválido.")
    wav = Path(root) / "audio" / (sha + ".wav")
    stream = wav.with_suffix(".m4a")
    if not wav.is_file() or not stream.is_file():
        return False
    if digest_file(wav) != sha:
        raise ValueError("Áudio original não corresponde ao identificador.")
    stream_sha = digest_file(stream)
    db.execute("INSERT OR REPLACE INTO audio_bank VALUES(?,?,?,?,?)",
               (sha, stream_sha, wav.stat().st_size, stream.stat().st_size, int(time.time())))
    return True


def threshold(db, model):
    """Choose the lowest score supported by reviewed examples and a Wilson bound."""
    samples = db.execute("SELECT score,accepted FROM karaoke_feedback WHERE model=?", (model,)).fetchall()
    for cutoff in (.2, .3, .4, .5, .6, .7, .8, .9):
        selected = [r for r in samples if r[0] >= cutoff]
        n = len(selected)
        if n < 30:
            continue
        p = sum(r[1] for r in selected) / n
        z = 1.96
        lower = (p + z*z/(2*n) - z*math.sqrt(p*(1-p)/n + z*z/(4*n*n))) / (1+z*z/n)
        if lower >= .9:
            return {"score": cutoff, "samples": len(samples), "calibrated": True}
    return {"score": .9, "samples": len(samples), "calibrated": False}


def submit(db, data, validate_rows):
    sid, model = data.get("songId"), data.get("model")
    if not isinstance(model, str) or not 1 <= len(model) <= 80:
        raise ValueError("Modelo inválido.")
    song = db.execute("SELECT metadata,revision,sha256 FROM songs WHERE id=? AND active=1", (sid,)).fetchone()
    if not song or data.get("revision") != song[1] or data.get("sha256") != song[2]:
        raise ValueError("A versão do canto mudou.")
    meta = json.loads(song[0])
    rows, scores = data.get("rows"), data.get("scores")
    if not isinstance(rows, list) or not isinstance(scores, list) or len(rows) != len(meta["rows"]) or len(scores) != len(rows):
        raise ValueError("Versos e pontuações incompatíveis.")
    if [r.get("text") for r in rows] != [r.get("text") for r in meta["rows"]]:
        raise ValueError("A proposta deve preservar o texto e a ordem dos versos.")
    if any(not isinstance(s, (float, int)) or not math.isfinite(s) or not 0 <= s <= 1 for s in scores):
        raise ValueError("Pontuação inválida.")
    validate_rows(rows, meta["duration"])
    pid = uuid.uuid4().hex
    db.execute("INSERT INTO karaoke_proposals VALUES(?,?,?,?,?,?,?,?,?)",
               (pid, sid, song[1], song[2], model, json.dumps(rows, ensure_ascii=False),
                json.dumps(scores), int(time.time()), "pending"))
    return {"id": pid, "status": "pending", "calibration": threshold(db, model)}


def review(db, pid, decisions, reviewer, validate_rows):
    proposal = db.execute("SELECT * FROM karaoke_proposals WHERE id=?", (pid,)).fetchone()
    if not proposal or proposal["status"] != "pending":
        raise ValueError("Proposta indisponível.")
    song = db.execute("SELECT metadata,revision,sha256 FROM songs WHERE id=? AND active=1",
                      (proposal["song_id"],)).fetchone()
    if not song or song["revision"] != proposal["revision"] or song["sha256"] != proposal["sha256"]:
        raise ValueError("A versão do canto mudou.")
    if not isinstance(decisions, dict) or not decisions:
        raise ValueError("Informe os versos revisados.")
    meta = json.loads(song["metadata"])
    proposed, scores = json.loads(proposal["rows_json"]), json.loads(proposal["scores_json"])
    now = int(time.time())
    accepted = 0
    for key, value in decisions.items():
        if not key.isdigit() or str(int(key)) != key or type(value) is not bool or int(key) >= len(proposed):
            raise ValueError("Decisão inválida.")
        i = int(key)
        if value:
            meta["rows"][i] = proposed[i]
            accepted += 1
        db.execute("INSERT INTO karaoke_feedback VALUES(?,?,?,?,?,?,?)",
                   (pid, i, proposal["model"], scores[i], int(value), reviewer, now))
    validate_rows(meta["rows"], meta["duration"])
    if accepted:
        db.execute("INSERT OR IGNORE INTO song_revision_history VALUES(?,?,?,?)",
                   (proposal["song_id"], song["revision"], song["metadata"], now))
        db.execute("UPDATE songs SET metadata=?,revision=revision+1,updated=? WHERE id=?",
                   (json.dumps(meta, ensure_ascii=False), now, proposal["song_id"]))
    db.execute("UPDATE karaoke_proposals SET status='reviewed' WHERE id=?", (pid,))
    return {"accepted": accepted, "calibration": threshold(db, proposal["model"])}


def inventory(db, root):
    assets = []
    for r in db.execute("SELECT * FROM audio_bank ORDER BY sha256"):
        wav = Path(root) / "audio" / (r["sha256"] + ".wav")
        stream = wav.with_suffix(".m4a")
        assets.append({**dict(r), "available": wav.is_file() and stream.is_file() and
                       wav.stat().st_size == r["wav_bytes"] and stream.stat().st_size == r["stream_bytes"]})
    proposals = [dict(r) for r in db.execute(
        "SELECT id,song_id,revision,model,status,created FROM karaoke_proposals ORDER BY created DESC LIMIT 200")]
    missing = [r[0] for r in db.execute(
        "SELECT id FROM songs WHERE active=1 AND sha256 NOT IN (SELECT sha256 FROM audio_bank)")]
    return {"assets": assets, "proposals": proposals, "missingSongs": missing}


def detail(db, pid):
    p = db.execute("SELECT * FROM karaoke_proposals WHERE id=?", (pid,)).fetchone()
    if not p:
        return None
    result = dict(p)
    result["rows"] = json.loads(result.pop("rows_json"))
    result["scores"] = json.loads(result.pop("scores_json"))
    result["calibration"] = threshold(db, result["model"])
    return result


def verify(db, root):
    results = []
    for row in db.execute("SELECT * FROM audio_bank"):
        wav = Path(root) / "audio" / (row["sha256"] + ".wav")
        stream = wav.with_suffix(".m4a")
        valid = (wav.is_file() and stream.is_file() and digest_file(wav) == row["sha256"]
                 and digest_file(stream) == row["stream_sha256"])
        results.append({"sha256": row["sha256"], "valid": valid})
    return results
