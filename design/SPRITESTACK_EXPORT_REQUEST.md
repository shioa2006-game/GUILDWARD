# SpriteStack開発担当へ　GUILDWARD Rendering Lab 第1便

## 依頼と対象版

GUILDWARDは640×360で戦場を描くCanvas 2Dのマス制戦術ゲームです。45°刻みでカメラを回しても、冒険者の左右の装備、足場、攻撃予告と選択対象が一致するかを試します。**代表8種だけ**を専用の比較出力先へ納品してください。既存の公開ギャラリーには利用者がいるため、ゲーム用のベイクは別プロファイルにしてください。制作元のモデル・リグ・生成コード・専用エクスポーターはSpriteStackで管理し、GUILDWARDにはPNG、JSON、検査結果と再現情報を渡します。

| 基準 | 値 |
|---|---|
| 受入仕様 | `gw-render-lab/0.1`（人間評価前） |
| GUILDWARD | `33a95bfbedd7ec8883791dbf10622bade3dbfd2b`、v0.8正式バランス |
| 調査したSpriteStack | `61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983`。納品時は実際にベイクした生成元とexporterのコミットを記録 |
| 正本の位置 | 人物 `characters/<id>/`、狼 `monsters/wolf/`、物体 `objects/<id>/`。公開メタデータ `docs/assets/<id>/`、登録 `docs/catalog.js` |

## 焼くときの物差し

**`gw30` を全8種に共通適用する。** ワールドの整数 `(x,y)` はマス中央、`z` は高さの段数。原型Xは本人の左、Yは正面または標準進行、Zは上。画像は右・下が正。足元・設置原点は (0,0,0)。地面14×14モデル単位＝1マス、正規化後の高さ8＝1段。仰角30°、横方向の投影密度 `P=32/(14√2)`（約1.61624 px/単位）、カメラ奥行き方向は `P/2`。正規化したZは投影後1論理px/単位。14角の床を斜めから見ると32×16px、正面なら約22.63×11.31px。1段で必ず8px上がる。

**二重換算に注意。** 原型のポーズと接地を解いてから、石柱・大岩・宝箱だけは `g=8/14`、他5種は `g=1` で原型Zを正規化。任意のモデル点 `(X,Y,Z)` の画像アンカーからの差分は以下。既存Rendererを使うなら姿勢後の格子Zを `g/(P cos30°)` 倍して30°で正投影する。PNGを後から縦につぶすと自己遮蔽・接地の輪郭までずれる。旧原型の支点・発動点・`bounds_xyz_by_frame` は同じ原型単位で提供し、gをmanifestに書く。ゲーム内点 `Δworld=(worldX/14,worldY/14,gZ/8)` には描画器用の追加係数を掛けない。

~~~text
dx = P (X cosθ + Y sinθ)
dy = P sin30° (−X sinθ + Y cosθ) − g Z
~~~

方向0～7は `S, SW, W, NW, N, NE, E, SE`、モデルから見たカメラヨーθは順に `0,−45,−90,−135,−180,−225,−270,−315°`。Sはモデル正面+Yが手前。本人の左手はこの視点の画面右。各方向を立体から個別に焼く。ミラーは不可。GUILDWARDの旧初期視点はモデル正面が世界+yの時に **SW**。Eキーで回す回数k、設置方位h（+y=0、+x=2、−y=4、−x=6、1刻み45°で+x側）のとき、ゲームは `mod(1+k−h,8)` を選ぶ。例として初期視点で世界+xを向いたリコは **SE**、1回Eで **S**。装備原点は世界向きに一度だけ回し、同一画像の矢先と突き合わせる。

## ファイル・時間の契約

