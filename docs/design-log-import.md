# 設計ログの取り込み（受け付けるデータ）

Figma プラグイン（edit recod）が書き出す **設計ログ（HTML）** を読み込み、各行を設計根拠（`rationale_comments` の 1 行）として保存する機能の、受け付けるデータの決まりをまとめる。

- 画面：設計ページの左のレイヤーツリーの下にある「📥 ログをインポート」
- 実装
  - 読み込み・変換：`frontend/src/infra/rationaleApi.ts` の `parseRationaleHtml` と `importRationalesFromHtml`
  - 自動の紐づけ：`frontend/src/domain/designDecision/services/timelineLink.ts` の `autoTargetForImport` と `payloadForChoice`
  - 保存：`POST /api/projects/:id/rationales/import`（`backend/src/controllers/rationalesController.ts` の `importProjectRationalesHandler`）
- 判断型の定義は [domain.md の「設計時の判断型」](./domain.md) を見る。

---

## 1. 受け付けるファイル

|項目|決まり|
|---|---|
|形式|HTML（拡張子 `.html` / `.htm`）|
|文字コード|UTF-8|
|中身|`<table>` の `<tbody>` の中の `<tr>` を 1 行ずつ読む（`<thead>` は読まない）|
|1 行の列|`<td>` が **10 個以上** ある行だけを読む。足りない行は数えずに飛ばす|
|画像|`<img src="data:image/...;base64,...">`（data URL）。外部 URL も `src` のまま保存するが、表示できるとは限らない|

---

## 2. 列の定義（0 から数える）

edit recod の書き出しの見出し `# / 時刻 / 操作 / 種類 / 要素名 / 変更内容 / 画像 / 判断の種類 / 対象の階層 / コメント` と同じ並び。

|列|見出し|例|取り込みでの使い方|必須|
|---|---|---|---|---|
|0|#|`66`|使わない|—|
|1|時刻|`12:20:19`|使わない（保存の順番はログの並び順）|—|
|2|操作|`スタイルプロパティ変更`|使わない|—|
|3|種類|`STYLE:PAINT` / `VECTOR`|使わない|—|
|4|要素名|`A_checkbox`|Figma のレイヤー名。**自動の紐づけ**に使う（5 章）|—|
|5|変更内容|`塗り: #000 → #262B8C`|**タイトル**（`payload.title`）と **操作内容**（`operation_content`）。空ならタイトルなし|—|
|6|画像|`<img src="data:...">`|**記録時の画面**（`payload.snapshots`）。何枚でもよい|—|
|7|判断の種類|`クラス・デザイントークンの目的の明示<br><small>classOrTokenPurposeDetermineType</small>`|`<small>` の中の **英語名**で判断型を決める（3 章）。日本語の部分は使わない|**必須**|
|8|対象の階層|`属性<br><small>Attribute</small>`|`<small>` の中の値を **対象の階層**（`payload.targetLayer`）にする（4 章）|—|
|9|コメント|`商品の素材感を際立たせるため…`|判断型の **メインのコメント欄**と、一覧の本文（`content`）|**必須**|

---

## 3. 判断の種類（列 7 の `<small>`）

判断型の英語名（`englishName`）か、以前の名前（`logAliases`）を書く。対応は判断型の定義ファイル（`frontend/src/domain/designDecision/types/`）にあり、`findDecisionTypeByEnglishName` で引く。

|判断型（code）|英語名|以前の名前（これも受け付ける）|
|---|---|---|
|オブジェクトの作成（`object_creation`）|`objectCreationDetermineType`|`objectPurposeDetermineType`|
|オブジェクトの担当範囲（`object_scope`）|`objectScopeDetermineType`|`childCompositionDetermineType`|
|トークン・クラスの設計判断（`token_class_design`）|`tokenClassDesignDetermineType`|`classOrTokenPurposeDetermineType`, `classOrTokenReuseDetermineType`, `classAdoptionDetermineType`, `designTokenAdoptionDetermineType`|
|静的プロパティの調整判断（`static_property`）|`staticPropertyDetermineType`|`targetDeviceDetermineType`（想定デバイス）|
|動的プロパティの調整判断（`dynamic_property`）|`dynamicPropertyDetermineType`|—|
|オブジェクトの配置(順序・間隔)の判断（`arrangement`）|`arrangementDetermineType`|—|
|状態設計（`state_design`）|`stateDesignDetermineType`|`stateDetermineType`, `statesDetermineType`|
|データ入力の設計判断（`data_input`）|`dataInputDetermineType`|—|
|状態遷移の設計判断（`state_transition`）|`stateTransitionDetermineType`|—|

