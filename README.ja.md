# CastDeck

**ChatGPT・Google Gemini・PixAI 対応のローカル完結型キャラクター参照シート管理＆プロンプトディレクター。**

[![CI](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml/badge.svg)](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-MV3-4f46e5.svg)](#インストール)
[![Zero Backend](https://img.shields.io/badge/Backend-ゼロサーバー%20%2F%20ローカル完結-059669.svg)](#プライバシーと設計)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

[English](README.md) | [简体中文](README.zh-CN.md) | 日本語 | [한국어](README.ko.md)

<p align="center">
  <img src="docs/demo-workflow.svg" alt="CastDeck ワークフローデモ" width="100%">
</p>

---

## CastDeck が解決すること

Web 版 AI 画像生成で同じオリジナルキャラ（OC・漫画・ストーリーボード）を描き続けるとき、毎日起きる 4 つの煩わしさをまとめて解消します：

1. **毎回ファイルを選び直す手間**：新規チャットのたびに正面・横顔・体型シートを探してアップロードする必要がなくなります。
2. **否定語による誤描画**：`「メガネなし」` と書くと「メガネ」という単語に引っ張られて逆に描かれてしまう問題を、デフォルト記述そのものを外す方式で回避します。
3. **Web エディタの癖**：ProseMirror / Lexical / Quill の長文ファイル化・空行崩れ・遅延マウントされるアップロードメニューを安定制御します。
4. **複数キャラ混線**：2 人同時に登場する場面で髪色や小物の変更が別キャラへ波及するのを防ぎます。

**CastDeck** はブラウザ内だけで動作します——**サーバー不要・CLI 不要・アカウント不要**。

---

## 主な機能

<p align="center">
  <img src="docs/ui-overview.svg" alt="CastDeck ポップアップと管理画面" width="100%">
</p>

- **3 サイト対応 DOM 注入エンジン（`ChatGPT` / `Gemini` / `PixAI`）**
  - **ChatGPT**：SPA 画面遷移対応、Markdown 保持リードバック、長文貼り付けテキスト維持（1,000 文字以上）、ライブラリ内同名ファイル再利用（`dHash` サムネイル検証付き）。
  - **Google Gemini**：遅延マウント `<uploader>` メニュー展開、Lexical 貼り付け、Quill 空行 `<p><br></p>` 認識、体型参照を先に並べる縮み防止順。
  - **PixAI**：画像ダイアログ自動開閉、6 枠上限管理、推定クレジット変化通知、`@画像N` プレースホルダーの自動 `@` タグ変換。
- **4 言語完全対応（EN / 简体中文 / 日本語 / 한국어）**
  - UI・プリセット・デモキャラ・指示ブロック・各サイト日本語／韓国語／中国語／英語ボタンラベルをネイティブサポート。
- **ビジュアル参照シート管理（CastDeck Studio）**
  - PNG / JPG / WebP / SVG をドラッグ＆ドロップ（正面・横顔・体型・一体・小物）。最大 2048px へ自動リサイズ＆SHA-256 指紋計算。
  - ワンクリック **デモキャラ読込（Aria & Kael）** 付き。JSON バックアップの出力・復元にも対応。
- **任意：BYOK AI セマンティック競合チェック**
  - デフォルトはオフ（遅延ゼロのローカルルールで静かに動作）。お持ちの OpenAI 互換または Gemini API キーを設定すれば複数キャラの主語分離にも対応します。

---

## インストール

1. [Releases](https://github.com/XelestiaIXIX/castdeck/releases/latest) から `castdeck-v0.2.0.zip` をダウンロードして解凍します。
2. `chrome://extensions/`（Brave / Edge も同様）を開き、**デベロッパーモード**を有効にします。
3. **パッケージ化されていない拡張機能を読み込む** から展開したフォルダを選択します。
4. **CastDeck → キャラ管理** を開き、**デモキャラ読込（Aria & Kael）** または自分の参照シートを追加します。
5. ChatGPT / Gemini / PixAI のタブを再読み込みし、`+` ボタン横の **指示+参照画像** / **参照画像のみ** / **指示文のみ** をクリックします。

---

## プライバシーと設計

- **100% ローカルファースト**：メタデータと参照画像はブラウザの `chrome.storage.local`（`unlimitedStorage`）のみに保存されます。
- **最小権限**：標準では `chatgpt.com` / `chat.openai.com` / `gemini.google.com` / `pixai.art` のみ。BYOK 外部 API は有効化時のみ `optional_host_permissions` で許可を求めます。
- **自動送信なし**：下書き準備まで行い、最終確認と送信は常にユーザーが行います。

---

## ライセンス

[MIT](LICENSE)
