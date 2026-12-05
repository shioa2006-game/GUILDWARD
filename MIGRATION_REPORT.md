# GUILDWARD 独立移管記録

2026-12-05。今後の正式な開発先は [shioa2006-game/GUILDWARD](https://github.com/shioa2006-game/GUILDWARD)。第一章6依頼・第二章8依頼を収録した v0.8 のゲーム、比較用入口、設計・研究・検証履歴を独立させた。

## 対象と履歴の境界

| 対象 | 調査開始時の状態 |
| --- | --- |
| [移管元](https://github.com/shioa2006-game/ONE_PROMPT_WORLDS) | `C:\DevelopmentEnvironment\ONE_PROMPT_WORLDS`。作業ツリーはクリーン。ローカル・リモートmainは `a1c41ef36a568eaa7acd0745e9a0e2d9720d7f4f` |
| ゲーム本体の基準 | `33a95bfbedd7ec8883791dbf10622bade3dbfd2b` の `beyond2/`。正式バランス Rn |
| 最後のゲーム関連変更 | `78db9f8b6d6e95ea3dced4a8905fa12031380862`。v0.9 技術設計6資料を追加。以後の移管元 main と、そのほかのローカル参照に追加の対象変更なし |
| 移管先 | `C:\DevelopmentEnvironment\GUILDWARD`。開始時は空の通常のディレクトリ。GitHubの移管先も `git ls-remote --symref` の出力が空。ブランチは新しく main を使用 |

Git for Windows 2.53.0 の `git subtree split` を使用した。再現する場合、下の作業用ディレクトリと移管先には未使用の場所を指定する。元の作業ツリーには書き込まない。

```powershell
$src = 'C:\DevelopmentEnvironment\ONE_PROMPT_WORLDS'
$dest = 'C:\DevelopmentEnvironment\GUILDWARD'
$scratch = Join-Path $env:TEMP ('guildward-migration-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $scratch
$copy = Join-Path $scratch 'source'
git clone --single-branch --branch main --no-tags --no-hardlinks --no-checkout $src $copy
git -C $copy restore --source=HEAD --staged --worktree -- beyond2
git -C $copy subtree split --prefix=beyond2 --branch=guildward-extracted 78db9f8b6d6e95ea3dced4a8905fa12031380862
git clone --no-local --single-branch --no-tags --branch guildward-extracted $copy $dest
git -C $dest remote remove origin
git -C $dest branch -m main
git -C $dest remote add origin https://github.com/shioa2006-game/GUILDWARD.git
```

抽出直後の先端は `46821218bbcc5024869a10fcc1dd36a55e2186c6`。全27件について旧コミットの `<beyond2の変更SHA>:beyond2` と新コミットのルートツリーが一致した。各版のパス・モード・全blobの内容を同時に照合できる。先端ツリーは `2d8113b1309328bcd3de6cd255383c632e270927`。コミットオブジェクトを読み、全件で author、committer（両者ともタイムスタンプ・タイムゾーンを含む）、メッセージ全文が一致した。通常のチェックアウトに依存せず、この抽出点に戻ればパス・保存キー修正前を再現できる。

抽出ブランチだけを Git 転送でクローンした。抽出時の到達可能オブジェクト680個（blob 530個）、全履歴のファイル名241種。`git fsck --full --no-reflogs --unreachable` で到達不能オブジェクトなし。ディレクトリ名と拡張子を歴代ツリーで調べ、他作品、依存パッケージ、キャッシュ、一時ファイル、鍵ファイルの該当なし。全blobを代表的な秘密鍵・GitHub/AWSキーのパターンで検査し該当なし。最大blobはバランス研究結果 `design/data/balance_v07/results/factors.json`（1,434,266バイト）。

## 容量と内容

通常ファイルの長さの合計。作業ファイルはルートの `.git/` を除く。チェックアウトの改行設定が異なるため、ディスク上のテキストの長さには差がある。抽出前後のGitツリーは同一で、先端の241ファイルのGit内の非圧縮合計は **20,471,585バイト**。GitHubの容量表示やディスクの割当サイズは別の指標。

| 計測時点・範囲 | ファイル数 | バイト |
| --- | ---: | ---: |
| 移管元の作業ファイル全体 | 3,343 | 507,756,577 |
| 移管元 beyond2 の作業ファイル | 241 | 20,474,102 |
| 移管元 .git | 2,987 | 60,360,023 |
| 独立版の抽出直後の作業ファイル | 241 | 20,527,448 |
| 独立版の抽出直後の .git | 26 | 12,156,691 |
| 独立環境の整備・初回push後の作業ファイル | 248 | 20,554,607 |
| 同時点の独立版 .git | 72 | 12,438,425 |

整備後の計測点は `084f2d775d79fb762897703aeb07214c7d892601`。続く公開確認の追記により、報告書とGit管理情報のサイズは増減する。

ルートの `index.html` と `js/` にマップ、描画、音、ギルド、通常・比較モードがある。`design/` に設計、ミッション仕様、バランス研究、Fable・Dots・人間の比較を受けた判断を収録した。`tools/` に自動検査、固定手順、通しプレイ、保存再開検査がある。`verification/` と歴代 `VERIFICATION*.md` に実行結果、画面記録、再現手順がある。v0.9の6資料は [描画調査](design/ASSET_RENDERING_REVIEW.md)、[暫定仕様](design/ASSET_RENDERING_SPEC.md)、[素材台帳](design/ASSET_INVENTORY.md)、[実証計画](design/RENDERING_LAB_PLAN.md)、[SpriteStack出力依頼](design/SPRITESTACK_EXPORT_REQUEST.md)、[実装計画](design/RENDERING_V09_IMPLEMENTATION_PLAN.md)。

## バージョンと旧版の再現

全27件の完全な旧SHA・新SHA・件名を [migration/commit-map.tsv](migration/commit-map.tsv) に保存した。対応表は旧履歴のパス付きログと抽出履歴を古い順に列挙し、各組のツリーとメタデータを照合して作成した。下表は各版の実装点であり、同じ版の後続研究や確認ツールの修正もTSVに残る。過去の資料が引用した旧SHAは当時の出典として読める。

| 版 | 旧SHA | 新SHA | 変更内容 |
| --- | --- | --- | --- |
| v0.1 | `2c55655ab228` | `52724d293c6b` | BEYOND ONE PROMPT 第2作 GUILDWARD（v0.1）を追加し、ギャラリーに掲載 |
| v0.2 | `aaa4da5f44d1` | `1e2d0f875013` | GUILDWARD v0.2：成長と収集の土台と、第一章の改良 |
| v0.3 | `013da6a5fd2b` | `0b03cdadf4f0` | GUILDWARD v0.3：第二章のはじまりと、風守りナギ |
| v0.3.1 | `8ef8bc543f52` | `547b71589622` | GUILDWARD v0.3.1：鍛冶屋の画面を作りなおした |
| v0.3.2 | `005a702fe876` | `04b2919128eb` | GUILDWARD v0.3.2：ナギとは里で出会ってから、4人目に加わるようにした |
| v0.3.3 | `67ddc3e15d72` | `c003d5b1eb58` | GUILDWARD v0.3.3：受けなおしと編成の直し |
| v0.4 | `6f76af1f5cdb` | `cab3b7e34efe` | GUILDWARD v0.4：峠の三つの依頼と、冒険者の能力の成長 |
| v0.4.1 | `c94eb4c4272e` | `297aebd5d864` | GUILDWARD v0.4.1：増えても収まる画面 |
| v0.5 | `cb059e927af5` | `866dfa3e9b58` | GUILDWARD v0.5：第二章の完結 |
| v0.6 | `e9a004fc93a6` | `def37c7eefeb` | GUILDWARD v0.6：第一章・第二章の体験の改善と、UI・操作・保存の直し |
| v0.7 | `1f6746b42214` | `d26d14a03818` | GUILDWARD v0.7の戦闘・操作と比較プレイ環境を実装 |
| v0.7.1 | `970cb258bcc6` | `35b1b4de15c0` | GUILDWARD v0.7.1：発見順によって護衛戦が抜ける不具合を修正 |
| v0.7.2 | `782be661cd3e` | `415205b2b992` | GUILDWARD v0.7.2：戦闘不能の仲間による戦術ヒントを抑制（UI-015） |
| v0.8 | `33a95bfbedd7` | `f98a63dde4ae` | GUILDWARD v0.8：人の比較プレイで選ばれた Rn を、第一章・第二章の正式バランスとして実装 |
| v0.9技術設計 | `78db9f8b6d6e` | `46821218bbcc` | GUILDWARD v0.9の8方向描画設計とアセット受け入れ仕様を追加 |

独立リポジトリで `git show f98a63dde4ae:js/main.js` のように版を指定できる。たとえば v0.7.2 の保存データを再検証するには、次を独立版のルートで実行する。

```powershell
$case = Join-Path $env:TEMP ('guildward-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $case
git archive --format=zip -o "$case/v072.zip" 415205b2b992
Expand-Archive "$case/v072.zip" "$case/v072"
python tools/v08_save_check.py --old "$case/v072"
```

## 独立環境への変更

- [README](README.md) と [比較ガイド](EVALUATION_v0.7_GUIDE.md) に通常・評価用URL、直接起動、ルートからのHTTP起動と検証手順を記載。`v07_display.py --serve` の配信ルート・URL、現役の `git archive` 手順、地図検査の起動説明を更新。資料間の相対参照を検査した。
- `js/main.js` は通常・評価それぞれの進行と設定のキーだけを変更。通常は `guildward_save`・`guildward_opt`、評価は `guildward_eval`・`guildward_eval_opt`。旧 `beyond2_guildward_*` と他作品を読み書きせず、新しい入口は初回状態から始まる。ゲームのセーブ形式、移行、Undo・再開処理を保持した。
- 保存検査は過去版が書いた実際のデータを、テストの一時ブラウザで明示的に新キーに入れる。独立版の自動インポート機能は追加していない。旧版再現ツールが指す旧キーと研究文献の旧参照を保持。保存領域全体を消す処理を検証ツールからも除いた。
- 独立版用の開発規約、キャッシュ等の除外、静的配信用の `.nojekyll` を追加。元ルートに固有の改行規約はなかった。ゲーム本体への差分はキー定数2行。投影やバランスの実装、SpriteStack側の変更はない。
- v0.9の配置候補を `assets/spritestack/gw30/` と `tools/rendering-lab/` に更新した。出力条件・素材数は従来の設計を維持。実装開始時はまず出力依頼書をSpriteStack側へ渡す。

## 移管先での再検証

Node.js v24.13.1、Python 3.12.1、Playwright と Microsoft Edge の使い捨てブラウザで実行。通常プレイの正式モデルは Rn、m10・m12・m13 はそれぞれ16・13・14体。

| 実行内容 | 結果 |
| --- | --- |
| `node tools/rules_test.js` ／ `node design/data/check_maps.js` | 1,483件／2,403件、失敗0 |
| `node tools/v08_routes.js` ／ `node tools/v08_stamp13.js --explain` | 重点3依頼×6編成×2装備条件、固定36本すべて成功。m13の印①②、9手番を再現 |
| `python tools/playthrough.py --fast --test --reload --order m1:GS` | 直接起動で新規開始・仲間選択・移動・戦闘・凍結・依頼完了・帰還。銀貨110・印1のまま再読み込みし「つづきから」でギルドへ。クリック35、キー8、内部操作代行0、ページ例外0 |
| `python tools/migration_check.py` | fileとルート配信HTTPでタイトルのv0.8描画・音声コンテキスト起動・通常と評価の記録および設定を検査。保存A/B/C・R/Rn/R7・標準／一段目のみの選択肢、Bからm12・Cからm13の受注・出発。同一オリジンに置いた旧4キーと他作品用キーを保持 |
| 比較条件 | v0.8の画面が提供する購入装備は「標準」「一段目のみ」。購入装備なし（G0）は固定攻略検査で6編成×3依頼を照合。評価UIに新しい選択肢は追加していない |
| `v06_save_check.py` ／ `v07_save_check.py --v06 <展開先>` | Undo・手番の始め・戦闘前・保存容量制限等21/21。旧v0.6の6依頼のプロフィール、通常・評価相互の読取・書込・削除0、再開・初期化を確認 |
| `v071_save_check.py --v07 <展開先>` ／ `v072_dialogue_check.py` | v0.7の5保存、m12両発見順の護衛戦・増援・敗北と再挑戦・報酬受領。戦闘不能の戦術台詞抑止とUndo・再開後の表示に合格 |
| `v08_save_check.py --old <v0.7.2の展開先>` | ギルド・第二章完了・m13探索・m12戦闘・m10戦闘・m7探索の6ケース。旧条件の途中盤面を保ち、新しい受注は正式Rn。ページ例外0 |
| `migrate*_test.py` | v0.1／v0.2／v0.3.3／v0.4.1／v0.5実データを個別に注入。各21／22／10／11／36項目、失敗0 |
| `v07_display.py --serve --shots DIR` | HTTPでHTMLと全8スクリプトが200。HP・致死・護衛予告を確認。既知のU-10だけ射撃予告5/6で終了コード1。`--settled` でも今回5/6。既存記録の同じ対象・座標付近で再現 |

全14依頼の既存通しログとスクリーンショットは [verification/v08](verification/v08/) に収録。今回のブラウザ通しはm1と評価入口の重点確認。音声は Web Audio の開始・接続までを自動で確認した。音量・音質の聴感と、人間による独立版の最初からのプレイテストは今後の確認事項。

## 公開と旧ギャラリー

1. `C:\DevelopmentEnvironment\GUILDWARD` で `origin` の送信先が `https://github.com/shioa2006-game/GUILDWARD.git` であることと、リモートに参照がないことを再確認。`git push -u origin main` で抽出27件と [独立環境の整備コミット](https://github.com/shioa2006-game/GUILDWARD/commit/084f2d775d79fb762897703aeb07214c7d892601) を送信した。`git ls-remote --symref origin HEAD refs/heads/main` でローカルmainと同じ完全SHAを確認した。
2. GitHub Pagesを「Deploy from a branch」、`main`、`/ (root)` に設定した。公開後、[通常入口](https://shioa2006-game.github.io/GUILDWARD/)・[評価入口](https://shioa2006-game.github.io/GUILDWARD/index.html?eval) と全8本のJSを取得。10リクエストすべてHTTP 200、内容は該当するGit blobとバイト単位で一致した。
3. `python tools/migration_check.py --url https://shioa2006-game.github.io/GUILDWARD/` が公開先で完走した。タイトルのv0.8、Web Audio、通常用新規保存と続き、評価用の保存B→m12／保存C→m13、記録・設定の分離、ページ例外・取得失敗0を確認。公開設定のための人手作業はない。
4. 公開動作確認後、旧ギャラリーの該当カードのプレイ先と変更履歴リンクだけを別のローカルコミット `bec8dee` にした。ブラウザでローカルの `beyond.html#beyond2` のリンク2件と旧公開版の `?eval` を確認。ONE_PROMPT_WORLDSへのpushはしていないため、公開中の旧ギャラリーは従来どおり。人間による移管確認後、リンク変更を公開するか判断できる。
5. 公開検証の追記は独立版mainの別コミット。最新の報告コミットは `git log -1 -- MIGRATION_REPORT.md`、リモートの先端は `git ls-remote origin refs/heads/main` で確認できる。

旧ギャラリーの該当箇所は `assets/js/beyond.js` のGUILDWARD項目（プレイ先 `path` と `changelog`）。サムネイルは旧ギャラリー内を参照できる。旧ゲームを残すことで、旧URLや旧データからの再開も引き続き利用できる。将来、旧入口から案内する場合は元のURLのsearch・hashを新しいベースに付けて引き継ぎ、旧版を遊ぶ明示リンクも残す。
