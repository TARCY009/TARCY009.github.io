#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GOバトルリーグのカップの日程を公式記事から読む（2026-12-08タダシさん指示「今シーズンのカップが特殊カップに出ていない」）。

いちばん新しい「GOバトルリーグ：◯◯」の公式記事（season_auto.py と同じ探し方）から
  ①日程（日本時間 午前6時区切りの週ごとに開催されるリーグ・カップ）
  ②カップごとの参加条件（CP上限・参加できるタイプ・参加できないタイプ・参加できないポケモン）
を読み、カップ名を環境リストのカップの呼び名（past_cup_names.json の「slug-CP」）に当てて
.github/gbl_cups.json に書く。build_meta.py がこれを見て、開催中・これから開催のカップを特殊カップの一覧に入れ、
data_inspect.py（I9）が「開催中なのに一覧に無いカップ」「名前を当てられないカップ」を要確認で知らせる。

当て方は規則だけ（推測しない）:
  「スーパーリーグ：メガバージョン」→ mega-1500（ハイパー 2500・マスター 10000）
  「◯◯カップ：スーパーリーグバージョン」→ 呼び名表で「◯◯カップ」または「◯◯カップ(スーパー)」の CP1500 のもの
  「スーパーリーグ」「マスターリーグ」など素のリーグ → ふつうのリーグ（カップではない）
  どれにも当たらない名前は unmapped に残し、人が CUP_SLUG_MANUAL に足す（毎朝の点検が要確認で知らせる）

使い方: python3 gbl_cups.py            （記事を読んで書く・読めなければ前のまま）
        python3 gbl_cups.py --dry-run  （書かずに結果だけ出す）
        python3 gbl_cups.py URL        （記事を指定）
