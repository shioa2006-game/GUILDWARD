# 第一章・第二章のアセット対応表

調査当時のゲームSHAは旧リポジトリのもの。独立後の同一ツリーは [旧新コミット対応表](../migration/commit-map.tsv) で参照できます。

調査時点はゲーム `33a95bfbedd7ec8883791dbf10622bade3dbfd2b`、SpriteStack `61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983`。ゲームの `D21.MAPS.m1…m14/HUB/PEOPLE` の実配置、`S21.HERO/ENEMY/surface`、動的に生じる物体、`drawObj/drawDeco/drawTrophy` を、台帳とディスク上のPNG・JSONに照合した。今回の数え方ではGUILDWARD所属または候補は60 ID、基本176シートと猪の11差分。一般作例や研究だけの画像は素材IDを水増ししない。[配置](../js/data.js) ／ [動的状態](../js/sim.js) ／ [固定版台帳](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983/docs/catalog.js)

**表の読み方**　「既存」は列挙した標準ビューの実ファイルあり。「一部」は不足する状態・接続点等あり。「未制作」は今回の台帳・公開先・object原型に対応専用品なし。「未確認」は候補の転用可否を実機で判定するもの。いずれもv0.9採用済みを意味しない。「再投影」は元モデル・動作を使い `gw30` で専用出力、「アトラス照合」は研究用の30°出力を先に照合し、一致なら再パック、外れた状態だけ再生成。「制作」は後工程の候補。依頼が同じでもインスタンスIDと描画種別 `k` を別に保持し、名前や登場順に依存しない。

## 冒険者

全員の基本4種は `idle/breathe/walk/attack`。戦闘不能・被弾等の共通状態は後表。広間、編成・会話・店・加入の画像は同じIDの静止切出しを別枠に配置する。

| ゲーム内ID（別の登場ID） | SpriteStack ID | 必要動作・状態 | 公開状況・不足 | 再生成・注意 |
|---|---|---|---|---|
| `riko` | `rico` | 待機・歩行・射撃・縄/引き鉤 | 基本4既存。縄専用は一部不足 | 再投影。左手に弓、右手は弦。縄の線・フック先を矢と区別 |
| `gard`（`p_gard`） | `gard` | 待機・歩行・押す・柱を倒す | 基本4既存。槌の重打撃、押し専用クリップなし | 再投影。左盾/右槌。実証では押しの接触に既存打撃を当て、押す表現の採否を記録 |
| `sena`（`p_sena/p_sena2`） | `sena` | 待機・歩行・氷術、床/滝/敵を凍結 | 基本4既存。`ice_release` | 再投影。杖先の発光、ゲーム側の凍結範囲・到達先を別表示 |
| `tobi`（m3 `tb`、`p_tobi`） | `tobi` | 待機・歩行・投擲、負傷中の発破、設置 | 基本4既存。専用負傷・設置姿勢は一部不足 | 再投影。`bomb_release` と持ち直す次弾を分離。置いた玉は世界物体 |
| `nagi`（出会い前・`p_nagi`） | `nagi` | 待機・歩行・あおぐ、味方/敵/物・風鳴り石 | 基本4既存。専用扇動作 | 再投影。扇は本人の左、風の到達距離はsimの値 |

## NPCと護衛

「待」は静止 `idle` と待機 `breathe`、「歩」は `walk`。広間で止まる人に歩行を一律要求しない。会話のキー、マップ内の実体、外見の解決は別。原則は全行再投影、顔枠は一貫した角度・上半身領域で確認する。