- 配布ルート `guildward-lab/gw30/` の直下に `manifest.json`、`<assetId>/` ごとにRGBA透過PNGとUTF-8 JSON。相対パス、小文字、画素は最近傍で原寸。影、床、選択輪、HP、クリック領域は画像外。方向全体で安定した足元/底面の画像アンカーを持ち、必要な余白はセル側で確保する。
- 下表の各語は**PNGとJSONの一組**。`idle` は `idle.png + metadata.json`、他は `<語>.png + <語>.json`。静止（他状態も）は `neutral.cell/anchor/directions`、横1行8列。動作は `animations[語].rows/columns/cell/anchor`、8方向が行、時間が列。全て0始まり。`cell=[w,h]` はクリップごとに変えてよい。アンカーは左上からの論理pxで、描画左上は `round(画面の足元−anchor)`。`state:"closed"` のような意味名とファイルキー `idle` は区別する。
- 研究用アトラス `docs/studies/objects01/game.png, game.json` から同一条件の物体を再利用できる。`[asset/state][方向][frame].rect` を切り出し、出力セルの `anchor+offset` に貼る。方向・支点・各コマのRGBA（アンカー相対で余白を除く）とgが一致すれば再ベイクは不要。時間、終端、支持面は元のモーション/状態JSONと対にし、配布JSONのcameraを今回の実値に更新する。
- `durations_ms` は列ごとの正の実時間、存在すれば `fps` より優先。省略時は有限正値の `fps`。`loop` を明記、単発は `next` または `hold_last`、人物の通常攻撃は終了後 `breathe`。`phase_names/contact/suggested_forward_per_frame_model_units`、物体の `geometry/placement/rotation` と動作角を保持。ギャラリーの表示用リピート、GIFの丸め時間は納品時間に使わない。
- `events[].frame`、`time_ms` は0始まりと経過ms（先行コマの時間の和）。原型の `position_model_xyz,direction_model_xyz`、既存の `direction_by_row` を保持。`baked_projectile_frames` は発動コマから飛翔像を含む連続列数。ゲーム側の弾はその次の境界から。発動位置と最後に焼いた矢先/玉中心が異なる場合は `handoff_model_xyz` を追加する（原型ローカル、姿勢後）。これで矢/玉を同じ地点から継げる。命中、ダメージ、成長、占有の変更はゲームが一手単位で既に確定している。
- `manifest.json` の必須フィールドは `spec,source_commit,recipe,projection,assets`。`projection` は下記と同じ。`assets` のキーはSpriteStack ID、`source_z_to_model` は各素材のg、`sheets` は表の全語をキーとした2パス配列。下記は構造例の抜粋であり、生成元に指定するのは実作業時のベイク版。ゲーム側が `riko→rico`、`crate→wooden_crate` 等を解決する。

~~~json
{
  "spec": "gw-render-lab/0.1",
  "source_commit": "61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983",
  "recipe": "REPRODUCE.md",
  "projection": {"id":"gw30","pitch_deg":30,"tile_model":14,"step_model":8,"diagonal_tile_px":[32,16],"step_px":8},
  "assets": {
    "wooden_crate": {"source_z_to_model":1,"sheets":{"idle":["wooden_crate/idle.png","wooden_crate/metadata.json"]}}
  }
}
~~~

## 8種の発注明細

全行でgw30・全8方向が必要。静止・待機・歩行・攻撃の順で示す寸法は**公開版の比較基準**。専用出力は各方向で全身と武器が切れない最小限のセルとアンカーをJSONに記録する。立ち姿の真上成分をリコ25、ガルド33.5、トビ31.5px程度として最初に比較する。全員を同じ身長にそろえない。

| ゲームID → SpriteStack ID | 必須の組（静止／動作・終端） | アンカー・動き・イベント | 利用元と提出する検査 |
|---|---|---|---|
| `riko → rico` | `idle, breathe, walk, attack`。呼吸・歩行ループ、9コマ射撃590ms→呼吸 | 靴底。公開の最初3種64角(32,57)、攻撃80角(40,65)。`arrow_release` frame 5=360ms、焼込1コマ、400msからゲームに引継ぐ | `characters/rico/bow-shot.json` と公開 `attack.json`。リグ再投影。左弓/右弦、全方向の矢先と400msの連続、1.406単位/歩行コマの靴底 |
| `gard → gard` | `idle, breathe, walk, attack`。現行重打撃9コマ960ms→呼吸。Labでは押す演出に仮適用 | 靴底。基本64角(32,57)、攻撃100角(50,75)。`hammer_impact` frame 5=540ms。槌頭マーカーと移動方向 | `characters/gard/hammer-strike.json`。再投影。左盾/右槌、槌先の全軌跡、2.052単位/コマ、箱の天板に両足が載る。押し新作は評価後に判断 |
| `tobi → tobi` | `idle, breathe, walk, attack`。投擲10コマ920ms→呼吸 | 靴底。基本64角(32,57)、攻撃104角(52,77)。`bomb_release` frame 5=470ms、焼込1コマ、530ms引継ぎ。再装備frame 8 | `characters/tobi/bomb-throw.json`。再投影。`release_attachments` は手元のmarkerと焼込位置を分離。現設定は `handoff=position+18×direction`（原型）を実コマと照合。引継ぎ・次弾・置き発破で同じ弾を二度描かない。歩幅1.824 |
| `wolf → wolf` | `idle, breathe, walk, attack`。対角の速歩と噛み付き8コマ675ms→呼吸 | 床上の根、対角の前後肢4点。静止/待機64角(32,57)、歩行68角(34,59)、攻撃80角(40,65)。歩幅1.85 | `monsters/wolf/motions.json` と `research/lake_monsters/`。再投影。`contact.diagonal_pairs`、全方向の四足接地と着地を報告。公開攻撃にeventsなし。`bite` 局面frame 4=330msを接触候補として確認、妥当なら `bite_impact` と口元点を付与、異なれば根拠と正しい時刻を報告 |
| `crate → wooden_crate` | `idle` のみ。移動と積載はゲームが描画 | 底(0,0,0)、14×14×8、支持中心(0,0,8)、半幅(6.5,6.5)、積みピッチ8。公開44角(22,32)。イベントなし | `objects/wooden_crate/object.json`、ゲームアトラス照合。上下2箱の底/天板を各方向で記録し、人物の左右足・1段/2段の端と合わせる |
| `boulder → boulder` | `idle, roll`。12位相ループ、停止時に接地した位相を使う | 底原点、半径8.5、中心支点(0,0,8.5)、進行+Y、軸−X。公開48角(24,35)。`floor_adjustment_z` と角度を維持。衝突音は世界移動イベントで再生 | `objects/boulder/object.json` とゲームアトラス。旧Z換算。各位相が最低点で接地、30°間隔、1回転距離 `2π×8.5`。上面は歩行不可 |
| `pillar/beam → stone_pillar` | `idle, topple, fallen, beam`。転倒9コマ600ms→横倒し。梁は独立1マス静止 | 底原点と前縁の支点(0,7,0)を区別。公開160角(80,86)。角度0,2,6,13,23,36,52,70,90°。着地時は元の次から1～3セル、各中心(0,14j,8)正規化、j=1..3 | `objects/stone_pillar/object.json`、`research/objects01a/verify_scale.py`。姿勢後Zを8/14にした連続転倒を主案とし、直立24/踏面8と3梁の合成差を報告。短い剛体案は52°・着地の比較図で足りる。0～2本に制限された着地はゲーム側で別検証 |
| `chest → treasure_chest` | `idle, opening, open`。閉→8コマ500ms→開を保持 | 底中央。蓋の支点(0,−5,6)、軸+X（原型）、0→104°。公開52角(26,36)。画像に取得報酬を焼かない。開始はゲームの `collect` | `objects/treasure_chest/object.json`、ゲームアトラスを旧Z換算で照合。最初/最後の姿勢をidle/openとアンカー相対RGBAで比較、開いた後は閉じない |

