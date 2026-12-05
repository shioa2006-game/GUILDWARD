# SpriteStack Asset Lab 宛　GUILDWARD第一章・第二章 正式出力発注書

対象はv0.8正式モデルRnの14依頼とギルド広間。**7便・72出力ID、203組（PNG 203枚、クリップJSON 203件）** を発注する。採用基準は人間が遊んだRendering Labの8方向、冒険者85%、1倍速、原型比率の大岩・宝箱。第1便の研究モデル・既存モーション・専用アトラスから着手する。ゲームへの取込・演出・バランスはGUILDWARD側が担当する。

| 参照 | 固定版・用途 |
|---|---|
| GUILDWARD | [`a8ee1d7a8ebaa4669df0f4e13484cc65d4cdb0a4`](https://github.com/shioa2006-game/GUILDWARD/tree/a8ee1d7a8ebaa4669df0f4e13484cc65d4cdb0a4)。配置・能力・表示見本の基準。この発注書と同じ版の[受け入れ仕様](ASSET_RENDERING_SPEC.md)・[JSON明細](SPRITESTACK_FULL_EXPORT_ORDER.json)を制作入力にする。 |
| SpriteStack | [`aa5ba4294e48360092df8afe242fb8ef4e313beb`](https://github.com/shioa2006-game/SpriteStack_Character_Lab/tree/aa5ba4294e48360092df8afe242fb8ef4e313beb)。原型・モーション版 `61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983`、第1便exporter 0.1.0 `4a8e75ca3aad8c2472efa0e667d6f6e1fe639009`。 |
| 見本 | GUILDWARDの [検証記録](https://github.com/shioa2006-game/GUILDWARD/blob/a8ee1d7a8ebaa4669df0f4e13484cc65d4cdb0a4/VERIFICATION_RENDERING_LAB.md)、[原寸・通常倍率の画像](https://github.com/shioa2006-game/GUILDWARD/tree/a8ee1d7a8ebaa4669df0f4e13484cc65d4cdb0a4/verification/rendering-lab)、SpriteStackの [第1便](https://github.com/shioa2006-game/SpriteStack_Character_Lab/tree/aa5ba4294e48360092df8afe242fb8ef4e313beb/guildward-lab/gw30)。 |

## 出力契約　gw-render/1.0

1. 各便を新しい配布ディレクトリ（例 `guildward-v09/gw30/01-adventurers/`）に出し、同じ形式の `manifest.json`、`<id>/<clip>.png`、対応JSON、`SHA256SUMS`、`REPRODUCE.md`、`VALIDATION.md` を添える。静止idleのJSONはmetadata.json、その他は状態／動作名.json。パスはmanifest相対。IDは全便で一意、同じモデルの別外観は表のIDを使う。発注JSONは仕様・便・個体・クリップの索引であり、生成済み画像のmanifestは納品時に作る。
2. 正面+Y・本人の左+X・上+Z、原点は足裏／底面、各設置点はローカルXYZ。gw30は仰角30°、水平14単位/マス、段8単位、斜め床32×16論理px、高さ1段8px。水平密度P=32/(14√2)。8方向は S, SW, W, NW, N, NE, E, SE（yaw=−45°×番号）。世界向きh=0で+y、+2で+x。カメラkで行番号mod(1+k−h,8)。+xは初期SE、E1回でS。反転生成を避け、左右の装備を実体から撮る。ゲームの移動・押しは4近傍。
3. 各clipはRGBA8・透過PNG（UI・床・投影影は別）。静止は横8列のneutral、動作は方向8行×時間n列のanimations[clip]。クリップごとに全コマ共通のcellとanchorを再計測し、1px以上の余白を取る。可変クロップのアトラスはrectと原点相対offsetを保って再パックする。接地・支持・安定した胴の寸法は絵の外周とは別に検収する。
4. 冒険者は姿勢解決後の全身、装備、足元相対XYZ、歩幅、全ソケット、打点・離手点、引継ぎ点を **s=0.85** で制作。足元は固定、時間・接地区間・向きは維持。格子を縮小して撮影し、セルの余白・画素アンカーを再計算。1.0 JSONのモデル点・半径・歩幅はs適用済み、g適用前。例はリコの頭頂25→21.25、歩幅1.406→1.1951。ガルド33.5→28.475、セナ36→30.6、トビ31.5→26.775、ナギ28.5→24.225。全て足元からのモデル単位。選択胴・影の半径・HP/FX取付高にも同じ倍率を1回適用した寸法を検収表に載せる。本編再生は1倍。125%は盤面全体のカメラ候補。
5. マニフェストの各素材に `bake_scale=s` と `source_z_to_model=g`。姿勢後の正投影器にはZ格子倍率 `g/(P cos30°)`。通常g=1、旧柱は8/14、原型比率の岩・宝箱はg=P cos30°（格子倍率1）。局所点を世界に置く時は回転後のXY/14とgZ/8だけを加える。撮影時の格子補正をゲーム座標に掛け直さない。木箱14×14×8、柱の支点(0,7,0)・高さ24・倒れた長さ42・踏面8。梁の個数はev.beams。NPCは既存身長比の85%で初回校正、通常敵は原型100%。大型2体は個別の原型・姿勢を使い占有1マス。木箱・石柱・氷塊・橋には踏面高と支持中心／半幅、必要なものに積みピッチを添える。
6. `durations_ms`またはfps、loop、単発のnext／hold_last、歩行のcontactと歩幅を維持する。通常の待機はbreathe、攻撃終了は待機へ。実作用があるコマだけeventsに0始まりframe・累積time_ms・name・marker・position_model_xyz・direction_model_xyzを付ける。飛翔物は焼込列数と最後の焼込先端／玉中心のhandoff_model_xyz・handoff_time_msを出す。弓・発破玉・杖・扇・顎・牙を使い回さず、実姿勢で測る。セナの杖先の局所発光は既存burn-in、風・凍結領域・着弾・飛翔・爆風はゲーム担当。Undo、スキップ、早送りは1回のsim結果を仮想時計で提示する。
7. `geometry, placement, rotation, module` の既存構造を使い、原点・前方・回転軸・局所占有、支持点、作用／取付点の単位を明記する。どの向きでも足場・影・飛翔物の原点は同じ世界位置。人が重なる時は手前を普通に描く。奥の肌色の透かしは不要。HP、足元の選択、被弾、F/Shift+Fの候補選択はゲーム側。
8. 再生成には実際に使ったsource_commit、exporter_commit（各40桁）・exporter_version、依存版、入力の研究アトラス／原型の版を記録する。0.1形式からPNGを引き継ぐ場合も1.0 manifestで宣言し、PNG原本・RGBA・画素と原点を照合する。

manifestの抜粋（SHAと版は納品時の実値に置換）。各便のrecipeには、空ディレクトリから再現する実行コマンドを載せる。

```json
{
  "spec": "gw-render/1.0",
  "source_commit": "<生成元40桁SHA>",
  "exporter_commit": "<エクスポーター40桁SHA>",
  "exporter_version": "<実装版>",
  "recipe": "REPRODUCE.md",
  "projection": {"id":"gw30","pitch_deg":30,"tile_model":14,"step_model":8,"diagonal_tile_px":[32,16],"step_px":8},
  "assets": {"rico":{"game_ids":["riko"],"bake_scale":0.85,"source_z_to_model":1,"sheets":{"idle":["rico/idle.png","rico/metadata.json"]}}}
}
```

単位はフィールドごとに固定する。`placement.occupied_tiles` はローカル格子の整数差分、`support_center_xyz, support_half_extents_xy, stack_pitch_z` は制作倍率込みの局所モデル単位、`game_support_steps` は段数。回転軸と支点は `rotation.axis_xyz / pivot_xyz`、ヒンジ・取っ手・展示点は `placement.points_xyz` に置く。PNGの画像アンカーはセル左上からの画素数。単発の終端キー・支持点・取付点は同一便内で解決できるようにする。ゲームと共通の根元がある歩行では、進んだマス数dを `14d / suggested_forward_per_frame_model_units` に換算し、コマと接地足を照合できる資料を付ける。

## 便別の作業量と読み方

| 便 | 出力ID | 静止・状態 | モーション | PNG＋JSONの組 |
|---|---:|---:|---:|---:|
| 1 冒険者 | 5 | 5 | 15 | 20 |
| 2 通常敵 | 10 | 10 | 30 | 40 |
| 3 物体・仕掛け | 19 | 38 | 10 | 48 |
| 4 NPC・護衛 | 16 | 16 | 21 | 37 |
| 5 ボス | 3 | 4 | 26 | 30 |
| 6 建物・屋外 | 10 | 13 | 2 | 15 |
| 7 広間 | 9 | 13 | 0 | 13 |
| **計** | **72** | **99** | **104** | **203** |

各表の1つのシート名が全8方向入りのPNG＋JSONの1組。ボスはゲーム上2種、猪の霜あり／なしを独立した納品IDにしている。別名・取得数・方向・進行段階のインスタンス数は加算しない。Aは既存出力の再利用（第1便9組＋ゲームアトラスの可逆再パック44組）、Bは原型から再出力123組、Cは既存資産への追加14組、Dは新規11原型・13組。合計A53組。Cは動作の新作だけを意味せず、既存姿勢への打点・取付点追加を含む。E・Fは下記の分担で発注数0。

Aの取込元は狼・木箱・柱が `guildward-lab/gw30`、輪・的・水晶・像・橋は `docs/studies/chapter1/game.{png,json}`、広間は `docs/studies/guildhall/game.{png,json}`、その他の屋外・峠の物体は `docs/studies/chapter2/game.{png,json}`。状態名と配置は `docs/assets/<id>/*.json` を照合し、24°のPNGをそのまま盤面に置かない。B/C行のリンクは生成元、D行のIDは新規提案。Dはゲームの `js/data.js` の実配置、`js/render.js` の同名分岐を形状の出発点にする。機械明細には生成コード・研究資料・アトラスのパスも含む。

### 第1便　冒険者

| ゲームの識別子 → 出力ID | 配置・条件 | 作業とシート名 | 寸法・取付／支持と占有 | イベント・検収 |
|---|---|---|---|---|
| `riko` → [rico](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/rico/build_model.py) | 全依頼・広間。射る／縄／引き鉤 | B `idle` `breathe` `walk` `attack` | 冒険者85%。足裏。1マス・支持なし | arrow_release f5 360ms、handoff 400ms、590ms終端。鉤縄は腰の鉤・握りの取付点とゲームの縄線を使い、矢の焼き込みは射撃に限定。左手の弓と右手の弦。隣接／斜めで逆走弾0。 |
| `gard` → [gard](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/gard/build_model.py) | 初期編成・広間 p_gard | B `idle` `breathe` `walk` `attack` | 冒険者85%。足裏。1マス・支持なし | hammer_impact f5 540ms、960ms終端。押し・転動・転倒の開始を打点に合わせる。左盾・右槌。敵、箱、岩、柱で同じ重打撃。 |
| `sena` → [sena](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/sena/build_model.py) | 初期編成・広間 p_sena/p_sena2（m11前後） | B `idle` `breathe` `walk` `attack` | 冒険者85%。足裏。1マス・支持なし | ice_release f5 580ms、crystal_tip。杖先の焼き込み発光と対象側の氷を分担。水・床・滝・結晶・敵で作用先はsim、杖を下ろして待機。 |
| `tobi` → [tobi](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/tobi/build_model.py) | m3 tb（負傷ゲスト）、加入後の編成・広間 p_tobi | B `idle` `breathe` `walk` `attack` | 冒険者85%。足裏。1マス・支持なし | bomb_release f5 470ms、handoff 530ms、920ms終端。設置は待機と地面の玉で表示。離手と引継ぎの異なる点、f8の次弾、負傷中の固定位置を照合。 |
| `nagi` → [nagi](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/nagi/build_model.py) | m8 出会い前→ゲスト、加入後の編成・広間 p_nagi | B `idle` `breathe` `walk` `attack` | 冒険者85%。足裏。1マス・支持なし | waft f5 500ms、fan_face。風の開始と運搬／風鳴り石を同一時計へ。左手の扇、味方・敵・軽量物・石の作動。距離はsimの結果。 |

### 第2便　通常敵

| ゲームの識別子 → 出力ID | 配置・条件 | 作業とシート名 | 寸法・取付／支持と占有 | イベント・検収 |
|---|---|---|---|---|
| `goblin` → [goblin](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/goblin/build_model.py) | m1・m2・m5・m6 | B `idle` `breathe` `walk`<br>C `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | strike f4 265ms、得物の打点を測る。小鬼の武器と対象の被弾が同期。 |
| `raider` → [raider](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/raider/build_model.py) | m5 | B `idle` `breathe` `walk`<br>C `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | strike f4 265ms、得物の打点を測る。米倉の俵減少と近接ダメージを区別。 |
| `archer` → [archer](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/archer/build_model.py) | m2・m4・m5・m7・m10・m11・m13 | B `idle` `breathe` `walk` `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | arrow_release f5 465ms、arrow_tip、焼込0コマ。同時刻・同一点で矢を渡す。射線、遠距離命中。骨の射手を雪小鬼と区別。 |
| `bat` → [bat](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/bat/build_model.py) | m3・m6・m11 | B `idle` `breathe` `walk`<br>C `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | bite f4 305ms、口先を測る。飛行の影は地表。凍結・落下時の高度を二重加算しない。 |
| `slime` → [slime](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/slime/build_model.py) | m9 | B `idle` `breathe` `walk`<br>C `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | ram f4 365ms、突き出す体表を測る。半透明の胴と実体。凍結でiceblockに移る。 |
| `wisp` → [wisp](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/wisp/build_model.py) | m9 | B `idle` `breathe` `walk` `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | water_release f4 440ms、outlet、焼込0コマ。水上の発射点とゲーム側の水弾を接続。 |
| `golem` → [golem](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/golem/build_model.py) | m3・m4 | B `idle` `breathe` `walk` `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | fist_impact f4 445ms、knuckle。大きな拳で隣マスの初期選択を奪わない。 |
| `snowgob` → [snowgob](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/snowgob/build_model.py) | m7・m8・m10・m14 | B `idle` `breathe` `walk`<br>C `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | strike f4 265ms、得物の打点を測る。近接攻撃。雪上、増援、lite個体のHPを確認。 |
| `wolf` → [wolf](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/wolf/build_model.py) | m8・m10・m12・m13・m14 | A `idle` `breathe` `walk` `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | bite_impact f4 330ms、jaw_front、675ms終端（第1便）。4足の支持、段差、群れの噛み付き。 |
| `icegolem` → [icegolem](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/icegolem/build_model.py) | m10・m11・m12・m13 | B `idle` `breathe` `walk` `attack` | 通常敵100%。根元／足裏・浮遊は地表参照。1マス・支持なし | fist_impact f4 445ms、knuckle。撃破した条件で氷塊が残る。iceBodyを凍結表示に置換しない。 |

### 第3便　物体・仕掛け

| ゲームの識別子 → 出力ID | 配置・条件 | 作業とシート名 | 寸法・取付／支持と占有 | イベント・検収 |
|---|---|---|---|---|
| `crate` → [wooden_crate](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/wooden_crate/build_model.py) | m1・m2・m3・m7・m8・m9・m10・m11・m12・m13・m14 | A `idle` | 支持寸法。底面中央。1・天板+1、積みピッチ8 | 押し・沈下は経路。14×14×8、支持半幅6.5。2箱と2段地形の高さが一致。 |
| `block` → **stone_block**（新規） | m4・m11 | D `idle` | 支持寸法。底面中央。1・平坦な天板+1 | 押引・水没はsim。石材の継ぎ目と平天板。木箱、装飾岩、転動大岩と識別。 |
| `crack` → **cracked_rock**（新規） | m3・m4・m7・m11・m12 | D `idle` `high` | 実障害高。底面中央。1・h=2/3、踏面なし | shatterで粉塵・消失。idle=2段、high=3段。封印の発光はonに応じゲーム合成。m12 ckA。 |
| `rubble` → **rock_rubble**（新規） | m3・m7・m12の破砕後 | D `idle` `high` | 支持寸法。底面中央。1・rh=1/2 | shatter後にsimが生成。支持中心Z=8/16。rubble:falseでは生成なし。雪の山は別外観。 |
| `boulder` → [boulder](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/boulder/build_model.py) | m5・m6・m10・m12・m13 | B `idle` `roll` | 原型XYZ等方。接地補正後の底面。1障害・支持なし | 転動距離と半径8.5、接触／落下はsim。17×16.5×16。原型PNG104セルと照合、拾う胴高22。 |
| `pillar` / `beam` → [stone_pillar](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/stone_pillar/build_model.py) | m6／転倒後 | A `idle` `topple` `fallen` `beam` | 支持寸法。底面と前縁(0,7,0)。直立1障害3段、梁ごと1・支持+1 | 押す打点→600ms、ev.beams。長さ42、直立24、踏面8。0～2本は衝突前の姿勢→粉塵と実梁、3本はfallenから各beam。 |
| `chest` → [treasure_chest](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/treasure_chest/build_model.py) | m1・m2・m3・m4・m7・m8・m9・m11・m12・m13 | B `idle` `opening` `open` | 原型XYZ等方。底面中央、蓋軸(0,-5,6)。1・通過・支持なし | collect→opening→open。17×11.5×11。8コマ500msで104°、胴高15を固定。報酬1回。 |
| `anchor` → [iron_ring](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/iron_ring/build_model.py) | m1・m2・m3・m7・m8・m11 | A `idle`<br>C `freestanding` | 取付・作用点基準。設置原点・mount/hook/aperture。1・通過 | 鉤縄の終点hook。壁付は既存。背面に壁がない配置には台座付き、同じ接続点と作用範囲。 設置表で選び、m1の輪を含め鉤の接続点に誤差1px以内。 |
| `target` → [archery_target](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/archery_target/build_model.py) | m2・m4・m11 | A `idle` `hit` | 取付・作用点基準。取付座・盤中心。1・通過 | 命中でhit保持。使用後も奥の床を選択可能。中心と倒れた向きを照合。 |
| `door` → [ruin_gate](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/ruin_gate/build_model.py) | m2・m4・m11 | C `idle` `lifting` `open` `idle3` `lifting3` `open3` | 実障害高。門脚・格子ガイド。1・閉h=4/3、開は通過 | 昇降終了はopen、灯はflags/runeBy。既存jambs/grilleを使い無灯の下地と灯接続点。4段は4/6灯、3段はm2無灯。担当色合成。 |
| `bridge` → [drawbridge](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/drawbridge/build_model.py) | m7・m8 | A `idle` `lowered`<br>C `lowering` | 支持寸法。hinge、near_lip/far_lip。downのcellsのみzに支持 | lowerで一回降ろす。既存軸(+X)、90°→0°の中割、板端は対岸の実床へ。m7/m8とも1区画。 |
| `lever` → [hook_lever](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/hook_lever/build_model.py) | m4・m7・m11 | A `idle` `pulled` | 取付・作用点基準。底面・取っ手。1障害、支持なし | 引き鉤が取っ手に着きpulled。m4の封印、m7の橋、m11の担当灯と一致。 |
| `crystal` → [frost_crystal](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/frost_crystal/build_model.py) | m4・m11 | A `idle` `lit` | 取付・作用点基準。台座・結晶中心。1障害2段 | 凍結作用でlit。作動済みの結晶と床の候補を区別。 |
| `statue` → [stone_statue](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/stone_statue/build_model.py) | m4 | A `idle` | 取付・作用点基準。台座中央。1障害2段 | なし。m4の梟像をm14の風の石と区別。 |
| `statue.windstone` → **sleeping_windstone**（新規） | m14 | D `idle` | 取付・作用点基準。石の底面。1障害2段 | 衝突の粉雪はゲーム。m14 ws。眠る祠の石。作動するchimeとは異なるシルエット。 |
| `chime` → [wind_chime](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/wind_chime/build_model.py) | m8・m11・m14 | A `idle` `ringing` `rung` | 取付・作用点基準。底面・ring_fx。1障害2段 | 風でringing、rungに保持。m8風車、m11の灯、m14霜解除がsimと同期。 |
| `icicle` → [hanging_icicle](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/hanging_icicle/build_model.py) | m7・m11・m13・m14 | A `idle` `falling` | 取付・作用点基準。棚の取付点・先端・着地点。直下の通行は地形に従う | 落下時に歯を世界補間。fallingは歯だけの静止部材。落下時は原点から移動し、着地後に水面・氷塊・消失をsimに合わせる。 |
| `icepillar` / `iceblock` → [ice_pillar](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/ice_pillar/build_model.py) | m14／各依頼の氷塊生成 | A `idle` `broken` | 支持寸法。底面・破砕点。直立1障害3段、brokenは1・支持+1 | 破砕、氷塊の生成はsim。brokenの支持中心(0,0,8)・半幅4を検査。凍結生成、氷人形跡、つらら跡も同じ氷塊。衝突消失時は破片のみ。 |
| `snowball` / `rubble.snow` → [snowball](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/snowball/build_model.py) | m9・m10・m12・m14／停止・衝突後の雪山 | A `idle` `roll1` `size2` `roll2` `size3` `roll3` `mound` | 支持寸法。底面、転動中心・頂。各サイズとも1障害、山だけ支持+1 | 深雪で増大、移動距離で転動。半径5/7.5/9.5、終端の水・山・谷と1マス占有を照合。 |

### 第4便　NPC・護衛

| ゲームの識別子 → 出力ID | 配置・条件 | 作業とシート名 | 寸法・取付／支持と占有 | イベント・検収 |
|---|---|---|---|---|
| `mimoza` → [mimoza](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/mimoza/build_model.py) | 受付・常駐 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。花と顔が受付越しに読める |
| `dora` → [dora](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/dora/build_model.py) | 依頼報告・常駐 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。帳面と机の選択 |
| `tonbo` → [tonbo](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/tonbo/build_model.py) | 鍛冶・店・常駐 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。手の槌と金床の位置 |
| `hans` → [hans](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/hans/build_model.py) | m1後・広間 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。帽子と顔 |
| `kid` → [kid](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/kid/build_model.py) | m2後・広間 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。ペックの身長差 |
| `miner` → [miner](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/miner/build_model.py) | m3 m1／広間 bolo（m3後） | B `idle` `breathe` `walk` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。下段まで退避、ダンとIDを分離 |
| `miner` → [dan](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/dan/build_model.py) | m3 m2／広間 dan（m3後） | B `idle` `breathe` `walk` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。同じkでも個体をダンに解決 |
| `elder` → [elder](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/elder/build_model.py) | m5後・広間 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。杖と衣の輪郭 |
| `turu` → [turu](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/turu/build_model.py) | m7後・広間 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。手ぬぐいを残す |
| `hiba` → [hiba](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/hiba/build_model.py) | m8後・広間 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。里長の杖と輪郭 |
| `fisher` → [fisher](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/fisher/build_model.py) | m9 fa／広間 gohei（m9後） | B `idle` `breathe` `walk` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。救助移動と父子の体格差 |
| `mitsu` → [mitsu](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/mitsu/build_model.py) | m9 fb／広間 mitsu（m9後） | B `idle` `breathe` `walk` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。救助歩行、父と別の頭頂位置 |
| `otane` → [otane](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/otane/build_model.py) | m9帰還の会話顔のみ。PEOPLE.whenは常にfalse | B `idle` | NPC試校85%。足裏。盤面実体なし | なし。顔は静止から切出し。静止から顔枠を切り出す |
| `hanzo` → [hanzo](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/hanzo/build_model.py) | m10後・広間 | B `idle` `breathe` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。番頭の顔 |
| `rou` → [rou](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/rou/build_model.py) | m12護衛／広間（m12後） | B `idle` `breathe` `walk` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。先導・到着・護衛HP |
| `kinu` → [kinu](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/characters/kinu/build_model.py) | m12護衛／広間（m12後） | B `idle` `breathe` `walk` | NPC試校85%。足裏。1マス・支持なし | なし。顔は静止から切出し。被害・到着と失敗条件 |

### 第5便　ボス

| ゲームの識別子 → 出力ID | 配置・条件 | 作業とシート名 | 寸法・取付／支持と占有 | イベント・検収 |
|---|---|---|---|---|
| `turtle` → [turtle](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/turtle/build_model.py) | m6 | B `idle` `breathe` `walk` `attack` `flip` `overturned` `struggle` `right` | ボス原型100%。4足／転覆時は接地した甲羅。1マス・視覚の張出しのみ | slam_impact f6 670ms。転覆開始・復帰はsim。腹を上にflip→struggle、停止比較overturned、right→breathe。甲羅との接地。 |
| `boar` → [boar](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/boar/build_model.py) | m14 霜鎧あり | B `idle` `breathe` `walk` `attack` `aim` `launch` `sprint` `brake` `collide` `dizzy` `recover` | ボス原型100%。4足／転覆時は接地した甲羅。1マス・視覚の張出しのみ | tusk_impact f5 495ms／charge_start f2 190ms。接触・停止はsimの経路終端。aimの末尾保持、加速→疾走→停止または衝突→目回し→復帰。両外観でセル・時刻・位相・イベントを一致。 |
| `boar` → [boarbare](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/monsters/boar/build_model.py) | m14 furOff後 | B `idle` `breathe` `walk` `attack` `aim` `launch` `sprint` `brake` `collide` `dizzy` `recover` | ボス原型100%。4足／転覆時は接地した甲羅。1マス・視覚の張出しのみ | tusk_impact f5 495ms／charge_start f2 190ms。接触・停止はsimの経路終端。aimの末尾保持、加速→疾走→停止または衝突→目回し→復帰。両外観でセル・時刻・位相・イベントを一致。 |

### 第6便　建物・屋外

| ゲームの識別子 → 出力ID | 配置・条件 | 作業とシート名 | 寸法・取付／支持と占有 | イベント・検収 |
|---|---|---|---|---|
| `deco.tree` → [roadside_tree](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/roadside_tree/build_model.py) | m1・m2・m4・m5 | A `idle` | 基部と張出しを個別照合。幹元。1障害・支持なし | なし。樹冠が隣マスへ張り出しても幹と床の候補を維持。 |
| `deco.snowtree` → **snowy_conifer**（新規） | m7・m9 | D `idle` | 基部と張出しを個別照合。幹元。1障害・支持なし | なし。雪の積もる針葉樹。雪地形でも層と幹を読む。 |
| `wagon` → [covered_wagon](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/covered_wagon/build_model.py) | m1・m2・m3・m4・m5・m6・m7・m8・m9・m11・m12・m13 | A `idle` | 基部と張出しを個別照合。車軸下・接地点。1障害・支持なし | 到着演出はsim。轅の隣を通れる。護衛・救助の退避先。 |
| `deco.house` → [village_house](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/village_house/build_model.py) | m5・m8・m9・m10 | A `idle` | 基部と張出しを個別照合。土台・入口。1障害・支持なし | なし。庇の奥の隣マスが選べる。 |
| `deco.granary` → [rice_granary](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/rice_granary/build_model.py) | m5 | A `idle` `sacks2` `sacks1` `sacks0` | 基部と張出しを個別照合。土台・俵位置。1障害・防衛マスは別 | st.raid.sacksで切替。同じ土台上で3/2/1/0俵、盗みと枚数が一致。 |
| `deco.windmill` → [village_windmill](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/village_windmill/build_model.py) | m8 | A `idle` `turn` `full_turn` | 基部と張出しを個別照合。土台・羽根軸。1障害・支持なし | runeCountで停止／回転／全作動。軸を固定し羽根と遠景の選択を分離。 |
| `deco.pumpkin` → **field_pumpkin**（新規） | m1 | D `idle` | 基部と張出しを個別照合。畝の実の底。1障害・支持なし | なし。畑で識別できる大きさ。棚の収集品は別表示。 |
| `deco.fence` → **field_fence**（新規） | m1・m5 | D `idle` | 基部と張出しを個別照合。杭元中央。1障害・支持なし | なし。隣接地形の高さと向き、柵の隙間を確認。 |
| `deco.rock` → **road_rock**（新規） | m2・m3・m4・m5・m7 | D `idle` | 基部と張出しを個別照合。岩底。1障害・支持なし | なし。動かせない低い小岩。押せる大岩と識別。 |
| `deco.cart` → **quarry_cart**（新規） | m3 | D `idle` | 基部と張出しを個別照合。車輪の接地点。1障害・支持なし | なし。鉱山用の小車、荷馬車や木箱と識別。 |

### 第7便　広間

| ゲームの識別子 → 出力ID | 配置・条件 | 作業とシート名 | 寸法・取付／支持と占有 | イベント・検収 |
|---|---|---|---|---|
| `deco.board` → [quest_board](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/quest_board/build_model.py) | 広間 | A `idle` `notes2` `notes4` `notes5` `notes6` | 広間実配置。脚元・掲示面。1障害・支持なし | 新着光はfreshCount。idleは3枚。開いている依頼数+2を2～6枚に制限。 |
| `deco.counter` → [reception_counter](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/reception_counter/build_model.py) | 広間 | A `idle` | 広間実配置。counter1・客側・職員側。counter1/2の2マス障害・支持なし | なし。1台を一度描き、両IDで受付を開く。ミモザの顔を確認。 |
| `deco.shelf` → [display_shelf](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/display_shelf/build_model.py) | 広間 | C `empty` | 広間実配置。底面・各段の展示座標。1障害、展示用取付点に歩行支持なし | 取得順をゲームから受け取る。2列6点、3列9点、4列17点。17個目の置き場所まで用意。見本3品を焼き込まない。 |
| `deco.table` → [guild_table](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/guild_table/build_model.py) | 広間 | A `idle` | 広間実配置。脚元。各1障害・支持なし | なし。table1とtable2に同じ1台を別々に置く。 |
| `deco.desk` → **guild_desk**（新規） | 広間 | D `idle` | 広間実配置。脚元・書類。1障害・支持なし | なし。ドーラの長方形の執務机、帳面と筆記具。丸卓と区別。 |
| `deco.hearth` → [guild_hearth](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/guild_hearth/build_model.py) | 広間 | A `idle` | 広間実配置。炉底・fire。1障害・支持なし | 同一時計の炎を炉奥に合成。薪のみの台と発光を採用。炉口の前縁より奥に炎は一つ。 |
| `deco.anvil` → [smith_anvil](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/smith_anvil/build_model.py) | 広間 | A `idle` | 広間実配置。切株底面・打面。1障害・支持なし | 火花を打面に合成。店への操作と隣の鍛冶屋。 |
| `deco.barrel` → [cider_barrel](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/objects/cider_barrel/build_model.py) | 広間 | A `idle` | 広間実配置。樽底面。1障害・支持なし | なし。広間の会話対象、樽上は非支持。 |
| `deco.banner` → **guild_banner**（新規） | 広間 | D `idle` | 広間実配置。吊棒・紋章面。1障害・支持なし | ランク星1～7はゲーム合成。青い吊旗。星7個まで全視点、進行旗とは別形状。 |

## 特別な引き渡し条件

- **原型の大岩・宝箱**はGUILDWARDの[生成コード](https://github.com/shioa2006-game/GUILDWARD/blob/a8ee1d7a8ebaa4669df0f4e13484cc65d4cdb0a4/tools/rendering-lab/object_art.py)で同じ原型と姿勢を再撮影している。原型NPZとobject.jsonから等方格子で描き、原点を保って再パックする。宝箱idleセル34×32／アンカー(17,23)、opening/openは48×43／(24,34)、正面静止30×23不透明px。大岩idleは32×32／(16,27)、rollは32×33／(16,28)、正面静止30×28不透明px。セル変更時も同一原点で全方向・全姿勢のRGBAを公式見本と突合する。1.0ではPNGと機械可読な正本JSONを専用納品する。
- **状態解決**は外観だけを共有する。m3のm1:miner＝ボロ、m2:miner＝ダン。m8のナギ・m3負傷トビは冒険者と対応を共用。広間のp_sena/p_sena2は同じ人物。m6の転覆とm14の目回しは別姿勢。猪はfurOff切替中も同一クリップの時刻・位相・作用点を引き継ぐ。aimは最後の姿勢を保持。猪のcollideからdizzyへ入りrecoverで戻すのはsimの状態に従う。
- **展示棚**は既存emptyの2列6点と3列点から拡張する。0～6品は2列、7～9品は3列、10～17品は4列。4×4を越える17品目も実際に置ける段・座標を提供し、1/6/7/9/10/16/17品の配置見本を添える。順序・17品の小絵はGUILDWARDが所有。受付はcounter1から隣のcounter2まで1台。依頼板の新着・門の担当色・風車の作動数は実進行で合成する。
- **リコの近距離**は元の焼き込み矢先の前方約22.38→85%でも約19.02、隣接中心は14。残距離が逆なら400msで直接命中、逆走弾を発行しない。素材の越境が残る条件を原寸で渡す。矢なし版は実ミッションで必要になった場合の追加候補。ガルドの押す専用動作、歩行の全面改作、短梁向けの追加転倒、全攻撃の一律短縮は今回の注文外。

### GUILDWARDで用意するもの（E）と除外（F）

- `plate`（m4・m8・m11）。床に沿う未作動／作動の印。載る物体と同じ支持面。
- `fall`（m3・m12）。流れ／凍結。両端(x,y,z),(bx,by,bz)、凍結後の氷リンクに可変長で接続。
- `torch`（m2・m3・m4・m6・m11）。松明の棒と炎。取付高fz、灯りは仮想時計。
- `den`（m12）。hide・波のねぐら。通行可、発生した個体・波に対応して印を消去。
- `st.setBomb`（設置発破解禁後）。地上の玉・導火線を投擲と同意匠で合成。爆発・消去を既存イベントで処理。
- `deco.flagdeco`（広間）。flag_m5（緑）、flag_end・flag_end2（赤）。竿＋揺れる三角旗を世界に置く。
- `terrain`（14依頼・広間）。全床材・崖・谷・水・氷・雪・壁・敷物・背景、沈下後の飛び石、滝や橋への接続。
- `links`（縄・凍結・高低差）。両端・段数で描く。移動可能セル・護衛経路・地形作用をsimと照合。
- `combatFX`（全戦闘）。矢・水弾・氷術・風・縄・爆風・霜の脱落・粉塵・被弾・凍結・KO・退場。HPや被害はsim。
- `HUD`（全画面）。足元、影、予告・HP・押す方向・移動可能域・灯・取得結果・編成顔。simと同世代の候補。
- `guildFX`（広間）。星1～7、新着光、炉の炎と火花、収集品の光、章終了演出。
- 広間収集品17種は既存drawTrophyから取得順に表示。IDは `pumpkin`、`flag`、`stone`、`tablet`、`banner`、`shell`、`oldbook`、`vane_s`、`vane_g`、`teacup`、`windmill`、`fish`、`pass`、`tablet2`、`wolfscarf`、`boartusk`、`iceflower`。
- Fは14面に配置／生成のないexit・lantern・宝箱page系、棚の見本品入りidle、炉の焼込炎lit、会話専用オタネの呼吸、研究GIF・標準24°・一般作例・将来章。加入前後に同一人物の重複出力は不要。

## 作業順と検収

最初に冒険者のリコとAの箱・梁で85%の足元、弓・歩幅を往復検査し、同じ規約で5人を完了する。通常敵で攻撃アダプターを広げ、既存アトラスで早く検収できる仕掛けを先に納める。C/Dの門・不足物はこの間に制作を始める。護衛NPC、大亀／猪の全状態、屋外、広間の順に引き渡す。Aの参照見本は別便の納品数に加算しない。

旧版の再現基点はSpriteStackルートで次のコマンド。これは8素材対応の0.1 exporter。正式担当は `profile.py` の対象定義、`sources.py` の人型・四足・各研究モデルの姿勢取得、`sheets.py` の固定セル保存を再利用し、異なるリグ・原型比率・85%・ソケットに必要な処理を追加する。正式版の各便の正確な生成／検査コマンドを同梱する。[旧レシピ](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/aa5ba4294e48360092df8afe242fb8ef4e313beb/guildward-lab/gw30/REPRODUCE.md)

```powershell
.\.venv\Scripts\python.exe -m exporters.guildward --profile gw30 --assets wooden_crate rico gard tobi wolf boulder stone_pillar treasure_chest --out .phase1/gw30-reference
```

既存アダプターには次の制約がある。セナのattackは既存原型のglow/burstを含み、0.1のbipedはそこで例外を返す。共通ベイクの術の部位・発光をgw30でも同じ時刻に重ね、crystal_tipで対象側の効果へ接続する。ナギは `characters/nagi/waft.json` がattackの原本。NPCにはattack定義のない原型もあるため、待機だけを出す際にattackのキーを参照しない。石柱の梁・棚のempty・氷柱のbroken・つららのfallingなどの単一姿勢は、見た目の動きにかかわらずneutral形式を使う。アトラスの全キーは便ごとに選別する。

1. 表の組数・状態参照・8方向・全PNGとJSONのハッシュ・可変セルと実寸、全列の透明余白とアンカー、有限正値の時間、ループ・単発終端を検査する。生成し直して照合。Aの再パックは全クロップのRGBAと原点相対offsetを元と突き合わせる。
2. 全8視点で左右、世界4方位、接地・支持・武器／引継ぎ座標（丸め後の各軸差≤1論理px、ズーム100%）を照合。時間は0始まりコマの累積時間に一致。飛翔物の二重表示・逆走、箱の浮き、架空の梁を0件にする。Dの欠け／用途判別、Cの新ソケット・新状態は実マス相当の原寸で個別に確認する。
3. 便ごとの原寸／通常倍率、足元と作用点の重ね図、単発終端、エラー・未確認条件、PNG/JSON実バイトと展開RGBA総量を添える。GUILDWARD側で14面と広間を遊んで採否を検収する。制作側の比較用配置を本編配置に取り込まない。