- 大文字・小文字は区別する。前後の空白は無視する。
- 上の表にない名前の行は取り込まない。たとえば以前の #9 `interactionDetermineType` は取り込まず、「判断の種類なし」として数える。
- オーバレイ設計は判断型ではないので、ログからは取り込めない。

---

## 4. 対象の階層（列 8 の `<small>`）

|ログの値|保存する値（`payload.targetLayer`）|
|---|---|
|`Page`|`page`|
|`Template`|`template`|
|`Organism`|`organism`|
|`Molecule`|`molecule`|
|`Atom`|`atom`|
|`Attribute`|`attribute`|
|それ以外・空|保存しない|

対象の階層は、未紐づけの設計根拠を手で紐づけるときの絞り込みに使う。右の「未紐づけの設計根拠」パネルでは、選択中のレイヤーと同じ層のものだけが出る。判断型の決め方には使わない。

---

## 5. 自動の紐づけ（列 4 の要素名）

取り込んだ行は、要素名と判断型から付け先を自動で決める（`autoTargetForImport`）。

|条件|付け先|
|---|---|
|要素名と同じレイヤー名（`figmaId`）のレイヤーが **ちょうど 1 つ**あり、その判断型をその層の **コンポーネント**に記録できる|そのコンポーネント（構造型の左コンテナにも出る）|
|上に当てはまらず、判断型を **リンク**に記録でき（状態遷移など）、そのレイヤーに **画面遷移**がある|そのリンク（リンク線の下のコンテナに出る）|
|同じ名前のレイヤーが **複数**ある|未紐づけ（`ambiguous`）|
|同じ名前のレイヤーが **ない**（`(unknown)` など）|未紐づけ（`not_found`）|
|判断型を属性にしか記録できない（静的・動的プロパティなど）、または層が合わない|未紐づけ（`unsupported`）。プロパティは研究者が選ぶ|

- 未紐づけの行も、プロジェクト（`project_id`）に付けて保存する。時系列型ビューにはすべて出る。
- 構造型に出すには、未紐づけの設計根拠パネルか時系列型の編集で、要素（とプロパティ）に紐づける。
- 自動の紐づけは、取り込む時点でキャンバスにあるレイヤーで判定する。先に GUI 成果物（SVG）を取り込んでおく。

---

## 6. 保存される形（`rationale_comments` の 1 行）

|列|入る値|
|---|---|
|`project_id`|取り込んだプロジェクト|
|`determine_type`|3 章で決めた判断型の code|
|`content`|コメント（列 9）|
|`payload`|下の表|
|`operation_content`|変更内容（列 5）。空なら `NULL`|
|`layer_node_id` / `screen_transition_id`|5 章で自動で紐づいたときだけ。紐づかなければ `NULL`|
|`created_at`|取り込んだ時刻を基準に、**ログの並び順に 1ms ずつずらす**（時系列型の並びがログと同じになる）|

`payload` の中身:

|キー|入る値|
|---|---|
|メインのコメント欄|コメント（列 9）。判断型ごとに欄が違う（例：トークン・クラスの設計判断は「採用理由」、オブジェクトの担当範囲は「担当範囲の理由」）。決め方は `mainTextField`（`main` の印がある文章欄、なければ先頭の文章欄）|
|`title`|変更内容（列 5）の全文。空なら入れない（表示は判断型の名前になる）|
|`snapshots`|画像（列 6）の `[{ dataUrl }]`。画像がなければ入れない|
|`targetLayer`|対象の階層（4 章）。なければ入れない|