"""
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
OUT = os.path.join(ROOT, '.github', 'gbl_cups.json')
NAMES = os.path.join(ROOT, 'past_cup_names.json')

# 規則で当てられないカップ名 → 環境リストのカップの呼び名（slug-CP）。人が確かめて足す
CUP_SLUG_MANUAL = {
}
LEAGUE_CP = {'リトル': 500, 'スーパー': 1500, 'ハイパー': 2500, 'マスター': 10000}
DATE_RE = re.compile(r'^(\d{1,2})月(\d{1,2})日\s*[-–〜~ー]\s*(\d{1,2})月(\d{1,2})日$')
VER_RE = re.compile(r'^(.+?)[：:]\s*(リトル|スーパー|ハイパー|マスター)リーグバージョン$')
LEAGUE_MEGA_RE = re.compile(r'^(リトル|スーパー|ハイパー|マスター)リーグ[：:]\s*メガバージョン$')
LEAGUE_RE = re.compile(r'^(リトル|スーパー|ハイパー|マスター)リーグ$')


def looks_like_name(l):
    return bool(VER_RE.match(l) or LEAGUE_MEGA_RE.match(l) or LEAGUE_RE.match(l)
                or (l.endswith('カップ') and len(l) <= 40))


def map_name(name, names):
    """公式のカップ名 → (種類, slug-CP, CP)。種類は cup / league / None(当てられない)"""
    if name in CUP_SLUG_MANUAL:
        s = CUP_SLUG_MANUAL[name]
        return 'cup', s, int(s.rsplit('-', 1)[1])
    m = LEAGUE_RE.match(name)
    if m:
        return 'league', None, LEAGUE_CP[m.group(1)]
    m = LEAGUE_MEGA_RE.match(name)
    if m:
        cp = LEAGUE_CP[m.group(1)]
        s = f'mega-{cp}'
        return ('cup', s, cp) if s in names else (None, None, cp)
    m = VER_RE.match(name)
    if m:
        base, lg = m.group(1).strip(), m.group(2)
        cp = LEAGUE_CP[lg]
        hits = sorted(k for k, v in names.items()
                      if k.endswith(f'-{cp}') and v in (base, f'{base}({lg})'))
        if len(hits) == 1:
            return 'cup', hits[0], cp
        return None, None, cp
    return None, None, None


def parse(lines, start_year, start_month):
    """日程とカップの参加条件を読む"""
    sched, rules = [], {}
    i, n = 0, len(lines)
    # ① 日程: 「12月1日 - 12月8日」の行のあとに名前が並ぶ
    in_sched = False
    cur = None
    for l in lines:
        l = l.strip()
        if 'スケジュール' in l and not in_sched:
            in_sched = True
            continue
        if not in_sched:
            continue
        m = DATE_RE.match(l)
        if m:
            def ymd(mo, d):
                mo, d = int(mo), int(d)
                y = start_year + (1 if mo < start_month else 0)
                return f'{y:04d}-{mo:02d}-{d:02d}'
            cur = {'from': ymd(m.group(1), m.group(2)), 'to': ymd(m.group(3), m.group(4)), 'names': []}
            sched.append(cur)
            continue
        if l.startswith('*') or l.startswith('＊') or l.startswith('次のリーグ'):
            continue
        if cur is not None and looks_like_name(l):
            cur['names'].append(l)
            continue
        if cur is not None:
            break   # 日程の表が終わった
    # ② 参加条件: 「今シーズンは以下のカップが開催されます。」のあと
    try:
        i = next(k for k, l in enumerate(lines) if '以下のカップが開催されます' in l) + 1
    except StopIteration:
        return sched, rules
    name, ban_mode = None, False
    while i < n:
        l = lines[i].strip(); i += 1
        if l in ('わざの変更', '覚えられるわざの変更'):
            break
        if looks_like_name(l) and not l.startswith('「'):
            name = l; ban_mode = False
            rules[name] = {'cp': None, 'types': [], 'ban_types': [], 'ban': [], 'mega': False, 'text': []}
            continue
        if name is None:
            continue
        r = rules[name]
        r['text'].append(l)
        m = re.search(r'([\d,]+)\s*CP以下', l)
        if m:
            r['cp'] = int(m.group(1).replace(',', ''))
        if 'メガシンカしたポケモンが参加できます' in l:
            r['mega'] = True
        m = re.search(r'参加できるのは(.+?)タイプのポケモン', l)
        if m:
            r['types'] = [t.strip() for t in re.split(r'[、,・]', m.group(1)) if t.strip()]
        m = re.match(r'^(.+?)タイプのポケモンは参加できません', l)
        if m:
            r['ban_types'] = [t.strip() for t in re.split(r'[、,・]', m.group(1)) if t.strip()]
        if '以下のポケモンは参加できません' in l:
            ban_mode = True; continue
        m = re.match(r'^「(.+)」$', l)
        if ban_mode and m:
            r['ban'].append(m.group(1))
        elif ban_mode:
            ban_mode = False
    return sched, rules


def build(url=None):
    import news_auto
    import season_auto
    urls = [url] if url else season_auto.find_article()
    for u in urls:
        try:
            lines = news_auto.to_lines(news_auto.fetch(u))
        except Exception as e:
            print(f'記事が読めない: {u} ({e})')
            continue
        start = season_auto.start_of(lines)
        title = next((l for l in lines if re.search(r'GOバトルリーグ[：:]', l)), '')
        season = re.sub(r'^.*GOバトルリーグ[：:]\s*', '', title).split('」')[0].strip()
        if not start:
            continue
        sy, sm = int(start[:4]), int(start[5:7])
        sched, rules = parse(lines, sy, sm)
        if not sched:
            continue
        return u, season, start, sched, rules
    return None


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    dry = '--dry-run' in sys.argv
    got = build(args[0] if args else None)
    if not got:
        print('GOバトルリーグの記事から日程を読めませんでした（前のままにします）')
        return 1
    url, season, start, sched, rules = got
    names = json.load(open(NAMES, encoding='utf-8'))
    cups, unmapped = {}, []
    allnames = []
    for w in sched:
        for nm in w['names']:
            if nm not in allnames:
                allnames.append(nm)
    for nm in list(rules):
        if nm not in allnames:
            allnames.append(nm)
    for nm in allnames:
        kind, slug, cp = map_name(nm, names)
        r = rules.get(nm) or {}
        rcp = r.get('cp')
        if kind == 'cup' and rcp and rcp != cp:
            kind, slug = None, None   # 呼び名のCPと記事のCPが合わない＝当てまちがいの可能性
        ent = {'kind': kind or 'unknown', 'slug': slug, 'cp': cp or rcp,
               'periods': [[w['from'], w['to']] for w in sched if nm in w['names']]}
        for k in ('types', 'ban_types', 'ban', 'mega'):
            if r.get(k):
                ent[k] = r[k]
        cups[nm] = ent
        if not kind:
            unmapped.append(nm)
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%d')
    out = {'season': season, 'url': url, 'start': start, 'read': today,
           'schedule': [{'from': w['from'], 'to': w['to'], 'names': w['names']} for w in sched],
           'cups': cups, 'unmapped': unmapped}
    print(f'シーズン「{season}」: 日程{len(sched)}週・リーグとカップ{len(cups)}種（当てられない{len(unmapped)}件）')
    for nm, c in cups.items():
        print(f"  {nm} → {c['slug'] or c['kind']}  {', '.join(a + '〜' + b for a, b in c['periods'])}")
    if dry:
        return 0
    old = None
    if os.path.exists(OUT):
        old = json.load(open(OUT, encoding='utf-8'))
    if old and {k: v for k, v in old.items() if k != 'read'} == {k: v for k, v in out.items() if k != 'read'}:
        out['read'] = old.get('read', today)   # 中身が同じなら読んだ日だけで書き換えない
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    return 0


def active(data, when=None):
    """その時点（日本時間）で開催中のカップ（slug の集合と、当てられない名前の一覧）。日付の切り替えは午前6時"""
    now = when or datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
    key = (now - datetime.timedelta(hours=6)).strftime('%Y-%m-%d')   # 6時より前は前の日の扱い
    live, unknown = {}, []
    for nm, c in (data or {}).get('cups', {}).items():
        for a, b in c.get('periods', []):
            if a <= key < b:
                if c.get('slug'):
                    live[c['slug']] = (nm, a, b)
                elif c.get('kind') != 'league':
                    unknown.append(nm)
    return live, unknown


if __name__ == '__main__':
    sys.exit(main() or 0)
