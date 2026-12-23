**日本語** | [English](README.en.md)

# 冒険の書が消える夜 — セーブデータ破損とエラー処理のラボ

窓のあかり1つが、1ビット。16階建ての塔が、あなたの冒険の書です。電池切れ、衝撃、宇宙線で塔を壊し、**同じ傷でも、門番しだいで結末が変わる**ことを確かめるドット絵のWebアプリです。

### ▶ [ブラウザで遊ぶ](https://kumi0708.github.io/game-save-integrity-lab/)

[![宇宙線で1ビットが反転し、塔が消され、ECCでは直るまで](docs/images/demo.gif)](https://kumi0708.github.io/game-save-integrity-lab/)

インストール不要で、スマートフォンでも動きます。光っているボタンを順に押すと、上の流れを体験できます。

| [あかりの塔](#1-1ビットを窓にする) | [窓の中](#2-01は-2つの谷) | [宇宙](#6-宇宙eccと見回り) |
| :---: | :---: | :---: |
| ![塔](docs/images/ray-ja.png) | ![窓の中](docs/images/cell-strike.png) | ![人工衛星](docs/images/orbit-scrub.png) |
| 壊して、門番に調べさせる | 1ビットの物理をさわる | 放射線からデータを守る |

## 目次

1. [1ビットを窓にする](#1-1ビットを窓にする)
2. [0と1は、2つの谷](#2-01は-2つの谷)
3. [壊れ方は、原因で違う](#3-壊れ方は原因で違う)
4. [チェックサム：気づけるが、直せない](#4-チェックサム気づけるが直せない)
5. [ECC：壊れた場所を割り出す](#5-ecc壊れた場所を割り出す)
6. [宇宙：ECCと見回り](#6-宇宙eccと見回り)
7. [8つの結末](#7-8つの結末)
8. [夜景の描き方](#8-夜景の描き方)
9. [アプリの作り](#9-アプリの作り)

## 1. 1ビットを窓にする

![塔が消えた場面](docs/images/screen-ja.png)

塔の1階が1バイト、窓8つが8ビットです。上から名前、レベル、HP、お金と続き、いちばん下の階に合計（検査値）が入ります。左のステータスは窓から毎回読みもどしているので、窓を1つ押すだけで勇者の姿が変わります。

空の月は、カセットの中のコイン電池です。電圧が下がると月が暗くなり、窓のあかりも弱ります。

実装：[`encode` / `decode` / `Book`](js/core.js)

## 2. 0と1は、2つの谷

![2つのインバータと、電圧ごとの谷の形](docs/images/sram-cell-ja.svg)

SRAMの1ビットは、互いに反対の値を出し合う2つの回路（インバータ）で保たれます。2つの電圧の差を `x` とすると、動きは次の式で表せます。

```js
const cellForce = (x, V) => V * Math.tanh(G * x / 2) - x;   // 電圧Vが足りるときだけ、谷が2つできる
```

アプリの地形は、この式を積分して描いています。

| 弱い粒子：山を越えられない | 強い粒子：0に反転 | 電圧不足：山が消える |
| :---: | :---: | :---: |
| ![弱い粒子](docs/images/cell-strike.png) | ![反転](docs/images/cell-flip.png) | ![谷が1つ](docs/images/cell-low.png) |

粒子が通ると電子と正孔が生まれ、その電荷が玉を押します。部品は壊れず、値だけが変わります。電圧が低いほど山も低く、小さな電荷で反転します。

実装：[`cellForce` / `cellEnergy` / `Cell`](js/core.js)

## 3. 壊れ方は、原因で違う

![電池、接触不良、宇宙線の壊れ方の模様](docs/images/damage-ja.svg)

| 電池の劣化 | 書きこみ中の衝撃 |
| :---: | :---: |
| ![電池が弱り、窓がばらばらに倒れる](docs/images/battery.png) | ![1列だけ点いたままになる](docs/images/kick.png) |

- **電池**：窓ごとに、持ちこたえられる最低の電圧が違います。足りなくなった窓から倒れ、電圧を戻しても直りません。
- **衝撃**：書きこみ中に接点が浮き、データ線1本が1に固定された場合を再現します。
- **宇宙線**：1つの窓だけが反転します。

![電圧と壊れた窓の数](docs/images/battery-curve-ja.svg)

実装：[`sag` / `shock` / `flip`](js/core.js)

## 4. チェックサム：気づけるが、直せない

![足し算による検査](docs/images/checksum-ja.svg)

騎士は15階ぶんの数を足し、いちばん下の階の合計と比べます。合わなければ、塔の全階を0で上書きします。

| 1階ずつ足し算 | 上の階から消していく | 消えた |
| :---: | :---: | :---: |
| ![検査中](docs/images/sum-ja.png) | ![消去中](docs/images/erasing.png) | ![消えた塔](docs/images/erased-ja.png) |

壊れたのは128の窓のうち1つ。残りを消したのは、門番の処理です。となりの塔（冒険の書2と3）は無事です。

足し算には弱点もあります。2か所の変化が打ち消し合うと、合計は変わりません。

![打ち消し合う2か所を見のがす](docs/images/slipped.png)

実装：[`checksum` / `inspect`](js/core.js)

## 5. ECC：壊れた場所を割り出す

![4つの検査グループが12番目を指す](docs/images/ecc-ja.svg)

ECC（誤り訂正符号）は、1階の8ビットに検査用の5ビットを足します。緑の塔がその5ビットです。ハミング符号に全体の検査を加えたSECDEDという方式で、**1ビットの誤りは直し、2ビットの誤りは見つけます**。

| 同じ傷を見つける | 直して、つづきへ |
| :---: | :---: |
| ![傷に照準が合う](docs/images/fix-ja.png) | ![直った塔](docs/images/healed-ja.png) |

![同じ傷の3つの結末](docs/images/same-damage-ja.svg)

テストでは、全256値のすべての1ビット誤りと2ビット誤りを試しています。

実装：[`eccBits` / `eccDecode`](js/core.js)

## 6. 宇宙：ECCと見回り

高エネルギー粒子が回路の値を反転させる現象を、単一事象反転（SEU）と呼びます。ECCが直せるのは1行に1つまでなので、2つめが当たる前に見回って直します。これがスクラビングです。

| 対策なし | ECCだけ | ECC＋見回り |
| :---: | :---: | :---: |
| ![対策なし](docs/images/orbit-none.png) | ![ECCだけ](docs/images/orbit-ecc.png) | ![ECCと見回り](docs/images/orbit-scrub.png) |

赤い行は、もう読めないデータです。

![時間と読めるデータの割合](docs/images/orbit-curve-ja.svg)

実装：[`Orbit`](js/core.js)

## 7. 8つの結末

結末は決め打ちではなく、128個の窓（ECCでは208個）を本当に調べて決まります。アプリの「結末」から、どれでも再現できます。

| | | |
| :---: | :---: | :---: |
| ![](docs/images/safe.png)<br>**ぶじ再開**<br>傷なし × チェックサム | ![](docs/images/warped.png)<br>**ゆがんだ勇者**<br>宇宙線 × 門番なし | ![](docs/images/erased-ja.png)<br>**消えた冒険の書**<br>宇宙線 × チェックサム |
| ![](docs/images/slipped.png)<br>**すりぬけ**<br>打ち消す2か所 × チェックサム | ![](docs/images/healed-ja.png)<br>**修理完了**<br>宇宙線 × ECC | ![](docs/images/column.png)<br>**1列まるごと**<br>衝撃 × ECC |
| ![](docs/images/refused.png)<br>**ひらかずの書**<br>電池切れ × ECC | ![](docs/images/misfix.png)<br>**直したつもり**<br>同じ階に3か所 × ECC | |

データが壊れることと、壊れたデータをどう扱うかは、別の問題です。

## 8. 夜景の描き方

![描画の流れ](docs/images/render-ja.svg)

画像ファイルは使っていません。塔、月、人物をコードで描き、WebGL2のシェーダーで夜景にします。

| 素材の色 | 光るもの | 合成後 |
| :---: | :---: | :---: |
| ![昼の色の塔](docs/images/layer-base.png) | ![窓と月だけ](docs/images/layer-glow.png) | ![夜景](docs/images/layer-final.png) |

石壁の明るさは、窓あかりのぼかしから計算します。だから窓が消えると、壁も自然に暗くなります。水面は1行ごとに横へずらした反射、オーロラと雲はノイズ、色の境目は4×4のディザです。

実装：[`gl.js`](js/gl.js)、[`art.js`](js/art.js)

## 9. アプリの作り

![構成](docs/images/architecture-ja.svg)

ライブラリもビルドも使わない、素のHTML・CSS・JavaScript（ES Modules）です。外部から読み込むのはフォント（DotGothic16）だけです。`core.js` が判定を一瞬で終え、`main.js` がその結果を順番に演じます。

| ファイル | 役割 |
| --- | --- |
| [js/core.js](js/core.js) | 冒険の書、壊れ方、チェックサム、ECC、回路、衛星 |
| [js/world.js](js/world.js) | 3つの場面と動き |
| [js/gl.js](js/gl.js) | 光、空、水面、雨のシェーダー |
| [js/art.js](js/art.js) | 塔、月、衛星、人物のドット絵 |
| [js/main.js](js/main.js) | 操作と演出の順番 |
| [js/sound.js](js/sound.js) | 矩形波、三角波、ノイズの効果音 |
| [js/i18n.js](js/i18n.js) | 日本語と英語の文 |
| [tests/core.test.mjs](tests/core.test.mjs) | 自動テスト |
| [scripts/](scripts) | READMEの図、画面写真、GIFの作成と通し確認 |

<img src="docs/images/mobile.png" width="280" alt="スマートフォンの画面">

スマートフォンでは塔を画面の上に固定し、下で操作します。OSで「視差効果を減らす」を選んでいると、揺れと光を抑えます。

## 手元で動かす

```bash
python3 -m http.server 8000
```

ブラウザで `http://localhost:8000` を開いてください。テストには Node.js を使います。

```bash
npm test
```

## 実際との違い

しくみが見えるように、簡略化と誇張をしています。

- データの並びと足し算の検査は、このアプリ独自の簡単なものです。特定のゲームのプログラムは再現していません。
- 「不一致なら0で上書き」は、SFC版『ドラゴンクエストV』の解析として語られる挙動に着想を得ています。一次資料は確認できていません。
- 窓ごとの電圧の差、粒子の強さ、放射線の頻度は、実際より大きくしています。
- 外したカセットを落としただけで、必ずデータが消えるわけではありません。

参考：[SRAMのデータ保持電圧の研究（UC Berkeley）](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2007/EECS-2007-74.html)、[スクラビングの解説（NASA NEPP）](https://nepp.nasa.gov/files/24438/Berg_SEE-MAPLD2013_Scrubbing.pdf)

## このプロジェクトについて

非公式の学習用プロジェクトです。キャラクター、ドット絵、効果音はすべて独自に作りました。ゲームの権利者とは関係ありません。

ライセンスは [MIT](LICENSE) です。
