"""納品コミットからの受入と、file:// 用 classic JS の決定的な生成。"""
import argparse
import hashlib
import io
import json
import subprocess
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "assets/spritestack/gw30"
REV = "aa5ba4294e48360092df8afe242fb8ef4e313beb"
PREFIX = "guildward-lab/gw30/"
DIRECTIONS = "S SW W NW N NE E SE".split()
TIMES = {"rico": (360, 400, 590), "gard": (540, None, 960),
         "tobi": (470, 530, 920), "wolf": (330, None, 675)}


def delivery(repo):
    archive = subprocess.check_output(["git", "-C", repo, "archive", "--format=zip", REV, PREFIX])
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        manifest = json.loads(z.read(PREFIX + "manifest.json"))
        files = ["manifest.json", "REPRODUCE.md", "VALIDATION.md", "SHA256SUMS"]
        for asset in manifest["assets"].values():
            for png, meta in asset["sheets"].values():
                files.extend([png, meta])
        for name in files:
            target = DEST / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(z.read(PREFIX + name))


def compile_pack():
    load = lambda path: json.loads((DEST / path).read_bytes())
    manifest = load("manifest.json")
    assert manifest["spec"] == "gw-render-lab/0.1"
    assert manifest["projection"] == dict(id="gw30", pitch_deg=30, tile_model=14, step_model=8,
                                           diagonal_tile_px=[32, 16], step_px=8)
    hashes = dict(line.split("  ")[::-1] for line in (DEST / "SHA256SUMS").read_text().splitlines())
    pack = {"manifest": manifest, "clips": {}}
    n = png_bytes = json_bytes = decoded = 0
    for asset_id, asset in manifest["assets"].items():
        clips = pack["clips"][asset_id] = {}
        g = asset["source_z_to_model"]
        assert g == (8/14 if asset_id in ("stone_pillar", "boulder", "treasure_chest") else 1)
        for key, (png, meta) in asset["sheets"].items():
            doc = load(meta)
            a = doc.get("neutral") or doc["animations"][key]
            static = "neutral" in doc
            w, h = a["cell"]
            ax, ay = a["anchor"]
            assert 0 <= ax <= w and 0 <= ay <= h and doc["camera"]["base_pivot"] == [ax, ay]
            assert doc["camera"]["pitch_deg"] == 30
            assert a.get("directions", a.get("rows")) == DIRECTIONS
            assert list(doc["camera_yaw_deg"].values()) == [-45*i for i in range(8)]
            count = a.get("columns", 1)
            with Image.open(DEST / png) as im:
                assert im.mode == "RGBA" and im.size == ((8*w, h) if static else (count*w, 8*h))
                assert hashlib.sha256(im.tobytes()).hexdigest() == a["rgba_sha256"]
                decoded += im.width * im.height * 4
            durations = a.get("durations_ms") or [1000/a.get("fps", 1)] * count
            assert len(durations) == count and min(durations) > 0
            if not static and not a["loop"]:
                assert a.get("next") in asset["sheets"] or a.get("hold_last")
            if key == "attack":
                e, = a["events"]
                assert sum(durations[:e["frame"]]) == e["time_ms"]
                assert (e["time_ms"], e.get("handoff_time_ms"), sum(durations)) == TIMES[asset_id]
                assert len(e["position_model_xyz"]) == 3
                if e.get("handoff_time_ms"):
                    assert len(e["handoff_model_xyz"]) == 3
                    assert e["handoff_time_ms"] == sum(durations[:e["frame"] + e["baked_projectile_frames"]])
            if key == "walk":
                assert a["suggested_forward_per_frame_model_units"] > 0 and a["contact"]["cycle_frames"] == count
            if key == "topple":
                assert doc["rotation"]["pivot_xyz"] == [0, 7, 0] and sum(durations) == 600
                assert len(doc["placement"]["end_tiles"]) == 3
            if key == "roll":
                assert count == 12
            if asset_id == "wooden_crate" or key == "beam":
                assert doc["placement"]["occupied_tiles"] == [[0, 0]]
                assert doc["placement"]["support_center_xyz"][2] * g == 8
            clips[key] = {k: v for k, v in a.items() if k in (
                "cell", "anchor", "loop", "next", "hold_last", "events", "contact",
                "suggested_forward_per_frame_model_units", "bounds_xyz_by_frame", "angles_deg")}
            clips[key].update(png=png, static=static, durations=durations, total=sum(durations))
            if key == "roll":
                clips[key]["radius"] = doc["rotation"]["rolling_radius_model"]
            for name in (png, meta):
                assert hashlib.sha256((DEST / name).read_bytes()).hexdigest() == hashes[name], name
            png_bytes += (DEST / png).stat().st_size
            json_bytes += (DEST / meta).stat().st_size
            n += 1
    assert hashlib.sha256((DEST / "manifest.json").read_bytes()).hexdigest() == hashes["manifest.json"]
    assert (n, png_bytes, json_bytes, (DEST / "manifest.json").stat().st_size) == (26, 584457, 42774, 3909)
    print(f"{n}組 PNG {png_bytes} B / JSON {json_bytes} B / 展開RGBA {decoded} B")
    return ("// assets.py が納品JSONから生成\nwindow.GW30 = " +
            json.dumps(pack, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + ";\n").encode()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--import-from", type=Path)
    p.add_argument("--check", action="store_true")
    args = p.parse_args()
    if args.import_from:
        delivery(args.import_from)
    compiled = compile_pack()
    target = DEST / "catalog.js"
    if args.check:
        assert target.read_bytes() == compiled, "catalog.js を再生成してください"
    else:
        target.write_bytes(compiled)
