# 音楽の緊張感 連続評定実験（Web版）

GitHub Pagesで公開する評定ページと、評定データをGoogle Driveに保存するGoogle Apps Script（GAS）。

## ファイル構成

```
index.html        画面（タイトル→同意→参加者情報→説明→音量調節→練習→セット×n→終了）
css/style.css
js/config.js      ★設定（研究者情報・GASのURL・曲リスト・クレジット）
js/main.js        本体
audio/            volume.mp3, practice.mp3, track01.mp3 …
gas/Code.gs       GASに貼り付けるコード（リポジトリに置いたままでよい）
CREDITS.md        使用楽曲のクレジット
```

## 準備の手順

1. **Driveにフォルダを作る**：フォルダのURLの末尾がフォルダIDになる。
2. **GASを作る**：script.google.com →「新しいプロジェクト」→ `gas/Code.gs` の中身を貼り付ける → `ROOT_FOLDER_ID` を書き換える。
3. **権限を許可して試す**：関数 `testSave` を選んで「実行」し、権限を許可する。フォルダに `debug/` と `log` ができればOK。
4. **デプロイ**：「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」、実行ユーザー「自分」、アクセスできるユーザー「全員」。表示されたURL（`…/exec`）をコピーする。
5. **`js/config.js` を編集**：`GAS_URL`、研究者情報、`SONGS`、`CREDITS` を書き換える。
6. **音声を置く**：`audio/` に mp3 を置く（下の変換例を参照）。
7. **push → GitHub Pagesを有効化**：Settings → Pages → Deploy from a branch → `main` / `(root)`。
8. **通しで確認**：`https://<ユーザー名>.github.io/<リポジトリ名>/?debug=1` をスマホで開き、最後まで回答する。Driveの `debug/` にCSVが届くことを確認する。
9. **本番前に件数をリセット**：GASで `resetCounts` を実行。端末側の記録も消すため、確認に使ったスマホではブラウザのサイトデータを削除する。

GASのコードを直したら「デプロイを管理」→ 編集（鉛筆）→ バージョン「新バージョン」。新規デプロイにするとURLが変わるので注意。

## DEBUGモード

URLに `?debug=1` を付けると、評定画面にスキップボタンが出て、データは `debug/` に保存される（件数に数えない）。**QRコードには付けないこと。**

## 保存されるデータ

- `trials/<曲ID>_<参加者ID>_<提示順>_<日時>.csv`：1行1サンプル（`t_s` は曲の再生位置、`rating` は0〜1、0.7が最大緊張マーカー）。各行に参加者ID・セット番号・再生機器・既知か（`familiar`）・中断の有無（`interrupted`）などを含む。
- `practice/`：練習の評定。
- `participants/<参加者ID>.csv`：年齢・性別・訓練年数・EDMを聴く頻度・クラブ/ライブの頻度。
- `log`（スプレッドシート）：1曲1行。集まり具合の確認用。

分析では `interrupted == 1` と `familiar == yes` の評定を除外する。`moved == 0`（一度もスライダーに触れていない）も要確認。

## 曲の選び方

- 1人に同じ曲は出さない（端末のlocalStorageに評定済みの曲を記録）。
- 未評定の曲から、評定件数（中断なし・知らない曲のみ数える）が少ない曲ほど選ばれやすい（重み 1/(件数+1)²）。

## 曲を追加するとき

1. `audio/track31.mp3` のように**新しい番号**で追加する（既存の番号は変えない・再利用しない）。
2. `config.js` の `SONGS` と `CREDITS` に追記し、`SONGSET` を `v2` に上げる。
3. `CREDITS.md` にも追記して push。

## 音声の変換例（ffmpeg）

切り出し・ラウドネスをそろえる・mp3化を一度に行う例（60秒地点から100秒間）：

```bash
ffmpeg -ss 60 -t 100 -i input.wav -af "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.5,afade=t=out:st=99:d=1" \
  -ac 2 -ar 44100 -codec:a libmp3lame -b:a 160k audio/track01.mp3
```