| ゲーム内の実体／k | SpriteStack ID | 必要動作・状態 | 公開状況 | 再生成・固有注意 |
|---|---|---|---|---|
| `mimoza` | `mimoza` | 待・受付・会話 | 既存 | 再投影。受付の後ろでも頭と選択を残す |
| `dora` | `dora` | 待・報告 | 既存 | 再投影。机の奥・依頼帳 |
| `tonbo` | `tonbo` | 待・店 | 既存 | 再投影。金床と手の槌を区別 |
| `hans` | `hans` | 待・会話 | 既存 | 再投影。帽子を顔枠に収める |
| `kid` | `kid` | 待・会話 | 既存 | 再投影。表示名ペック |
| m3 `m1:miner`／広間 `bolo:miner` | `miner` | 待・救助歩行・退避 | 既存（待/歩） | 再投影。ボロ。依頼ID `m1` との混同に注意 |
| m3 `m2:miner`／広間 `dan:miner` | `dan` | 待・救助歩行・退避 | 既存（待/歩） | 再投影。`(map,id)` 優先でダンに解決する |
| `elder` | `elder` | 待・会話 | 既存 | 再投影。ヨシノの杖 |
| `turu` | `turu` | 待・会話 | 既存 | 再投影。表記ツル |
| `hiba` | `hiba` | 待・会話 | 既存 | 再投影。里長、杖 |
| m9 `fa:fisher`／広間 `gohei:fisher` | `fisher` | 待・救助歩行 | 既存（待/歩） | 再投影。父のゴヘイ |
| m9 `fb:mitsu`／広間 `mitsu` | `mitsu` | 待・救助歩行 | 既存（待/歩） | 再投影。ミツ。父と別の高さ |
| `otane` | `otane` | 会話顔 | 既存（待） | 顔枠用を検収。広間の登場条件は常にfalse |
| `hanzo` | `hanzo` | 待・会話 | 既存 | 再投影。関所の番頭 |
| `rou` | `rou` | 待・護衛歩行・被害/到着 | 待/歩既存、被害は合成候補 | 再投影。護衛HP・次の移動先を優先表示 |
| `kinu` | `kinu` | 待・護衛歩行・被害/到着 | 待/歩既存、被害は合成候補 | 再投影。救助人数と到着順を旧表示で照合 |

m3のトビと広間の冒険者は前表を参照。ボロとダンは制作記録で公開歩行画像が一致するが、別IDを保持する。物語の手紙や台詞だけの人物に盤面スプライトを割り当てる必要はない。[救助歩行の制作記録](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983/research/guildhall/rescue_walk/README.md)

## 通常敵・ボス

ゲームの敵インスタンス `e1…` はミッションごとに変わるため、通常は `unit.k` で引く。各個体はボスも1マス。下表の「基本」は静止・待機・歩行相当・攻撃が全て公開されている意味。被弾・凍結・退場は後表の対象判定に従う。

| ゲームk / 状態 | SpriteStack ID | 必要動作・状態 | 公開状況 | 再生成・固有注意 |
|---|---|---|---|---|
| `goblin` | `goblin` | 待機・歩行・近接 | 基本既存 | 再投影。`goblin_brute` は別の作例 |
| `raider` | `raider` | 歩行・攻撃・米倉へ接近/盗む | 基本既存、盗み専用なし | 再投影。俵減少は建物側 |
| `archer` | `archer` | 照準・射撃・歩行・待機 | 基本既存 | 再投影。465msで矢を渡す設定。リコの焼込期間を流用しない |
| `slime` | `slime` | 伸縮・移動・攻撃・凍結変化 | 基本既存、氷塊は別 | 再投影。接地幅は姿勢で変化 |
| `bat` | `bat` | 滞空・飛行・急襲・凍結落下 | 基本既存。凍結は合成候補 | 再投影。影は地表、二重の浮上を避ける |
| `golem` | `golem` | 待機・重い歩行・打撃 | 基本既存 | 再投影。輪郭が隣への入力を奪わない |
| `wisp` | `wisp` | 浮遊・水上移動・遠隔 | 基本既存 | 再投影。水面、命中線、消失の区別 |
| `snowgob` | `snowgob` | 待機・雪上歩行・攻撃 | 基本既存 | 再投影。雪上の輪郭、m7の射撃予告 |
| `wolf` | `wolf` | 四足の呼吸・速歩・噛み付き | 基本既存。攻撃に局面名、イベントなし | 再投影。2段差の踏切/着地・群れの胴体選択 |
| `icegolem` | `icegolem` | 待機・歩行・打撃・撃破後氷塊 | 基本既存。氷塊は候補 | 再投影。凍らない敵、別オブジェクト生成を表示 |
| `turtle` | `turtle` | 通常4種・横転・転覆中・もがき・起き上がり | `flip/overturned/struggle/right` まで既存 | 再投影。結果 `flipped` と単発クリップの終了を区別。腹とHPを確認 |
| `boar` | `boar` | 基本・狙い・始動・疾走・停止/衝突・目回し・復帰 | 基本＋`aim/launch/sprint/brake/collide/dizzy/recover` 既存 | 再投影。`aim.hold_last`、突進経路と硬い障害物の予告 |
| `boar.furOff`（描画名 `boarbare`） | `boarbare`（台帳 `boar` のvariant） | 霜なしで上記全11種 | 11組既存 | 再投影。解除時は進行中の同一動作・位相を引継ぎ、霜の脱落をFX合成 |

