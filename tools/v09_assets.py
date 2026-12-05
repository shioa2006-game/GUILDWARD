"""固定コミットから正式7便を検収し、file:// と HTTP 共用のカタログを生成する。"""
import argparse
from collections import Counter
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets/spritestack/gw30-v1"
REV = "c4218b84a4916704e09dad05c7a8af2f17cedc1e"
PREFIX = "guildward-v09/gw30/"
ORDER = json.loads((ROOT / "design/SPRITESTACK_FULL_EXPORT_ORDER.json").read_bytes())


def require(test, detail):
    if not test:
        raise ValueError(detail)


def compile_pack(read, revision):
    index = json.loads(read("index.json"))
    accepted = {k:v for batch in json.loads(read("acceptance.json")).values() for k,v in batch.items()}
    rows = {r["asset_id"]: r for r in ORDER["assets"]}
    require(index["spec"] == ORDER["spec"] and index["projection"] == "gw30", "index")
    for line in read("SHA256SUMS").decode().splitlines():
        digest, name = line.split("  ")
        require(sha256(read(name)).hexdigest() == digest, name)
    catalog = {}
    totals = Counter()
    for batch in index["batches"]:
        path = batch["manifest"]
        folder = path.split("/")[0] + "/"
        raw = read(path)
        require(sha256(raw).hexdigest() == batch["sha256"], path)
        manifest = json.loads(raw)
        counts = Counter()
        expected = {k for k, v in rows.items() if v["batch"] == manifest["batch"]}
        require(set(manifest["assets"]) == expected, folder)
        require(manifest["runtime_scale"] == 1 and manifest["spec"] == ORDER["spec"] and
                manifest["game_commit"] == ORDER["game_commit"], path)
        for key in ("source_commit", "exporter_commit", "order_commit"):
            require(re.fullmatch("[0-9a-f]{40}", manifest[key]), key)
        for line in read(folder + "SHA256SUMS").decode().splitlines():
            digest, name = line.split("  ")
            require(sha256(read(folder + name)).hexdigest() == digest, folder + name)
        for aid, entry in manifest["assets"].items():
            row = rows[aid]
            require(aid not in catalog and entry["work"] == row["work"] and
                    entry["game_ids"] == row["game_ids"], aid)
            names = sum(row["work"].values(), [])
            require(len(names) == len(set(names)) and set(names) == set(entry["sheets"]), aid)
            scale = ORDER["bake_scale_by_size"].get(row["size"], 1)
            gain = ORDER["source_z_to_model_by_asset"].get(aid, 1)
            require((entry["bake_scale"], entry["source_z_to_model"]) == (scale, gain), aid)
            clips = {}
            catalog[aid] = dict(ids=entry["game_ids"], gain=gain, clips=clips,
                                dimensions=accepted[aid].get("rest_dimensions"))
            counts["assets"] += 1
            seen_events = set()
            for name, (png, meta) in entry["sheets"].items():
                pixels, raw = read(folder + png), read(folder + meta)
                doc = json.loads(raw)
                static = "neutral" in doc
                a = doc["neutral"] if static else doc["animations"][name]
                w, h = a["cell"]
                n = 1 if static else a["columns"]
                require((doc["asset_id"], doc["clip"], doc["spec"], doc["bake_scale"], doc["source_z_to_model"]) ==
                        (aid, name, ORDER["spec"], scale, gain), meta)
                require(static == (name not in row["motions"]) and
                        a.get("rows", a.get("directions")) == ORDER["directions"], meta)
                require(doc["camera"]["base_pivot"] == a["anchor"] and doc["camera"]["pitch_deg"] == 30 and
                        all(0 <= v < limit for v, limit in zip(a["anchor"], [w, h])), meta)
                with Image.open(BytesIO(pixels)) as im:
                    require(im.mode == "RGBA" and im.size == ((8*w, h) if static else (w*n, h*8)) and
                            sha256(im.tobytes()).hexdigest() == a["rgba_sha256"], png)
                durations = a.get("durations_ms") or [1000/a.get("fps", 1)] * n
                require(len(durations) == n and min(durations) > 0, meta)
                require(static or a["loop"] or a.get("hold_last") or a.get("next") in names, meta)
                place = doc.get("placement", {})
                points = list(place.get("points_xyz", {}).values())
                if "support_center_xyz" in place:
                    points.append(place["support_center_xyz"])
                require(all(len(p) == 3 for p in points), meta)
                for ev in a.get("events", []):
                    f = ev["frame"]
                    require(sum(durations[:f]) == ev["time_ms"] and
                            a["points_xyz_by_frame"][f][ev["marker"]] == ev["position_model_xyz"], meta)
                    if "handoff_time_ms" in ev:
                        require(sum(durations[:f + ev["baked_projectile_frames"]]) == ev["handoff_time_ms"], meta)
                    seen_events.add((ev["name"], str(f), str(ev["time_ms"])))
                clip = {k: a[k] for k in ("cell", "anchor", "next", "loop", "events", "bounds_xyz_by_frame",
                        "suggested_forward_per_frame_model_units") if k in a}
                clip.update(static=static, png=folder+png, durations=durations, total=sum(durations))
                for key in ("geometry", "placement", "rotation", "altitude"):
                    if key in doc:
                        clip[key] = doc[key]
                clips[name] = clip
                counts.update(sheets=1, motions=int(not static), cells=n*8, png=len(pixels),
                              json=len(raw), rgba=w*h*n*8*4)
            require(seen_events == set(re.findall(r"(\w+) f(\d+) (\d+)ms", row["event"], re.ASCII)), aid)
        require(all(counts[k] == batch[k] for k in counts), folder)
        totals.update(counts)
    require(set(catalog) == set(rows) and all(index["totals"][k] == v for k, v in totals.items()), "totals")
    print(dict(totals))
    pack = dict(revision=revision, assets=catalog)
    return ("// tools/v09_assets.py により生成\nwindow.GWAssets = " +
            json.dumps(pack, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + ";\n").encode()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--import-from", type=Path)
    p.add_argument("--commit", default=REV)
    p.add_argument("--check", action="store_true")
    args = p.parse_args()
    if args.import_from:
        git = ["git", "-C", str(args.import_from)]
        rev = subprocess.check_output(git + ["rev-parse", "--verify", args.commit + "^{commit}"], text=True).strip()
        archive = subprocess.check_output(git + ["archive", "--format=zip", rev, PREFIX])
        with ZipFile(BytesIO(archive)) as z:
            files = {p[len(PREFIX):]: z.read(p) for p in z.namelist() if p.startswith(PREFIX) and not p.endswith("/")}
        result = compile_pack(files.__getitem__, rev)
        for name, data in files.items():
            path = DEST / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        (DEST / "catalog.js").write_bytes(result)
    else:
        result = compile_pack(lambda name: (DEST/name).read_bytes(), args.commit)
        require((DEST/"catalog.js").read_bytes() == result, "catalog.js")


if __name__ == "__main__":
    main()
