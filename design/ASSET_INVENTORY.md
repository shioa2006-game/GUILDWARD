# 第一章・第二章の正式素材台帳

全7便の正式納品は [gw30-v1の索引](../assets/spritestack/gw30-v1/index.json)、ゲームIDの解決は[本編の素材管理](../js/rendering/assets.js)、実地図ごとの個体対応は[場面検査](../verification/v09/scenes.json)で追える。以下は発注時点の台帳。

**対象は14依頼の配置・増援・動的生成物と、進行で変わるギルド広間。** 2026-12-05にGUILDWARD `a8ee1d7` のD21.MAPS/HUB/PEOPLE/TROPHY、S21のHERO/ENEMY・surface・動的生成、hub.jsの進行処理を、SpriteStack `aa5ba42` のcatalog・原型・モーション・実画像に照合した。開始時は両ツリーともクリーンで、各mainの先端はGitHubと一致した。各シートの条件は[正式発注書](SPRITESTACK_FULL_EXPORT_REQUEST.md)、集計の正本は[機械明細](SPRITESTACK_FULL_EXPORT_ORDER.json)。

研究時のゲームSHAは `33a95bfbedd7ec8883791dbf10622bade3dbfd2b`、独立版の対応は `f98a63dde4ae9669e8757455c0ad049c77f05b69`、制作側は `61a7f40fd3bdbf47cf5d1c1ff6537ad24bc1a983`。その時点の判断と仕様は[旧台帳](https://github.com/shioa2006-game/GUILDWARD/blob/a8ee1d7a8ebaa4669df0f4e13484cc65d4cdb0a4/design/ASSET_INVENTORY.md)・[旧新対応表](../migration/commit-map.tsv)に保存されている。

## 出力単位と数量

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

公開台帳のGUILDWARD所属／候補は60 ID・標準176シート、猪の霜なし11差分を合わせて187組。今回の既存原型はこの60種、猪の別外観を独立した納品IDにするため61出力ID。新規11種を加えて72。既存187組から `display_shelf/idle`、`guild_hearth/lit`、`otane/breathe` の3組を除いた184組に、新規原型分13組、既存原型に足す6組（輪1・門4・橋1）を加えると203組となる。既存の座標・状態を拡張するだけのものは二重計上しない。17収集品はゲーム側の小絵。

| 作業分類 | 組数 | 境界 |
|---|---:|---|
| A 再利用 | 53 | 狼・木箱・柱の第1便9組＋ゲームカメラの研究アトラス44組。詰め直し時も元のRGBAと原点を照合。 |
| B 立体から再出力 | 123 | 等身・投影・別外観・原型比率を合わせる既存の姿勢。大岩2組・宝箱3組を含む。 |
| C 拡張 | 14 | 5体の既存近接attackに実打点を追加、輪の自立型1、門6、橋の下降1、棚の展示座標1。 |
| D 新規 | 13 | 新規11種。ひび岩・がれきは高さ別に2組ずつ。 |
| E ゲーム描画 ／ F 対象外 | 0 | 依頼固有の長さ・色・取得数・HUDなどは下表。既存の類似画像や未使用状態を発注数に加えない。 |

## ゲームID・配置と発注分類

各行は納品で一意なID。表内のA/B/C/Dはシート名に掛かる。ゲーム上は安定IDを保存し、外観は `(map,instance)` の例外、`k/sub`、状態の順で解決する。増援・潜伏の敵も数に含めた。

### 冒険者

| ゲーム種別・別名 → 出力ID | 登場場所 | 状態ごとの作業 |
|---|---|---|
| `riko` → `rico` | 全依頼・広間。射る／縄／引き鉤 | B idle, breathe, walk, attack |
| `gard` → `gard` | 初期編成・広間 p_gard | B idle, breathe, walk, attack |
| `sena` → `sena` | 初期編成・広間 p_sena/p_sena2（m11前後） | B idle, breathe, walk, attack |
| `tobi` → `tobi` | m3 tb（負傷ゲスト）、加入後の編成・広間 p_tobi | B idle, breathe, walk, attack |
| `nagi` → `nagi` | m8 出会い前→ゲスト、加入後の編成・広間 p_nagi | B idle, breathe, walk, attack |

### 通常敵

| ゲーム種別・別名 → 出力ID | 登場場所 | 状態ごとの作業 |
|---|---|---|
| `goblin` → `goblin` | m1・m2・m5・m6 | B idle, breathe, walk ／ C attack |
| `raider` → `raider` | m5 | B idle, breathe, walk ／ C attack |
| `archer` → `archer` | m2・m4・m5・m7・m10・m11・m13 | B idle, breathe, walk, attack |
| `bat` → `bat` | m3・m6・m11 | B idle, breathe, walk ／ C attack |
| `slime` → `slime` | m9 | B idle, breathe, walk ／ C attack |
| `wisp` → `wisp` | m9 | B idle, breathe, walk, attack |
| `golem` → `golem` | m3・m4 | B idle, breathe, walk, attack |
| `snowgob` → `snowgob` | m7・m8・m10・m14 | B idle, breathe, walk ／ C attack |
| `wolf` → `wolf` | m8・m10・m12・m13・m14 | A idle, breathe, walk, attack |
| `icegolem` → `icegolem` | m10・m11・m12・m13 | B idle, breathe, walk, attack |

### 物体・仕掛け

| ゲーム種別・別名 → 出力ID | 登場場所 | 状態ごとの作業 |
|---|---|---|
| `crate` → `wooden_crate` | m1・m2・m3・m7・m8・m9・m10・m11・m12・m13・m14 | A idle |
| `block` → `stone_block` | m4・m11 | D idle |
| `crack` → `cracked_rock` | m3・m4・m7・m11・m12 | D idle, high |
| `rubble` → `rock_rubble` | m3・m7・m12の破砕後 | D idle, high |
| `boulder` → `boulder` | m5・m6・m10・m12・m13 | B idle, roll |
| `pillar` / `beam` → `stone_pillar` | m6／転倒後 | A idle, topple, fallen, beam |
| `chest` → `treasure_chest` | m1・m2・m3・m4・m7・m8・m9・m11・m12・m13 | B idle, opening, open |
| `anchor` → `iron_ring` | m1・m2・m3・m7・m8・m11 | A idle ／ C freestanding |
| `target` → `archery_target` | m2・m4・m11 | A idle, hit |
| `door` → `ruin_gate` | m2・m4・m11 | C idle, lifting, open, idle3, lifting3, open3 |
| `bridge` → `drawbridge` | m7・m8 | A idle, lowered ／ C lowering |
| `lever` → `hook_lever` | m4・m7・m11 | A idle, pulled |
| `crystal` → `frost_crystal` | m4・m11 | A idle, lit |
| `statue` → `stone_statue` | m4 | A idle |
| `statue.windstone` → `sleeping_windstone` | m14 | D idle |
| `chime` → `wind_chime` | m8・m11・m14 | A idle, ringing, rung |
| `icicle` → `hanging_icicle` | m7・m11・m13・m14 | A idle, falling |
| `icepillar` / `iceblock` → `ice_pillar` | m14／各依頼の氷塊生成 | A idle, broken |
| `snowball` / `rubble.snow` → `snowball` | m9・m10・m12・m14／停止・衝突後の雪山 | A idle, roll1, size2, roll2, size3, roll3, mound |

### NPC・護衛

| ゲーム種別・別名 → 出力ID | 登場場所 | 状態ごとの作業 |
|---|---|---|
| `mimoza` → `mimoza` | 受付・常駐 | B idle, breathe |
| `dora` → `dora` | 依頼報告・常駐 | B idle, breathe |
| `tonbo` → `tonbo` | 鍛冶・店・常駐 | B idle, breathe |
| `hans` → `hans` | m1後・広間 | B idle, breathe |
| `kid` → `kid` | m2後・広間 | B idle, breathe |
| `miner` → `miner` | m3 m1／広間 bolo（m3後） | B idle, breathe, walk |
| `miner` → `dan` | m3 m2／広間 dan（m3後） | B idle, breathe, walk |
| `elder` → `elder` | m5後・広間 | B idle, breathe |
| `turu` → `turu` | m7後・広間 | B idle, breathe |
| `hiba` → `hiba` | m8後・広間 | B idle, breathe |
| `fisher` → `fisher` | m9 fa／広間 gohei（m9後） | B idle, breathe, walk |
| `mitsu` → `mitsu` | m9 fb／広間 mitsu（m9後） | B idle, breathe, walk |
| `otane` → `otane` | m9帰還の会話顔のみ。PEOPLE.whenは常にfalse | B idle |
| `hanzo` → `hanzo` | m10後・広間 | B idle, breathe |
| `rou` → `rou` | m12護衛／広間（m12後） | B idle, breathe, walk |
| `kinu` → `kinu` | m12護衛／広間（m12後） | B idle, breathe, walk |

### ボス

| ゲーム種別・別名 → 出力ID | 登場場所 | 状態ごとの作業 |
|---|---|---|
| `turtle` → `turtle` | m6 | B idle, breathe, walk, attack, flip, overturned, struggle, right |
| `boar` → `boar` | m14 霜鎧あり | B idle, breathe, walk, attack, aim, launch, sprint, brake, collide, dizzy, recover |
| `boar` → `boarbare` | m14 furOff後 | B idle, breathe, walk, attack, aim, launch, sprint, brake, collide, dizzy, recover |

### 建物・屋外

| ゲーム種別・別名 → 出力ID | 登場場所 | 状態ごとの作業 |
|---|---|---|
| `deco.tree` → `roadside_tree` | m1・m2・m4・m5 | A idle |
| `deco.snowtree` → `snowy_conifer` | m7・m9 | D idle |
| `wagon` → `covered_wagon` | m1・m2・m3・m4・m5・m6・m7・m8・m9・m11・m12・m13 | A idle |
| `deco.house` → `village_house` | m5・m8・m9・m10 | A idle |
| `deco.granary` → `rice_granary` | m5 | A idle, sacks2, sacks1, sacks0 |
| `deco.windmill` → `village_windmill` | m8 | A idle, turn, full_turn |
| `deco.pumpkin` → `field_pumpkin` | m1 | D idle |
| `deco.fence` → `field_fence` | m1・m5 | D idle |
| `deco.rock` → `road_rock` | m2・m3・m4・m5・m7 | D idle |
| `deco.cart` → `quarry_cart` | m3 | D idle |

### 広間

| ゲーム種別・別名 → 出力ID | 登場場所 | 状態ごとの作業 |
|---|---|---|
| `deco.board` → `quest_board` | 広間 | A idle, notes2, notes4, notes5, notes6 |
| `deco.counter` → `reception_counter` | 広間 | A idle |
| `deco.shelf` → `display_shelf` | 広間 | C empty |
| `deco.table` → `guild_table` | 広間 | A idle |
| `deco.desk` → `guild_desk` | 広間 | D idle |
| `deco.hearth` → `guild_hearth` | 広間 | A idle |
| `deco.anvil` → `smith_anvil` | 広間 | A idle |
| `deco.barrel` → `cider_barrel` | 広間 | A idle |
| `deco.banner` → `guild_banner` | 広間 | D idle |

### 状態の引き分け

- `(m3,tb)` はトビ、`(m3,m1)` と広間boloはminer、`(m3,m2)` と広間danはdan。m9のfa/fbはfisher/mitsu、広間のgoheiはfisher。m12のrou/kinuは歩行あり。依頼前後の会話、編成・店の顔は静止を切り出す。
- 広間の職員3名は常駐。hans/kid/bolo+dan/elder/turu/hiba/gohei+mitsu/hanzo/rou+kinuが順にm1/2/3/5/7/8/9/10/12の完了で加わる。加入済みトビ・ナギは各本人。セナはm11前後で配置が変わる。otaneはm9帰還の顔だけ。
- `boar.furOff` はboarbareに接続。通常時の攻撃範囲・突進経路・目回し期間を画像から決めない。m10・m12・m13は初期と潜伏・波を含め、正式Rnで敵16・13・14体。
- `crack.h=3` → high、`rubble.rh=2` → high、雪の山 `rubble.snow` → snowball/mound。氷塊は出所を問わずice_pillar/broken（支持中心Z8、半幅4）。石柱beamは生成された一セルごとに描く。gateはm2の無灯3段とm4/11の4段4/6灯を分ける。
- 受付はcounter1/2の2マス1台。棚は取得順で6個まで2列、7～9個は3列、10～17個は4列。研究のslots2が6点、slots3が11点、slots4は欠落。担当は4列の展示位置を補い、17個目を含む実配置で段と衝突しないことを検収する。

### E ゲーム側で維持する表示

| 種別・ゲームID | 用途・実装単位 |
|---|---|
| `plate` | m4・m8・m11。床に沿う未作動／作動の印。載る物体と同じ支持面。 |
| `fall` | m3・m12。流れ／凍結。両端(x,y,z),(bx,by,bz)、凍結後の氷リンクに可変長で接続。 |
| `torch` | m2・m3・m4・m6・m11。松明の棒と炎。取付高fz、灯りは仮想時計。 |
| `den` | m12。hide・波のねぐら。通行可、発生した個体・波に対応して印を消去。 |
| `st.setBomb` | 設置発破解禁後。地上の玉・導火線を投擲と同意匠で合成。爆発・消去を既存イベントで処理。 |
| `deco.flagdeco` | 広間。flag_m5（緑）、flag_end・flag_end2（赤）。竿＋揺れる三角旗を世界に置く。 |
| `terrain` | 14依頼・広間。全床材・崖・谷・水・氷・雪・壁・敷物・背景、沈下後の飛び石、滝や橋への接続。 |
| `links` | 縄・凍結・高低差。両端・段数で描く。移動可能セル・護衛経路・地形作用をsimと照合。 |
| `combatFX` | 全戦闘。矢・水弾・氷術・風・縄・爆風・霜の脱落・粉塵・被弾・凍結・KO・退場。HPや被害はsim。 |
| `HUD` | 全画面。足元、影、予告・HP・押す方向・移動可能域・灯・取得結果・編成顔。simと同世代の候補。 |
| `guildFX` | 広間。星1～7、新着光、炉の炎と火花、収集品の光、章終了演出。 |
| `trophy.pumpkin` | 広間／ハンスの畑。大かぼちゃ。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.flag` | 広間／見張り塔。見張り塔の古い旗。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.stone` | 広間／石切り場。石切り場の記念石。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.tablet` | 広間／風見の遺跡。風見の石板（写し）。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.banner` | 広間／川辺の村。川辺の村の感謝の旗。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.shell` | 広間／風見の谷。大亀の甲羅のかけら。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.oldbook` | 広間／腕だめし帳（印16）。ドーラの古い依頼帳。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.vane_s` | 広間／腕だめし帳（印24）。風見鶏の小さな像。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.vane_g` | 広間／腕だめし帳（印30）。金の風見鶏。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.teacup` | 広間／峠の茶屋。茶屋の湯のみ。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.windmill` | 広間／風守りの里。里の小さな風車。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.fish` | 広間／氷の湖の漁師小屋。鏡の湖の干し魚。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.pass` | 広間／雪の坂の関所。関所の通行手形。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.tablet2` | 広間／風穴の氷室。石板の二枚目（写し）。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.wolfscarf` | 広間／灰色の狼の足あと。灰色の狼の首巻き。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.boartusk` | 広間／頂の風の祠。大猪の牙。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |
| `trophy.iceflower` | 広間／氷瀑の上の巣。氷瀑の氷の花。drawTrophyの意匠を空棚の取得順ソケットに重ねる。 |

### F 今回の出力から除くもの

- exit / lantern / chest.item=page*。描画分岐のみ。対象14面・広間の配置と生成経路に該当なし。
- display_shelf/idle、guild_hearth/lit、otane/breathe。収集品見本3品、焼込炎、会話顔のみの人物の呼吸。正式構成はempty／薪のidle／顔用idle。
- 押す専用、短柱0～2本専用、全員の短縮攻撃・歩行刷新。③④および接地評価の訂正により追加発注なし。
- 比較用24°・64px・GIF・試作箱・旧縦補正版・一般ギャラリー作例・第三章。比較／研究用又は対象章に実体なし。
- 離弦後の矢を含まない近距離専用版。今回の確定数量の外。実ミッションで焼き込み矢先が問題になる場合のみ再検討。

## 容量の実測と概算

- 第1便の実測はPNG 26枚584,457 B、各シートJSON合計42,774 B、manifest 3,909 B、展開RGBA 14,537,664 B。原型比率の追加PNGは岩50,959 B、宝箱41,387 B。研究画像込みのディレクトリ容量とは区別する。
- 正式一式の**計画用概算はPNG約4.51 MB（10進）、シートJSON約0.33 MB**。未生成の85%・ボス等の実寸、圧縮後サイズ、展開量・読込時間は未確定。PNG概算では第1便の狼・箱・柱と現在の岩・宝箱14組の実ファイル246,071 B、対応する公開PNG 170組の実ファイル4,103,170 Bを基礎にした。見本のない静止16組に既知の物体／屋外／広間の静止PNGの中央順位3,746 B、動作3組に既知の全動作の中央順位32,688 Bを当て、計4,507,241 B。JSONは203×(42,774/26)。便別manifest、証跡、配布用JS、GPUメモリは含まない。受領時に各PNG実寸×4・シーン別常駐量を計り直す。

## 数え直し

GUILDWARDルートで実行する。上段は出力ID・組数・動作数とA～Dの内訳、下段は14面の初期／増援を含む実データ。監査時には個々のAの研究アトラスの8方向、既存の出典・画像・状態JSON、全TROPHY・PEOPLE・動的に生じる氷塊や梁も別途照合した。

```powershell
node -e "const a=require('./design/SPRITESTACK_FULL_EXPORT_ORDER.json').assets; const n=c=>a.flatMap(r=>r.work[c]||[]).length; console.log(a.length, a.flatMap(r=>Object.values(r.work).flat()).length, a.flatMap(r=>r.motions).length, ...Array.from('ABCD',n))"
node -e "require('./js/data'); for(const m of Object.values(D21.MAPS)){const e=m.enemies.concat((m.waves||[]).flatMap(w=>w.units)); console.log(m.id, e.length, [...new Set(e.map(u=>u.k))].join(','), [...new Set(m.objs.map(o=>[o.k,o.sub].filter(Boolean).join('.')))].join(','))}"
```

### 発注前の照合結果

2026-12-05、上記2つの参照コミットで検査した。対応元のある184組のPNGを復号し、対になるJSONの方向・行列・寸法に一致した。Aの44組はゲーム用アトラスの全方向のrectが画像内に収まり、各コマの不透明部と原点相対offsetが存在した。残りのAの9組は両リポジトリの第1便PNG/JSONがバイト一致。攻撃18組（猪2外観を含む）の発動時刻は、元JSONのイベントまたは打撃姿勢のコマ開始時刻と一致した。Cの接触点は新たに採寸する。

ゲーム側は14地図の全配置・潜伏・波、5冒険者・12敵種（ボス込み）、広間21件のPEOPLE・17収集品・動的な梁／氷塊／ねぐら等を照合。既存の `assets.py --check`、Labの `check.js`、ルール1,483件・地図2,403件・Rn固定攻略36本が通過した。これらは発注元とv0.8の検査であり、正式出力203組を実際に描いた結果は各便の受領後に記録する。
