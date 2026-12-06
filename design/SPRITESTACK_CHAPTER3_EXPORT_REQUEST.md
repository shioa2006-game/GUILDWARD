# SpriteStack Asset Lab 宛　GUILDWARD 第三章 正式出力発注書

作成：2026-12-06　設計担当：Claude Fable 5.2

対象は第三章「霧の谷の川下り」の8依頼（m15〜m22）とギルド広間の追加分。**4便・19出力ID、52組（PNG 52枚、クリップJSON 52件）** を発注する。規格は v0.9 と同じ `gw-render/1.0`・`gw30`（版は上げない）。第三章の設計は [12_CHAPTER3_DESIGN.md](12_CHAPTER3_DESIGN.md)、素材の正式一覧は [CHAPTER3_ASSET_INVENTORY.md](CHAPTER3_ASSET_INVENTORY.md)。ゲームへの取込・演出・数値は GUILDWARD 側が担当する。

**この発注書は、物語の結末と仕掛けに触れる**（強敵の名と動き）。公開用の紹介文・README には、ここの中身を載せない。

| 参照 | 固定版・用途 |
|---|---|
| GUILDWARD | [`9035294aab1923f49a2c11fed167653ce715de0d`](https://github.com/shioa2006-game/GUILDWARD/tree/9035294aab1923f49a2c11fed167653ce715de0d)（作業ブランチ `chapter3-design-lab`）。配置・能力の基準。**この発注書と、同じコミットの [JSON明細](SPRITESTACK_CHAPTER3_EXPORT_ORDER.json)・[受け入れ仕様](ASSET_RENDERING_SPEC.md)を制作入力にする。** 明細を入れたコミットを、納品の manifest の `order_commit` に書く |
| SpriteStack | [`c4218b84a4916704e09dad05c7a8af2f17cedc1e`](https://github.com/shioa2006-game/SpriteStack_Character_Lab/tree/c4218b84a4916704e09dad05c7a8af2f17cedc1e)。v0.9 の正式7便（`guildward-v09/gw30/`）を出した版。エクスポータ `exporters/guildward/v1`（`order.json`・`order.py`）を、第三章の便に広げて使う |
| 見本 | GUILDWARD の実行カタログ `assets/spritestack/gw30-v1/`（72 ID・203組）。第三章の決まりの試作は `tools/chapter3-lab/`（[評価ガイド](../CHAPTER3_LAB_PLAYTEST_GUIDE.md)） |
| v0.9 の発注 | [SPRITESTACK_FULL_EXPORT_REQUEST.md](SPRITESTACK_FULL_EXPORT_REQUEST.md)・[明細](SPRITESTACK_FULL_EXPORT_ORDER.json)。**出力契約の 1〜8 は、そのまま引きつぐ**（下は、第三章で足す所だけ） |

## 出力契約　gw-render/1.0（第三章で足す所）

1. **配布の場所**：各便を `guildward-ch3/gw30/<便のフォルダ>/` に出す（`08-ch3-lead`・`09-ch3-main`・`10-ch3-boss`・`11-ch3-scenery`）。中身の形（`manifest.json`・`<id>/<clip>.png`・対応 JSON・`SHA256SUMS`・`REPRODUCE.md`・`VALIDATION.md`）は v0.9 と同じ。manifest の `batch` は 8〜11。ルートの `index.json`・`acceptance.json`・`SHA256SUMS` も v0.9 と同じ形で作る。
2. **ID**：全便で一意。ただし、明細で `supersedes` を持つ行（`kinu`・`guild_banner`）は、v0.9 の同じ ID の行（全状態）を**置きかえる**。置きかえた行は、新しい状態の組だけを納品する（v0.9 の古い組は含めない）。
3. **取付点の鍵**：`placement.points_xyz` に、次の鍵を足す。単位は、いまの取付点と同じ局所モデル単位（制作倍率込み）。動く物は `points_xyz_by_frame` にも同じ鍵を出す。

| 鍵 | 持つ素材 | 意味 |
|---|---|---|
| `flute_tip` | `kinu` | 笛の先。♪の出る所。発動イベントの marker |
| `waterline` | `river_goblin`・`raft`・`log_bundle`・`hanzaki`・`mist_eater` | 水の升に立った（浮いた）ときの水面の高さ。ゲームはこれより下を切って描く |
| `mist_core` | `mist_bozu`・`mist_eater` | 霧の衣のもやの中心 |
| `mouth` | `mist_eater` | 主の口。吸いこみの起点・呑む物の消える所 |
| `load_center` | `hanging_logs` | 吊った束の中心（falling の原点） |
| `landing` | `hanging_logs` | 束が落ちて着く所（升の床の中心） |
| `knot` | `river_willow` | 結び目の布を描く枝の高さ |
| `star_8〜star_10` | `guild_banner` | 旗の星の取付点（star_8〜star_10 を新しく足す） |

4. **水面**：水陸の魔物・強敵・浮き木は、泳ぐ姿を作らない。陸の姿だけを出し、`waterline` を持たせる。GUILDWARD が水の升で、`waterline` より下を切って描く。
5. **向きを、ゲームが意味で選ぶ物**：`raft`（丸太の向き）・`driftwood`（長い軸）・`windsock`（布のなびく向き）は、本体の前方（+Y）に意味を持たせる。ゲームは、舟の組・流れの向き・風の向きを、本体の向き h にして、いつもの `mod(1+k−h,8)` で行を選ぶ。
6. **状態だけの物**：`hanging_logs` の falling、`weir` の closed／open、`abyss_windstone` の wedged／awakened など、動かない状態は v0.9 と同じ neutral 形式で出す。
7. **版**：契約の版は上げない（[RENDERING_V09_DECISIONS.md](RENDERING_V09_DECISIONS.md) の 4。新しい状態・取付点は追加で検収）。

## 便別の作業量と読み方

| 便 | フォルダ | 出力ID | 静止・状態 | モーション | PNG＋JSONの組 | 優先 |
|---|---|---:|---:|---:|---:|---|
| 第8便　第三章・先行 | `08-ch3-lead` | 7 | 9 | 10 | 19 | 1（実装の段階 B〜E で使う） |
| 第9便　第三章・本隊 | `09-ch3-main` | 7 | 8 | 10 | 18 | 2 |
| 第10便　強敵 | `10-ch3-boss` | 1 | 1 | 9 | 10 | 3（着手に条件あり） |
| 第11便　景色・広間 | `11-ch3-scenery` | 4 | 5 | 0 | 5 | 4 |
| **計** | | **19** | **23** | **29** | **52** | |

- 1組＝1つのシート名の、8方向入りの PNG＋JSON。`＊` はモーション（方向8行×時間n列）、ほかは静止（横8列の neutral）。
- 区分：**既存流用（A）0組**（第三章で使う既存の 31 ID は発注しない。末尾の一覧）／**再出力（B）3組**（`kinu` の idle・breathe・walk）／**既存素材拡張（C）4組**（`kinu` の attack・`guild_banner`・`abyss_windstone`）／**新規原型（D）45組・16 ID**。
- 納品後の本編のカタログは、89 ID・251組になる見こみ（新しい ID 17、置きかえ 2）。
- 向きは、どれも 8方向（S, SW, W, NW, N, NE, E, SE）。反転生成を避ける（v0.9 と同じ）。
- 出力ID・ゲームの識別子（`rivergob` など）は、新しい物は提案。GUILDWARD の実装で、この名で受ける。

### 第8便　第三章・先行

第三章の決まりの試作（実装計画の段階 B）と、最初の三つの依頼（m15〜m17）に要る物。最初に納める。

| 優先 | ゲームの識別子 → 出力ID | 素材名・役割 | 区分 | 作業とシート名 | 寸法・取付・支持 | 固有イベント | 特記事項・検収 |
|---|---|---|---|---|---|---|---|
| 1 | `kinu` → **kinu**<br>**置きかえ**：v0.9 の `kinu` | 呼び子のキヌ（仲間）。新しい仲間。働きかけ「誘う」（笛で敵を呼ぶ）。m12 の護衛・広間の姿も、これに置きかわる | 再出力＋既存素材拡張 | B `idle` `breathe`＊ `walk`＊<br>C `attack`＊ | 冒険者と同じ。足元相対XYZ・装備・歩幅・作用点を0.85倍して撮影。足裏。1マス・支持なし。取付点 `flute_tip` | `flute_blow`（attack。marker `flute_tip`。f4 前後・400ms 前後（実姿勢で測る）。終端 800ms 前後で breathe へ） | 笛を右手で口へ当てて吹く。idle・breathe・walk でも笛を手に持つ（腰に差すのではなく、手に見える）。頭頂 21.675 を保つ。8視点で笛が体にめりこまない。会話の顔は idle から切出し。 SpriteStack の `characters/grey_wolves.py` の `escort()` が、リコの系統のリグから攻撃の姿勢と装備の取付けを削っている。キヌだけ、それを戻した作り（笛の取付けつき）にする。ロウは護衛の作りのまま。**v0.9 の `kinu`（第4便）を置きかえる**。終わり方：breathe loop／walk loop・contact と歩幅を維持／attack next=breathe。 生成元：[characters/kinu/build_model.py](https://github.com/shioa2006-game/SpriteStack_Character_Lab/blob/c4218b84a4916704e09dad05c7a8af2f17cedc1e/characters/kinu/build_model.py)。仮の絵：いまの kinu（攻撃の動きなし） |
| 2 | `rivergob` → **river_goblin** | 川小鬼。第三章の中心の軽い敵。水陸（水の升も歩ける。水に落ちても沈まない） | 新規原型 | D `idle` `breathe`＊ `walk`＊ `attack`＊ | 通常敵の原型1倍（盤面で85%表示）。足裏。1マス・支持なし。取付点 `waterline` | `strike_impact`（attack。marker `hand`。f4 前後（実姿勢で測る）） | 小鬼（goblin）と並べて、ひと目で別の種類と分かる（水かきの手・苔色・濡れた質感など）。waterline は腰の高さ前後。waterline より上だけで、だれか分かる。 泳ぐ動きは作らない。水の中では、ゲームが waterline より下を切って描く（C3-31）。既存の二足の骨組み（`monsters/biped.py` の系統）を使ってよい。終わり方：breathe loop／walk loop／attack next=breathe。 生成元：（新規提案）monsters/river_goblin/。仮の絵：goblin に色を重ねる |
| 3 | `mistbozu` → **mist_bozu** | 霧ぼうず。霧の衣をまとう軽い敵（衣があるあいだ、となりからしか射られない）。泳げない | 新規原型 | D `idle` `breathe`＊ `walk`＊ `attack`＊ | 通常敵の原型1倍（盤面で85%表示）。足裏（または浮いた体の真下の床）。1マス・支持なし。取付点 `mist_core` | `touch_impact`（attack。marker `hand`。f4 前後（実姿勢で測る）） | **衣のない姿だけ**を作る。水霊（wisp）・粘体（slime）と、輪郭で見分けがつく。mist_core は胴の中心。 霧の衣（もや）はゲーム側で、mist_core を中心に重ねる（C3-30）。衣あり・なしの二つの ID は作らない。終わり方：breathe loop／walk loop／attack next=breathe。 生成元：（新規提案）monsters/mist_bozu/。仮の絵：wisp か slime に色を重ねる |
| 4 | `raft` → **raft** | 舟（筏の板）。1升の板。同じ組の板を並べて舟にする（2×2・3×2・1×2・1×3）。流れで動き、人・物・敵が乗る | 新規原型 | D `idle` | 踏面・支持はsim。8単位/段。舟は踏面＝水面（厚み0扱い）。底面中央。1・踏面は水面と同じ高さ（厚み0扱い）。支持中心 (0,0,1)・半幅 7×7（升いっぱい）。取付点 `waterline` | なし。流れ・押す・ひっくり返る動きは、ゲームの補間と演出 | 4枚・6枚並べたとき、全8視点で継ぎ目がそろい、すき間・重なりが出ない。人・木箱・丸太の束を載せて浮かない・めりこまない。水面すれすれの薄い物でも、前後の重なりが崩れない。 丸太の向きは、本体の前方（+Y）に沿う。ゲームは一つの舟の板をぜんぶ同じ向きで置く。ひっくり返った舟も同じ絵。 生成元：（新規提案）objects/raft/。仮の絵：Lab の板（R.proceduralObject を包んだ物） |
| 5 | `hang` → **hanging_logs** | 吊り荷（柱と、吊った丸太の束）。リコが射ると落ちる仕掛け（つららと同じ決まり）。落ちたあと、丸太の束か浮き木が残る | 新規原型 | D `idle` `falling` `spent` | 取付点・作用点をゲーム配置に合わせる。升の中心の地面。升はふつうに歩ける（柱は升のへり。束の下端は、立っている者の頭より上）。取付点 `load_center`・`landing` | なし。落下は、つららと同じく世界の補間（ゲーム） | idle＝柱と吊った束。falling＝束だけの静止部材（落下はゲームが原点から動かす）。spent＝柱だけ。升の中心に、岩人形（いちばん背の高い通常の敵）が立っても、束と重ならない。川の上（m20）にも立てられる。 やぐらの脚で升の四隅をふさがない形（片側の柱から腕を出して吊る形）を推す。つらら（hanging_icicle）の作りを参考にしてよい。 生成元：（新規提案）objects/hanging_logs/。仮の絵：hanging_icicle |
| 6 | `logs` → **log_bundle** | 丸太の束。吊り荷の落ちたあとに残る物。木箱と同じ扱い（押す・引く・あおぐ・風で運ばれる・上に立てる・主に呑ませる）。水では浮き木（1升の舟） | 新規原型 | D `idle` | 踏面・支持はsim。8単位/段。舟は踏面＝水面（厚み0扱い）。底面中央。1・天板+1、積みピッチ8。木箱と同じ 14×14×8・支持半幅6.5。取付点 `waterline` | なし。押す・沈む・浮くは経路とゲームの描画 | 木箱（wooden_crate）と同じ支持寸法で、上に人・物が載る。木箱と、ひと目で見分けがつく。 浮き木は、ゲームが waterline より下を切って描く。別の素材は作らない。 生成元：（新規提案）objects/log_bundle/。仮の絵：wooden_crate に色を重ねる |
| 7 | `windsock` → **windsock** | 吹き流しの柱。風の通り道の目印。通っている筋では布がなびき、止まっている筋では垂れる | 新規原型 | D `slack` `blowing`＊ | 取付点・作用点をゲーム配置に合わせる。柱の根元。1障害・支持なし。取付点 ― | なし。状態はゲームが流れの有無で選ぶ（wind_chime と同じ考え） | blowing で、布は本体の前方（+Y）へなびく。8視点で、布の向きが読める。slack は布が柱に沿って垂れる。 **向き**：ゲームは、風の向きを本体の向き h にして選ぶ（布が風下を指す）。終わり方：blowing loop。 生成元：（新規提案）objects/windsock/。仮の絵：矢じるしだけ（Lab と同じ） |

### 第9便　第三章・本隊

m18〜m21 と、依頼人・ヤシャ。はんざきは、第10便の強敵の元になるので、この便の中で先に。

| 優先 | ゲームの識別子 → 出力ID | 素材名・役割 | 区分 | 作業とシート名 | 寸法・取付・支持 | 固有イベント | 特記事項・検収 |
|---|---|---|---|---|---|---|---|
| 8 | `hanzaki` → **hanzaki** | はんざき。重い・水陸の敵。主の眷属 | 新規原型 | D `idle` `breathe`＊ `walk`＊ `attack`＊ | 通常敵の原型1倍（盤面で85%表示）。4足。1マス・支持なし。取付点 `waterline` | `bite_impact`（attack。marker `jaw`。f5 前後（実姿勢で測る）） | 低く平たい四つ足。1升に収まる（張出しなし）。岩人形と並べて、重い敵と分かる大きさ。waterline は背の高さ前後。 霧喰いの主（第10便）は、この原型を元に大きくする。主と、ひと目で親子・眷属と分かる形にする。終わり方：breathe loop／walk loop／attack next=breathe。 生成元：（新規提案）monsters/hanzaki/。仮の絵：golem に色を重ねる |
| 9 | `drift` → **driftwood** | 流木（堰の丸太）。堰の的を射ると、流れに沿って止まる所まで一気に流れる。水の中の敵に当たり、敵の舟をひっくり返す | 新規原型 | D `idle` `flow`＊ | 踏面・支持はsim。8単位/段。舟は踏面＝水面（厚み0扱い）。底面中央。1障害・支持なし（水の升）。取付点 ― | なし。当たる・止まる・くだけるは sim とゲームの演出 | 長い軸が本体の前方（+Y）に沿い、1升の中に収まる。idle は堰の手前で待つ姿。flow は流れながら揺れ・回る。 **向き**：ゲームは、流れの向きを本体の向き h にして選ぶ。終わり方：flow loop・位相は進んだ距離で選ぶ（大岩の roll と同じ考え）。 生成元：（新規提案）objects/driftwood/。仮の絵：boulder（roll） |
| 10 | `weir` → **weir** | 堰。流木をせき止める木の柵。的を射ると開く。m22 は三手番で閉じなおす | 新規原型 | D `closed` `open` | 実データの障害高・外観差を合わせる。底面中央。closed は1障害（水の升に立つ）。open は流木・舟が通る。取付点 ― | なし。開く・閉じるは、ゲームが状態を切りかえる | 水の升に立って、川幅いっぱいに並べたとき（m22 は3升）、継ぎ目がそろう。open で、流木の通り道が見える。 開く動きのクリップは作らない（切りかえで足りる）。 生成元：（新規提案）objects/weir/。仮の絵：stone_block |
| 11 | `kajika` → **kajika** | 渡し守のカジカ。キヌの祖父。m15 の地図（小屋から出てくる）・m22 の依頼人・結び | 新規原型 | D `idle` `breathe`＊ `walk`＊ | 人型の既存身長比を保つ0.85。広間・護衛で検収。足裏。1マス・支持なし。取付点 ― | なし。顔は静止から切出し | 腰の曲がった老人。渡し守と分かる小物（櫂・菅笠など）。既存の長老（elder）と見分けがつく。 既存の原型からの仕立て（`resident_variant.py`・`guild_tailoring.py`）でよい。終わり方：breathe loop／walk loop。 生成元：（新規提案）characters/kajika/。仮の絵：elder |
| 12 | `isana` → **isana** | 筏流しの頭イサナ。m16・m18・m21 の依頼人。m16 のあと広間 | 新規原型 | D `idle` `breathe`＊ | 人型の既存身長比を保つ0.85。広間・護衛で検収。足裏。1マス・支持なし。取付点 ― | なし。顔は静止から切出し | 筏流しの頭と分かる身なり（鳶口・腰縄など）。漁師（fisher）と見分けがつく。 地図の上では歩かない。終わり方：breathe loop。 生成元：（新規提案）characters/isana/。仮の絵：fisher |
| 13 | `utsugi` → **utsugi** | 茶畑の主ウツギ。m17 の依頼人。m17 のあと広間 | 新規原型 | D `idle` `breathe`＊ | 人型の既存身長比を保つ0.85。広間・護衛で検収。足裏。1マス・支持なし。取付点 ― | なし。顔は静止から切出し | 茶摘みの籠・手ぬぐいなど、茶畑の主と分かる。ほかの年配の人と見分けがつく。 地図の上では歩かない。終わり方：breathe loop。 生成元：（新規提案）characters/utsugi/。仮の絵：mitsu |
| 14 | `yasha` → **yasha** | 「灰色の狼」の斥候ヤシャ。m20 で護衛される（舟に乗って下る）。m20 のあと広間で療養 | 新規原型 | D `idle` `breathe`＊ `walk`＊ | 人型の既存身長比を保つ0.85。広間・護衛で検収。足裏。1マス・支持なし。取付点 ― | なし。顔は静止から切出し | 灰色の外套の斥候。足を痛めた姿（片足をかばう立ち方・歩き方）。ロウ・キヌと同じ一行と分かる。 ロウ・キヌと同じ護衛の作り（`grey_wolves.py`）を使ってよい。仲間にはならない（攻撃の姿勢は要らない）。終わり方：breathe loop／walk loop。 生成元：（新規提案）characters/yasha/。仮の絵：rou |

### 第10便　強敵

**着手の条件**：GUILDWARD が実装計画の段階 C（主と流木だけの箱庭）で、強敵の各状態の長さを決めて、この発注書の追記（または明細の `events.target` の更新）で知らせてから着手する。それまでは、原型（はんざきの大きな版）と、状態の姿勢の下ごしらえまで。

| 優先 | ゲームの識別子 → 出力ID | 素材名・役割 | 区分 | 作業とシート名 | 寸法・取付・支持 | 固有イベント | 特記事項・検収 |
|---|---|---|---|---|---|---|---|
| 15 | `mistlord` → **mist_eater** | 霧喰いの主（大はんざき）。第三章の強敵。二拍子（吸いこむ・かみつく）、霧の衣、呑む・むせる | 新規原型 | D `idle` `breathe`＊ `walk`＊ `attack`＊ `aim`＊ `inhale`＊ `swallow`＊ `choke`＊ `recover`＊ `subside`＊ | 強敵の固有原型1倍。占有1升＋張出し。4足。1マス・視覚の張出しのみ（大亀・大猪と同じ）。取付点 `mouth`・`waterline`・`mist_core` | `bite_impact`（attack。marker `mouth`。実姿勢で測る）<br>`inhale_start`（inhale。marker `mouth`。f0〜f2（吸いこみの始まり））<br>`gulp`（swallow。marker `mouth`。呑んだ物が消えるコマ） | はんざき（第9便）の大きな版と分かる。占有1升＋張出し。aim は口を前方の列へ向けて構え、最後の姿勢を保つ。inhale は口を開いて吸う繰り返し。swallow→choke（むせる）→recover→breathe。subside は淵に沈んで眠る（最後の姿勢を保つ）。8視点で口の位置（mouth）が読める。 **着手の条件**：実装計画の段階 C（主と流木だけの箱庭）で、各状態の長さ（とくに inhale・swallow・choke）を決めてから着手する（旧判断 14）。霧の衣はゲーム側（衣あり・なしの二つの ID は作らない）。水の中では、ゲームが waterline より下を切る。終わり方：breathe loop／walk loop／attack next=breathe／aim hold_last／inhale loop／swallow ゲームが choke か breathe を選ぶ（next は持たせず hold_last）／choke loop／recover next=breathe／subside hold_last。 生成元：（新規提案）monsters/mist_eater/（monsters/hanzaki/ を元に）。仮の絵：turtle |

### 第11便　景色・広間

景色と、広間の追加。急がない。

| 優先 | ゲームの識別子 → 出力ID | 素材名・役割 | 区分 | 作業とシート名 | 寸法・取付・支持 | 固有イベント | 特記事項・検収 |
|---|---|---|---|---|---|---|---|
| 16 | `statue.abyss` → **abyss_windstone**<br>元：`sleeping_windstone` | 淵の祠の風の石。m22 の祠の、楔を打たれて眠る風の石。結びで楔が抜ける | 既存素材拡張 | C `wedged` `awakened` | 取付点・作用点をゲーム配置に合わせる。石の底面。1障害2段（sleeping_windstone と同じ）。取付点 ― | なし。楔が抜ける演出・光・風はゲーム | wedged＝黒い楔が打たれて眠る。awakened＝楔が抜けた姿。m14 の眠る石（sleeping_windstone）と、苔・水気・楔で見分けがつく。 `sleeping_windstone`（v0.9 第3便）から作る**別の ID**。m14 の石は置きかえない。 生成元：（新規提案）sleeping_windstone の派生。設計の参照は js/render.js の windstone。仮の絵：sleeping_windstone |
| 17 | `deco.banner` → **guild_banner**<br>**置きかえ**：v0.9 の `guild_banner` | ギルドの旗（星 10 まで）。広間の旗。ランクの星を ★10 まで置く | 既存素材拡張 | C `idle` | 実配置と操作面に合わせる。吊棒・紋章面。1障害・支持なし。取付点 `star_1`・`star_2`・`star_3`・`star_4`・`star_5`・`star_6`・`star_7`・`star_8`・`star_9`・`star_10` | なし。星はゲームが合成（いまと同じ） | star_1〜star_7 の位置は v0.9 と同じ。star_8〜star_10 を足し、10個とも全8視点で重ならずに見える。 **v0.9 の `guild_banner`（第7便）を置きかえる**。絵は変えず、取付点だけ足して出しなおす。 生成元：参照 GUILDWARD/js/render.js。仮の絵：いまの旗（星 8〜10 は仮の位置） |
| 18 | `deco.willow` → **river_willow** | 川岸の柳。谷の川岸の景色。ヤシャの結び目を結ぶ木 | 新規原型 | D `idle` | 1マスの根元を基準に、用途別の張出しを許す。根元。1障害・支持なし。取付点 `knot` | なし | 垂れた枝が、隣の升の人を大きく隠さない。knot は、結び目の布をゲームが描く枝の高さ。 道ばたの木（roadside_tree）と見分けがつく。 生成元：（新規提案）objects/river_willow/。仮の絵：roadside_tree |
| 19 | `deco.tea` → **tea_bush** | 茶の株。茶畑（m17）・中洲（m18）の景色。並べてうねを作る | 新規原型 | D `idle` | 1マスの根元を基準に、用途別の張出しを許す。根元。1障害・支持なし。取付点 ― | なし | 丸く刈りこんだ低い株。並べたときに、うねに見える。人の足元を隠しすぎない。  生成元：（新規提案）objects/tea_bush/。仮の絵：road_rock |

## 特別な引き渡し条件

- **キヌ**：SpriteStack の `characters/grey_wolves.py` の `escort()` は、リコの系統のリグから、攻撃の姿勢と装備の取付けを削って「武器を持たない護衛」を作っている（`characters/kinu/build_model.py`）。キヌだけ、それを戻した作りにして、笛を右手に取り付ける。ロウ・ヤシャは護衛の作りのまま。キヌの idle・breathe・walk の時間・歩幅・接地は v0.9 の `kinu` と同じにし、外観（笛）だけ変える。会話の顔（idle の切出し）が v0.9 と大きくずれないこと。
- **笛の発動**：`flute_blow` のコマで、GUILDWARD は ♪ を出し、聞こえた敵を歩かせる。ナギの `waft`・リコの `arrow_release` と同じ扱い（打点は1つ。飛翔物の焼込みはない）。
- **強敵**：霧喰いの主は、はんざき（第9便）の原型を大きくした、固有の原型にする。占有1升＋張出し（大亀・大猪と同じ）。霧の衣は作らない（ゲーム側のもや）。`aim` は末尾を保つ。`swallow` のあとは、ゲームが `choke` か `breathe` を選ぶ（`next` を持たせない）。各状態の長さは、段階 C の結果で決める。
- **舟**：1升の板を並べて使う。水面すれすれの薄い物で、上に人・木箱・丸太の束が載る。支持中心 (0,0,1)・半幅 7×7 を目安に、隣の板との継ぎ目がそろうこと。2×2 を一枚にした絵は作らない。
- **吊り荷**：升はふつうに歩ける。柱は升のへりに立て、吊った束の下端は、升の中心に立つ者（いちばん背の高い通常の敵）の頭より上。falling は束だけの静止部材で、GUILDWARD が `load_center` から `landing` へ動かす（つららと同じ）。
- **丸太の束**：木箱と同じ支持寸法（14×14×8・天板+1・積みピッチ8・支持半幅6.5）。浮き木は、この絵を水面で切って描く。
- **置きかえ**：`kinu`・`guild_banner` の新しい組は、v0.9 の組と同じ ID・同じシート名（`kinu` は attack が増える）。v0.9 の `guildward-v09/` は変えない。

### GUILDWARDで用意するもの（E）と除外（F）

- 霧（升）（m15〜m17・m19〜m22）。升のひし形ともや。敵の位置・予告は霧の上に出す。
- 霧の衣（霧ぼうず・霧喰いの主）。mist_core を中心に同じもやを重ねる。はがれたら散る。
- 流れの矢じるし（風の通り道・川の流れ）。止まっている筋は灰色。
- 流れの見こみ（戦いの中）。行き先の影・二手番先・処理の順・×と「止」・手番を終えるボタンの上の要約・升の説明。
- 誘うの見こみ・笛の音（キヌ）。紫の升・聞こえる範囲・道すじ・止まる升・寄せたあとの狙い・残りの歩数。♪は flute_tip から。
- 水の中の姿（水陸の魔物・主・浮き木）。waterline より下を切り、水面の輪を描く。
- 舟がひっくり返る（流木が当たった舟）。一度かたむけて戻す。乗っていた者は水へ。
- 流木がくだける・吊り荷が落ちる（m15〜m22）。破片・水しぶき。落下は世界の補間。
- 吸いこむ帯と風・呑む・むせる（m22）。大猪の「ねらう」と同じ帯。呑む物を口へ縮めて消す。
- 踏み石（m19）。plate の色ちがい。沈んだ姿と灯。
- 滝口（m16）。いまの fall（可変長）を川の端につなぐ。
- ヤシャの結び目（m16・m20）。升をふさがない灰色の布（柳の knot か地面の印）。
- 地形・背景（全依頼）。谷・川・岸・浅瀬・淵、荷揚げ場と桟橋の板。
- 飾り棚の小絵 8（広間）。drawTrophy に足す。
- 旗の星 8〜10・章の旗（広間）。星は star_8〜star_10 の取付点に合成。
- 音（全体）。笛・川・風・吸いこむ。

除外（発注数0）：

- 風を盗むものの姿：第五章まで顔を出さない（C3-28）。
- 結びの「灰をかぶった旅人」：第四章の仲間の設計を先取りしない（C3-29）。
- 霧の衣あり／なしの別 ID（霧ぼうず・主）：衣はゲーム側（C3-30）。
- 泳ぐクリップ・水に半分つかる姿：waterline でゲームが切る（C3-31）。
- 2升以上を占める強敵・2×2 を一枚にした舟：1升＋張出し・1升の板を並べる（C3-30・C3-32）。
- 風見のレバー・眠りの楔の単体・専用の小屋・桟橋・祠：既存の素材とゲーム側の描画で足りる。
- 道具・お守りの絵：店とお守りの箱は、文字と印だけ（いまと同じ）。
- 第四章より先：範囲の外。

### 既存流用（A。発注しない）

| 出力ID | ゲームの識別子 | 第三章での使い道 |
|---|---|---|
| `rico` | `riko` | 仲間 |
| `gard` | `gard` | 仲間 |
| `sena` | `sena` | 仲間 |
| `tobi` | `tobi` | 仲間 |
| `nagi` | `nagi` | 仲間 |
| `rou` | `rou` | 広間・m15 の出発・m20 の依頼人 |
| `dora` | `dora` | 広間 |
| `mimoza` | `mimoza` | 広間 |
| `tonbo` | `tonbo` | 広間・店 |
| `goblin` | `goblin` | m15 |
| `archer` | `archer` | m15・m16 ほか |
| `slime` | `slime` | m15・m19 |
| `wisp` | `wisp` | m16・m19 |
| `bat` | `bat` | m19 |
| `golem` | `golem` | m15・m19（番の岩人形。石の姿はゲーム側） |
| `wooden_crate` | `crate` | m16 の荷・m18 の茶の荷・m22 の呑ませる木箱 |
| `boulder` | `boulder` | m15・m18・m21・m22 |
| `ice_pillar` | `iceblock` | セナの氷のかたまり（主に呑ませる） |
| `treasure_chest` | `chest` | 各依頼（舫い綱・お守り・碑文の写し） |
| `hook_lever` | `lever` | 風の門のレバー（m17・m22） |
| `archery_target` | `target` | 堰の的（m18・m21・m22） |
| `wind_chime` | `chime` | m19 |
| `ruin_gate` | `door` | 水門（m19。idle3・lifting3・open3） |
| `stone_block` | `block` | m19 |
| `cracked_rock` | `crack` | m19 |
| `frost_crystal` | `crystal` | m19 |
| `village_house` | `deco.house` | 渡し守の小屋・筏流しの小屋（m15・m16） |
| `roadside_tree` | `deco.tree` | 景色 |
| `road_rock` | `deco.rock` | 景色 |
| `covered_wagon` | `wagon` | 出発の升 |
| `display_shelf` | `deco.shelf` | 広間の飾り棚（2台目を置く） |

## 作業順と検収

1. **第8便**：キヌのリグを戻して笛を付け、v0.9 の `kinu` と並べて idle・walk の足元・時間・顔の切出しを照合する。川小鬼・霧ぼうずは、小鬼・水霊・粘体と並べて見分けを確かめる。舟・吊り荷・丸太の束は、木箱・つららと同じ検収（支持・継ぎ目・落下の原点）。
2. **第9便**：はんざきを先に。流木・堰は、川幅いっぱいに並べた見本（m22 の3升）を添える。人物4人は、会話の顔の切出しまで。
3. **第10便**：段階 C の結果を受けてから。全10状態で、`mouth` の位置・張出し・`waterline` を、8視点の原寸で照合する。
4. **第11便**：旗は、星 1〜10 を全部載せた見本を添える。風の石は、m14 の石と並べた見本を添える。

検収の手順は v0.9 の発注書の「作業順と検収」の 1〜3 と同じ（組数・状態参照・8方向・ハッシュ・セルとアンカー・時間・終端／左右・世界4方位・接地・支持・取付点（各軸差≤1論理px）・イベントの時刻／原寸と通常倍率の見本・重ね図）。足すのは次の三つ。

- `waterline` で切った姿の見本（川小鬼・はんざき・主・丸太の束。水の升に置いた原寸）。
- 舟の板を 2×2・3×2・1×3 に並べた見本（8視点）。
- `windsock`・`driftwood`・`raft` を、世界の4方位に向けた見本（向きの意味が正しいか）。

GUILDWARD 側は、納品を本編の取り込み器（v0.9 の `tools/v09_assets.py` を第三章の便と `supersedes` に広げた物）で検収し、8依頼と広間を遊んで採否を決める（実装計画の段階 G・人の確認 H5）。制作側の比較用配置は、本編配置に取り込まない。

エクスポータ：`exporters/guildward/v1/order.py` は、便のフォルダ名を7つで持っている。第三章の4つ（`08-ch3-lead`〜`11-ch3-scenery`）を足し、この明細（`SPRITESTACK_CHAPTER3_EXPORT_ORDER.json`）を読めるようにする。正式版の各便の、空のディレクトリからの生成・検査コマンドを `REPRODUCE.md` に同梱する。
