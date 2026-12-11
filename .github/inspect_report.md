### 🔍 データの自動点検（2026-12-12 08:45）: 止める 1件（公開していません）

- ✖ 自動で直せなかった: 作り直しが build_mega_preview.py で失敗: st.py", line 492, in _call_chain
    result = func(*args)
             ^^^^^^^^^^^
  File "/opt/hostedtoolcache/Python/3.12.16/x64/lib/python3.12/urllib/request.py", line 639, in http_error_default
    raise HTTPError(req.full_url, code, msg, hdrs, fp)
urllib.error.HTTPError: HTTP Error 521: <none>

- ⛔ 答え合わせの不合格 1件（19件中）
  - ✖ rocket-rank: .claude/checks/rocket-check.html が最後まで動きませんでした
    実行中…
    /* 2026-10-23の点検で作った答え合わせ（R団戦タイプ別火力ランキング・ロケット団 1対1ランキングの画像）。
    ① /rocket/type/ の一覧を、ページとは別に書いた計算（pvp_data.json から直接・PvpEngine は使わない）と全件くらべる
    ② /rocket/type/ のグラフ画像（1980・1920）で、見出し・TOP10の札が右上の札に重ならない／枠からはみ出さない
    ③ /rocket/ 1対1ランキングの画像（rkImgSVG）が画面の上位10行と同じ（名前・DPT・秒数・★）で、
    見出しの「人と何匹目」が正しく、文字が棒・右端・右上の札にかからない
    ④ 計算し直しているあいだは「画像を保存」を出さない（前のあいての数字で保存しない）
    答え（比べ方）を変えるときは必ずタダシさんに確認すること。 */