| 状態のゲーム値/イベント | 対応素材 | 必要表示と不足 | 再生成／受入 |
|---|---|---|---|
| 味方 `ko`、護衛敗北、敵 `ko/gone` | 各人/敵の静止＋表示効果 | 専用倒れ/退場は一部不足。味方は盤面に残し、敵は退場、護衛は失敗を判読 | 既存姿勢とKO印・縮退・消失を実証。通常の立ち絵に見える場合は専用状態 |
| `frozen>0`、`freezeUnit/frozenSkip` | 対応する個体＋氷の覆い | 共通の凍結専用シート未確認 | 体幹形状に氷を重ねモーション停止。`iceBody` や氷塊化を個別に解決 |
| `dmg/clang`、保護・退避 | 個体＋白色/星/数値 | 合成。専用被弾全方向は未確認 | 元PNGのアルファでフラッシュ。HP・予告値を絵から計算しない |
| `flipped/furOff` | 亀の専用状態、猪2外観×目回し | 既存。猪を亀の転覆姿勢にしない | 左右/上下反転に頼らず再投影。霜ありの一時的な隙と恒久解除を分離 |

## 物体・仕掛け

欄内の「1」は対象セル数。「通過」はその物体が `surface` の障害/上面を追加しない意味で、下地自体の通行可否は別。高さは段数。**制作側の視覚的な張出し・踏板・屋根に立てる範囲を追加しない。**