---

## 7. 取り込まない行と、取り込み結果の数

|取り込まない行|数え方（取り込み画面の表示）|
|---|---|
|`<td>` が 10 個未満の行|数えない|
|判断の種類（列 7）に `<small>` がない、または 3 章にない名前|`skippedNoDetermineType`（判断の種類なし）|
|コメント（列 9）が空|`skippedNoContent`（コメントなし）|

取り込み画面には、ファイルを選んだ時点で次の数が出る（保存の前に確かめられる）。

- `rawTotal`：読んだ行（10 列以上）
- `total`：取り込む行
- `linked`：自動で紐づいた行
- `unlinked`：未紐づけの行。内訳は `unlinkedAmbiguous`（同じ名前が複数）・`unlinkedNotFound`（見つからない）・`unlinkedUnsupported`（自動では付けられない判断型）

---

## 8. API（`POST /api/projects/:id/rationales/import`）

フロントエンドは、変換した行を **100 行ずつ**送る。時系列型で 1 ステップを手で足すときも、同じ API に 1 行だけ送る。

```json
{
  "rows": [
    {
      "projectId": "<projects.id>",
      "determineType": "token_class_design",
      "content": "商品の素材感を際立たせるためのキャンバス。",
      "payload": {
        "comment": "商品の素材感を際立たせるためのキャンバス。",
        "title": "description: (初期値不明) → 商品の…",
        "targetLayer": "attribute",
        "snapshots": [{ "dataUrl": "data:image/png;base64,..." }]
      },
      "operationContent": "description: (初期値不明) → 商品の…",
      "target": { "kind": "component", "layerNodeId": "<layer_nodes.id>" }
    }
  ]
}
```

- `rows`：空でない配列（**必須**）
- `determineType`：判断型 9 種の code のどれか（**必須**）。`overlay` は受け付けない
- `content`：文字列（**必須**）
- `payload`：オブジェクト（**必須**）
- `target`：省略か `null` なら未紐づけ。`component` / `attribute` / `link` / `state` を指定できる（`overlay` は不可）。付け先が DB にない（リンクがまだ保存されていないなど）ときは、エラーにせず未紐づけで保存する
- 応答：`{ "imported": <保存した行数>, "rows": [...] }`。プロジェクトがなければ 404
- 1 回に送れる大きさは、サーバーの JSON の上限（50MB）まで。画像（data URL）が多いログは、100 行ずつに分けても大きくなるので注意する

---

## 9. 例（1 行）

```html
<table>
  <thead>
    <tr><th>#</th><th>時刻</th><th>操作</th><th>種類</th><th>要素名</th><th>変更内容</th><th>画像</th><th>判断の種類</th><th>対象の階層</th><th>コメント</th></tr>
  </thead>
  <tbody>
    <tr>
      <td>1</td><td>15:12:02</td><td>プロパティ変更</td><td>VECTOR</td>
      <td>A_checkbox</td>
      <td>格納先: EC → O_cart_item</td>
      <td><img src="data:image/png;base64,AAAA"></td>
      <td>トークン・クラスの設計判断<small>tokenClassDesignDetermineType</small></td>
      <td>原子<small>Atom</small></td>
      <td>同じ画面のギフトラッピング欄でもすでに使っているチェックボックスを選んだ。</td>
    </tr>
  </tbody>
</table>
```

この行は「トークン・クラスの設計判断」として、レイヤー `A_checkbox` がキャンバスに 1 つだけあれば、そのコンポーネント（原子のクラス）に自動で紐づく。

- タイトル：「格納先: EC → O_cart_item」
- 採用理由：コメントの文
- 記録時の画面：画像 1 枚

---

## 10. 注意

- **同じログを 2 回取り込むと、同じ設計根拠が 2 件できる**（重複は見ない）。
- 判断型の名前を増やす・変えるときは、判断型の定義ファイルの `englishName` / `logAliases` を直す。この文書の 3 章も合わせる。
- 時刻（列 1）は保存しない。保存される `created_at` は取り込んだ時刻なので、作業した時刻の分析には使えない。
