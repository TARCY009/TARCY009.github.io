#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GBL環境上位リスト生成スクリプト
PvPokeのランキング(オープンソース・シーズンごとに更新)から
各リーグの環境上位を取り込み assets/meta_lists.js を生成する。

使い方: python3 build_meta.py
シーズンが変わったら再実行すれば最新の環境に更新される。
"""
import datetime
import json
import os
import re
import sys
import urllib.request

# --cups-only: 環境上位（META_LISTS・META_EXT）はいまのファイルのまま、特殊カップの一覧（CUP_LISTS）だけ作り直す。
# 毎朝の自動更新が流す（カップは週の途中＝火曜の朝6時に入れ替わるため、毎週月曜の作り直しだけでは遅れる・2026-12-08）
CUPS_ONLY = '--cups-only' in sys.argv
GBL_CUPS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.github', 'gbl_cups.json')

TOP_N = 50    # 環境一覧・パーティ診断・環境スコアが使う基準の件数(変えると環境スコアの基準が動くので固定)
EXT_N = 100   # カウンター検索の「上位100」用。51〜100位は別枠(META_EXT / cup.ext)に出す
LEAGUES = {          # 出力キー: (PvPokeのCP, 表示名)
    "1500": (1500, "スーパー"),
    "2500": (2500, "ハイパー"),
    "0":    (10000, "マスター"),
}
# 特殊カップ。いま開催されているものはカップ定義から自動で拾う(下は常設ぶんの土台)。
# 日本語名は past_cup_names.json から引く(過去のカップと同じ表記にそろえるため)
BASE_CUPS = [
    ("mega", 1500), ("mega", 2500), ("mega", 10000),
    ("premier", 10000), ("premier", 2500), ("classic", 10000),
    ("remix", 1500), ("little", 500), ("summer", 1500), ("catch", 1500),
]
# ゲーム内のカップではない(大会・コミュニティ主催)フォーマットを外すための目印
COMMUNITY = ("Devon", "Battle Frontier", "Battle Tower", "Gymbreakers", "Championship Series",
             "Invitational", "Spice Bowl", "UFC", "Zygarden", "P!P", "Continental", "Worlds",
             "ADL", "TeamUp", "Slitzko", "Faction", "Remix V2", "Silph", "GO Stadium",
             "Draft League", "San Benedetto", "Arrohh")
URL_FORMATS = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/formats.json"

URL = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/rankings/all/overall/rankings-{cp}.json"
URL_CUP = "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/rankings/{cup}/overall/rankings-{cp}.json"

with open("pvp_data.json", encoding="utf-8") as f:
    PVP = json.load(f)
POKE = PVP["pokemon"]
MOVES = PVP["moves"]


def fetch(cp):
    with urllib.request.urlopen(URL.format(cp=cp), timeout=30) as r:
        return json.load(r)


def convert(entry):
    """PvPokeの1件をこのツールのキー形式に変換。対象外ならNone"""
    sid = entry["speciesId"]
    shadow = sid.endswith("_shadow")
    key = sid[:-7] if shadow else sid
    if key not in POKE:
        return None
    p = POKE[key]
    ms = entry.get("moveset", [])
    fast = ms[0] if len(ms) > 0 and ms[0] in MOVES else None
    c1 = ms[1] if len(ms) > 1 and ms[1] in MOVES else None
    c2 = ms[2] if len(ms) > 2 and ms[2] in MOVES else None
    out = {"k": key, "n": ("シャドウ" if shadow else "") + p["n"]}
    if shadow:
        out["s"] = 1
    if fast:
        out["f"] = fast
    if c1:
        out["c1"] = c1
    if c2:
        out["c2"] = c2
    return out


def read_current():
    """いまの assets/meta_lists.js の META_LISTS・META_EXT（--cups-only 用）"""
    with open("assets/meta_lists.js", encoding="utf-8") as f:
        text = f.read()
    out = []
    for name in ("META_LISTS", "META_EXT"):
        m = re.search(r"^window\." + name + r" = (.*);$", text, re.M)
        if not m:
            raise SystemExit(f"assets/meta_lists.js に {name} が見つからない（--cups-only は使えない）")
        out.append(json.loads(m.group(1)))
    return out


meta = {}
meta_ext = {}
if CUPS_ONLY:
    meta, meta_ext = read_current()
for lg, (cp, label) in ({} if CUPS_ONLY else LEAGUES).items():
    rows = fetch(cp)
    picked, skipped = [], []
    for e in rows:
        if len(picked) >= EXT_N:
            break
        c = convert(e)
        if c is None:
            skipped.append(e["speciesId"])
            continue
        picked.append(c)
    meta[lg] = picked[:TOP_N]
    meta_ext[lg] = picked[TOP_N:]
    print(f"{label}(CP{cp}): {len(meta[lg])}匹採用(+拡張{len(meta_ext[lg])}匹) / 変換不可 {len(skipped)}件 {skipped[:5]}")

def schedule():
    """公式記事の日程（gbl_cups.py が書いた .github/gbl_cups.json）から、開催中・これから開催のカップと期間。
    {slug-CP: [[開始日, 終了日], ...]}（日本時間・各日午前6時に切り替わる。終わった期間は入れない）"""
    try:
        with open(GBL_CUPS, encoding="utf-8") as f:
            d = json.load(f)
    except (FileNotFoundError, ValueError):
        return {}
    today = (datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
             - datetime.timedelta(hours=6)).strftime("%Y-%m-%d")
    out = {}
    for c in d.get("cups", {}).values():
        if not c.get("slug"):
            continue
        per = sorted(p for p in c.get("periods", []) if p[1] > today)
        # 続いた週（12/15〜12/22 と 12/22〜12/29）は1つの期間にまとめる
        merged = []
        for a, b in per:
            if merged and merged[-1][1] == a:
                merged[-1][1] = b
            else:
                merged.append([a, b])
        if merged:
            out.setdefault(c["slug"], []).extend(merged)
    return out


def build_cup_list():
    """公式の日程で開催中・これから開催のカップ + 情報元のカップ定義で開催中のもの + 常設ぶん を、日本語名つきで並べる"""
    names = {}
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                               "past_cup_names.json"), encoding="utf-8") as f:
            names = json.load(f)
    except FileNotFoundError:
        print("past_cup_names.json が見つからないので英語名で出す")
    live, titles = [], {}
    try:
        with urllib.request.urlopen(URL_FORMATS, timeout=30) as r:
            for f in json.load(r):
                slug, cp = f.get("cup"), f.get("cp")
                if not slug or slug == "custom" or not cp:
                    continue
                t = f.get("title", "")
                titles[f"{slug}-{cp}"] = t
                if any(c.lower() in t.lower() for c in COMMUNITY):
                    continue          # ゲーム内のカップではないので出さない
                live.append((slug, cp))
    except Exception as e:
        print(f"カップ定義が取れなかったので常設ぶんだけ出す ({e})")
    sched = schedule()
    official = []
    for key in sched:
        slug, cp = key.rsplit("-", 1)
        official.append((slug, int(cp)))
    out, seen = [], set()
    for slug, cp in official + live + BASE_CUPS:
        key = f"{slug}-{cp}"
        if key in seen:
            continue
        seen.add(key)
        out.append((slug, cp, names.get(key) or titles.get(key) or key, sched.get(key)))
    # 並び: 開催中 → これから開催（始まる順）→ そのほか（いままでの順）
    today = (datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
             - datetime.timedelta(hours=6)).strftime("%Y-%m-%d")
    def order(x):
        per = x[3] or []
        if any(a <= today < b for a, b in per):
            return (0, "")
        if per:
            return (1, per[0][0])
        return (2, "")
    return sorted(out, key=order)   # sorted は安定なので、同じ組の中はいままでの順


def fetch_cup(cup, cp):
    with urllib.request.urlopen(URL_CUP.format(cup=cup, cp=cp), timeout=30) as r:
        return json.load(r)


cups_out = []
for slug, cp, label, per in build_cup_list():
    try:
        rows = fetch_cup(slug, cp)
    except Exception as e:
        print(f"{label}: データなし→スキップ ({e})")
        continue
    picked = []
    for e in rows:
        if len(picked) >= EXT_N:
            break
        c = convert(e)
        if c is not None:
            picked.append(c)
    ent = {"slug": f"{slug}-{cp}", "label": label, "cp": cp,
           "list": picked[:TOP_N], "ext": picked[TOP_N:]}
    if per:
        ent["per"] = per   # 公式の日程の開催期間（日本時間・開始日〜終了日の午前6時）。画面が「開催中」を出す
    cups_out.append(ent)
    print(f"{label}(CP{cp}): {len(picked[:TOP_N])}匹採用(+拡張{len(picked[TOP_N:])}匹)")

with open("assets/meta_lists.js", "w", encoding="utf-8") as f:
    f.write("// 環境上位リスト。build_meta.py で再生成する\n")
    f.write("// META_LISTS=上位50(環境一覧・パーティ診断・環境スコアの基準) / META_EXT=51〜100位(カウンター検索の「上位100」専用)\n")
    f.write("window.META_LISTS = " + json.dumps(meta, ensure_ascii=False, separators=(",", ":")) + ";\n")
    f.write("window.META_EXT = " + json.dumps(meta_ext, ensure_ascii=False, separators=(",", ":")) + ";\n")
    f.write("window.CUP_LISTS = " + json.dumps(cups_out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("assets/meta_lists.js を出力した")