| ゲームk / 条件 | SpriteStack ID | 必要動作・状態 | 公開状況 | 再生成・占有/支持・注意 |
|---|---|---|---|---|
| `crate` | `wooden_crate` | 静止・移動・積載・沈む/破壊 | `idle` 既存 | アトラス照合。1、上+1、積みピッチ8。移動は世界補間 |
| `block` | — | 石のブロック、移動・沈む | 未制作 | 制作。1、上+1。大岩と見分ける平面 |
| `iceblock`（術・氷人形跡・つらら等） | `ice_pillar/broken` 候補 | 滑走・押引・着地・氷床化 | 候補既存、汎用氷塊は未確認 | アトラス照合。1、上+1・滑る。撃破跡を区別する意匠 |
| `crack`／`rubble` | — | ひび岩/封印石→破砕、がれき/消失 | 未制作 | 制作。前者1の障害 `h`、後者1の支持 `rh`。m12は+2のがれき、`rubble:false` は残さない |
| `pillar` | `stone_pillar` | 直立→転倒→横倒し | `idle/topple/fallen` 既存 | アトラス照合。直立1・障害3。前縁支点と最大3マス |
| `beam` | `stone_pillar/beam` | 着地後の個別部材 | `beam` 既存 | アトラス照合。1本1マス、上+1。`ev.beams` の位置のみ |
| `boulder` | `boulder` | 静止・転動・衝突/落下 | `idle/roll` 既存 | アトラス照合。1の障害、歩行不可。位相と接地を進行方向に合わせる |
| `snowball`、`rubble.snow` | `snowball` | 大小1/2/3の静止・転動→山 | `idle/roll1/size2/roll2/size3/roll3/mound` 既存 | アトラス照合。全サイズ1の障害、山だけ上+1。深雪通過・水面変化はsim |
| `chest` | `treasure_chest` | 閉→開き→開、取得済みの空 | `idle/opening/open` 既存 | アトラス照合。宝箱1・通過、同マスで`collect`。宝箱を開けるのに隣接コマンドを足さない |
| `anchor` | `iron_ring` | 待機・鉤縄接続 | 静止・hook/aperture既存 | アトラス照合。1・通過。壁の無いm1にも取付姿勢が要る |
| `target` | `archery_target` | 命中前/後、矢の打点 | `idle/hit` 既存、遷移は補間候補 | アトラス照合。1・通過。作動後の奥の床を選べるように |
| `door` | `ruin_gate` | 閉・上昇・開・灯数/色 | `idle/open` 既存、m11六灯は一部不足 | アトラス照合。閉1・障害3または4、開は通過。m2灯なし、m4四灯、m11六灯と担当色を合成 |
| `plate` | — | 重さ床未作動/作動 | 未制作 | 地形面の新意匠または制作。1・床上の印。対象物の載りと橋/灯を同期 |
| `bridge` | `drawbridge` | 上→下降→下 | `idle/lowered` 既存。中間コマなし | アトラス照合。`hinge` から板を降ろす。`down` の時だけ `cells` が `z` の支持面。m7/m8は各1マス |
| `lever` | `hook_lever` | 手前/引済み | `idle/pulled` 既存 | アトラス照合。1・障害、取っ手を作用点に。使用後は奥も指せる |
| `fall` | — | 流れる滝→凍結した連絡路 | 専用PNG未制作 | 上端 `x,y` と下端 `bx,by,bz` から地形に追従する描画候補。凍結で `ice` リンクと氷床。上下端差を固定長にしない |
| `crystal` | `frost_crystal` | 通常→点灯 | `idle/lit` 既存 | アトラス照合。1・障害2、点灯後の床の選択 |
| `statue` | `stone_statue` | 遺跡の像 | `idle` 既存 | アトラス照合。1・障害2。台座の高さと顔の向き |
| `statue.windstone` | — | 眠る風の石 | 専用品未制作 | 制作。m14の1マス障害、風鳴り石とは別物 |
| `chime` | `wind_chime` | 未作動→揺れ→作動済み | `idle/ringing/rung` 既存 | アトラス照合。1・障害2。m8風車/m14霜解除、作動後選択優先度 |
| `icicle` | `hanging_icicle` | 吊り→落下→破砕/氷塊・水面 | `idle/falling` 既存 | アトラス照合。直下1マスは地形に従い通行可。棚・歯と作用点、落下後はsim結果 |
| `icepillar` | `ice_pillar` | 直立→破砕/消失・氷塊 | `idle/broken` 既存 | アトラス照合。1・障害3。m14で猪が衝突したら粉砕・消失。発破時のみ空いて立てる地面なら氷塊1個が残る |
| `st.setBomb`（描画 `setbomb`） | —（`tobi` の玉が原型候補） | 設置・導火線・起爆 | 地上の独立シート未制作 | 制作またはFX。1地点・支持なし。誤って投擲中の次弾を表示しない |
| `den`／波・合図 | — | ねぐら印・出現/消失 | 未制作 | 地面の印/合図をゲーム描画。1・支持なし、待機中の敵を早出ししない |
| `torch` | — | 炎・発光 | 専用品未制作 | 取付高 `fz`、1・通過。炎はゲーム時計 |
| `exit/lantern/chest.item=page…` | — | 出口・灯具・欠片の専用表示 | 描画分岐あり。14初期地図に専用配置を確認せず | 旧データ/追加イベントで到達するかを取込前に確認。通常宝箱への一律割当を避ける |

## 建物・屋外装飾・広間

`deco.sub` は `deco` だけでまとめない。通常1マス障害、支持面なし。資料の場面配置は専用の比較用配置で、実ゲームのルール座標を上書きしない。

