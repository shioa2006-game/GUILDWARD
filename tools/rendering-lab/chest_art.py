"""宝箱の原型を等方のままLabのカメラで撮影する。出力先はGUILDWARD内のみ。"""
import argparse
import json
import math
import sys
from dataclasses import replace
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/spritestack/chest-original"


def bake(repo):
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(repo.resolve()))
    from exporters.guildward.profile import DIRECTIONS, camera
    from exporters.guildward.sheets import save_clip
    from objects.bake import load, pose, render_pose

    model = load(repo / "objects/treasure_chest")
    anchor = model.spec["anchor"]
    view = dict(model.config["view"], camera=camera(anchor))
    model = replace(model, config={"view": view})
    height = model.spec["geometry"]["rest_dimensions_xyz"][2]
    cam = view["camera"]
    body_height = round(height * cam["pixels_per_unit"] * math.cos(math.radians(cam["pitch_deg"])))
    poses = {}
    catalog = {}
    OUT.mkdir(parents=True, exist_ok=True)
    for name, state in model.spec["views"].items():
        frames = []
        for angle in state["angles_deg"]:
            if angle not in poses:
                volume, parts, grid, _, _ = pose(model, state, angle)
                row = []
                for frame in render_pose(model, volume, parts, grid, DIRECTIONS):
                    box = frame.getbbox()
                    row.append((frame.crop(box), [box[0] - anchor[0], box[1] - anchor[1]]))
                poses[angle] = row
            frames.append(poses[angle])
        animated = "durations_ms" in state
        layout = {"columns": len(frames)} if animated else {}
        meta = {"animations": {name: layout}} if animated else {"neutral": layout}
        save_clip(OUT, name, meta, frames)
        durations = state.get("durations_ms", [1000])
        catalog[name] = dict(cell=layout["cell"], anchor=layout["anchor"],
                             png=f"../chest-original/{name}.png", static=not animated,
                             durations=durations, total=sum(durations), loop=state.get("loop", False),
                             pickHeight=body_height)
        if "next" in state:
            catalog[name]["next"] = state["next"]
    data = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    (OUT / "catalog.js").write_bytes(f"// chest_art.py が原型の object.json と姿勢から生成\nwindow.GWChestOriginal = {data};\n".encode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path)
    bake(parser.parse_args().repo)
