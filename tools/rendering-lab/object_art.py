"""足場にならない物体の原型を、XYZ等方のままLabのカメラで撮影する。"""
import argparse
import json
import math
import sys
from dataclasses import replace
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ASSETS = {
    "treasure_chest": ("chest-original", "GWChestOriginal"),
    "boulder": ("boulder-original", "GWBoulderOriginal"),
}


def bake(repo, object_id):
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(repo.resolve()))
    from exporters.guildward.profile import DIRECTIONS, camera
    from exporters.guildward.sheets import save_clip
    from objects.bake import load, pose, render_pose

    folder, symbol = ASSETS[object_id]
    out = ROOT / "assets/spritestack" / folder
    model = load(repo / "objects" / object_id)
    anchor = model.spec["anchor"]
    view = dict(model.config["view"], camera=camera(anchor))
    model = replace(model, config={"view": view})
    height = model.spec["geometry"]["rest_dimensions_xyz"][2]
    cam = view["camera"]
    body_height = round(height * cam["pixels_per_unit"] * math.cos(math.radians(cam["pitch_deg"])))
    poses = {}
    catalog = {}
    out.mkdir(parents=True, exist_ok=True)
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
        save_clip(out, name, meta, frames)
        durations = state.get("durations_ms", [1000])
        catalog[name] = dict(cell=layout["cell"], anchor=layout["anchor"],
                             png=f"../{folder}/{name}.png", static=not animated,
                             durations=durations, total=sum(durations), loop=state.get("loop", False),
                             pickHeight=body_height)
        if "next" in state:
            catalog[name]["next"] = state["next"]
        if name == "roll":
            catalog[name]["radius"] = model.spec["rotation"]["rolling_radius_model"]
    data = json.dumps(catalog, ensure_ascii=False, separators=(",", ":"))
    (out / "catalog.js").write_bytes(f"// object_art.py が原型の object.json と姿勢から生成\nwindow.{symbol} = {data};\n".encode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", type=Path)
    parser.add_argument("object_id", choices=ASSETS, default="treasure_chest", nargs="?")
    args = parser.parse_args()
    bake(args.repo, args.object_id)


if __name__ == "__main__":
    main()