| ゲームk.sub / インスタンス | SpriteStack ID | 必要動作・状態 | 状況 | 再生成・固有注意 |
|---|---|---|---|---|
| `wagon` | `covered_wagon` | 静止・避難先 | 既存 | アトラス照合。1障害、轅・幌が張り出す。救助到着条件はsim |
| `deco.tree` | `roadside_tree` | 立木、葉の揺れ | 静止既存 | アトラス照合。1、樹冠の奥の人を透かす |
| `deco.snowtree` | `roadside_tree` 類型のみ | 雪を載せた針葉樹 | 専用品未制作 | 制作。広葉樹の単純な色替えで形が読めるか未確認 |
| `deco.house` | `village_house` | 家・戸口 | 静止既存 | アトラス照合。1。実寸29×26×57、戸口側の隣マスは通行用 |
| `deco.granary` | `rice_granary` | 俵3→2→1→0 | `idle/sacks2/sacks1/sacks0` 既存 | アトラス照合。1、防衛マスは別。`st.raid.sacks` を参照 |
| `deco.windmill` | `village_windmill` | 停止・回転・全作動 | `idle/turn/full_turn` 既存 | アトラス照合。1。羽根と他者の遮蔽、`runeCount` で位相を進める |
| `deco.pumpkin/fence/rock/cart` | — | 畑の実・柵・小岩・鉱石車 | 未制作 | 各1障害。荷馬車・転動大岩と区別する外観を制作 |
| `deco.board` | `quest_board` | 紙2～6枚・新着 | `idle` が3、`notes2/4/5/6` 既存 | アトラス照合。1。新着の光は別 |
| `deco.counter` / `counter1, counter2` | `reception_counter` | 受付、係員と手前/奥 | 既存 | アトラス照合。2マス障害、原点はcounter1。1本だけ描き両方の会話入口を残す |
| `deco.shelf` | `display_shelf` | 空棚・取得順の収集品 | `empty/idle` 既存、全展示は一部不足 | アトラス照合。1。下記17品と4列の位置が必要 |
| `deco.hearth` | `guild_hearth` | 薪・燃焼・光 | `idle/lit`、研究に炎レイヤー | アトラス照合。1。火あり本体に同じ炎を重ねない |
| `deco.table` / `table1,table2` | `guild_table` | 静止 | 既存 | アトラス照合。別々の1マス。卓上に立たせない |
| `deco.desk` | — | ドーラの机、進行・会話 | 専用品未制作 | 制作または机の部材転用を検証。丸卓とは別の操作先 |
| `deco.anvil` | `smith_anvil` | 金床・火花 | 静止既存 | アトラス照合。1、鍛冶屋/店の導線 |
| `deco.barrel` | `cider_barrel` | 樽 | 既存 | アトラス照合。1、会話 |
| `deco.banner/flagdeco` | — | ギルド旗・ランクの星・章やm5の旗追加 | 専用品未制作 | 制作＋星/色の合成。`flag_m5/flag_end/flag_end2`、各1 |
| `G.prof.trophies` | `display_shelf` の空棚と取付点 | 取得品を順に展示 | 棚上の例3品、17品の独立部材は未確認 | 空棚にゲーム側の品を合成。v0.8は6個まで2列、7～9個3列、10個から4列。研究の2/3列点だけでは不足 |

`D21.TROPHY` のIDは `pumpkin, flag, stone, tablet, banner, shell, oldbook, vane_s, vane_g, teacup, windmill, fish, pass, tablet2, wolfscarf, boartusk, iceflower`。床・壁・敷物・空・水・雪、縄/氷リンク、予告・HP・爆風・灯色はGUILDWARD担当。ギルド全体の建物外観は現行広間の必須素材として計上しない。

既存の照合用データはSpriteStackの `docs/studies/objects01/game.json`、`chapter1/map-placement.json`、`chapter2/game-bindings.json`、`guildhall/room.json, placement.json, fire.json`。どれも制作側の配置・姿勢・見本点。m11六灯・m12段差・m14突進・広間の取得品全数をv0.8の実状態で試して採否を更新する。[室内研究](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983/research/guildhall/README.md) ／ [屋外研究](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983/research/chapter2/README.md)