**合計26組**（人物・狼16、箱1、岩2、柱4、宝箱3）。カメラ24°の対照は既存公開物を参照でき、別の全セットの制作は不要。柱は8種の中で分けてレビューし、箱と人物の接地を先に判定する。

## 再現と検収

1. 出発点は `research/GUILDWARD_ASSET_SCALE_GUIDE.md`、`docs/studies/objects01/guildward-scale.json`、`research/objects01/game_projection.py`。人物は `research/adventurers/README.md, ATTACKS.md`、狼は `research/lake_monsters/README.md`、物体は `objects/README.md` の対応するベイク・検証入口を使う。人物の研究用ゲーム画面は足元だけを差し替えた例がある。専用出力では体・武器・マーカーもgw30にそろえる。
2. 新しい出力先を取る一括コマンドをSpriteStack側で用意し、納品物の `REPRODUCE.md` に実際に動いたコマンドを貼る。入力にはこの8 ID、投影ID、クリップ一覧、レシピ版、変換順、出力先を含める。Python/NumPy/Pillowの実版、ソースSHA、設定パス、使用した固定seed（該当時）、比較元アトラスと採用セルも記録。同一条件で新規ディレクトリへ再出力し、デコードRGBAと正規化JSONが一致すること。
3. `node research/verify_catalog.cjs` は既存登録の検証用。入力に応じ `research.verify_character / verify_walk / verify_attack`、`research.lake_monsters.verify`、`research.verify_objects`、`research.objects01a.verify_scale` の該当検査と、専用プロファイルの検査を行う。標準24°に対する回帰値をそのまま30°の合格値にしない。台帳への公開登録は納品条件に含めない。
4. 検査結果は `VALIDATION.md` に素材・状態別に記載。PNG/JSONの存在・寸法、連続8方向、空セル・端での欠け、足/底/取付点の位置、時間配列と末尾挙動、イベントの前後1コマ、発動点・引継ぎ点、支持点の投影差（丸め後1論理px以内）を含める。左右装備は部位ID・持ち手と各方向の原寸で照合し、体の裏の自然な遮蔽は許容。歩行は動く床と支持足を重ね、狼は四足、柱は1～3区画の接続と終端を確認。1×の8方向一覧と必要な前後コマ/短い動画を添え、FAIL/WARNING/SKIPを理由付きで記録する。
5. 引渡しは相対配置を保った出力ディレクトリ一式、manifest、26組、実行手順・検査結果、ファイルハッシュと原寸比較。格納先の候補は[GUILDWARDリポジトリ](https://github.com/shioa2006-game/GUILDWARD)直下の `assets/spritestack/gw30/`。JSONから直接起動用のclassic JSを作るのはGUILDWARD担当。配布版は外部Pagesを必要としない。

採否を保留するのは人物サイズとテンポ、押しに槌を使う自然さ、柱の変形と短い橋の着地、床の読みやすさ。第1便を小さなゲーム盤面に置き、人間が判断してから全章用の仕様版と素材数を決めます。
