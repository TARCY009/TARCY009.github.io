# -*- coding: utf-8 -*-
"""シーズンのわざ調整の表を、公式記事から自動で作る（2026-12-02タダシさん指示「見つけたら自動で修正して自己完結」）

これまでは公式記事を人（Claude）が season_moves.py の表に手で写していた。2026-12-02 に記事の最後の6件を写し漏らしたため、
記事を機械で読んで表を作る。毎朝の自動更新と、データ点検の自動修理（data_inspect.py --fix）から呼ぶ。

  1. 公式ニュースの記録（.github/official_news.json）から、いちばん新しい「GOバトルリーグ：◯◯」の記事を探す
  2. 「わざの変更」（わざ名・トレーナーバトル／レイドバトルの威力の変化・メーターのされやすく／にくく）と
     「覚えられるわざの変更」（ポケモン名・ノーマル／スペシャル・わざ名）を読む
  3. わざ名・ポケモン名をツールのIDにする（見つからない名前は推測で当てず、unmapped に残して「要確認」）
  4. シーズンが始まる前に読めたら、そのときのゲージの値を「旧」として控える（snapshot）。始まったあとは「新」をデータから取り、
     公式が向きだけ書いたゲージの数値を自動で埋める（向きと数値が逆なら season_moves.py の照合が ⚠ にする）
結果は .github/season_auto.json。season_moves.py が読み、手の表より新しいシーズンならこちらを使う。

    python3 season_auto.py           いちばん新しい記事を読む
    python3 season_auto.py URL       記事を指定して読む
"""
import datetime, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
OUT = os.path.join(ROOT, '.github', 'season_auto.json')
JST = datetime.timezone(datetime.timedelta(hours=9))
REGION = {'アローラ': 'アローラ', 'ガラル': 'ガラル', 'ヒスイ': 'ヒスイ', 'パルデア': 'パルデア'}


def find_article():
    d = json.load(open(os.path.join(ROOT, '.github', 'official_news.json'), encoding='utf-8'))
    cands = sorted(((v.get('published') or '', k) for k, v in d.get('articles', {}).items()
                    if re.search(r'GOバトルリーグ[：:]', v.get('title') or '')), reverse=True)
    return [f'https://pokemongo.com/ja/news/{k}' for _, k in cands[:5]]


def start_of(lines):
    for l in lines:
        m = re.search(r'(米国太平洋標準時|米国太平洋夏時間|日本時間)\s*(\d{4})年(\d+)月(\d+)日\s*(\d+):(\d+)', l)
        if m and ('始ま' in l or '開始' in l):
            t = datetime.datetime(int(m.group(2)), int(m.group(3)), int(m.group(4)), int(m.group(5)), int(m.group(6)))
            if m.group(1) == '米国太平洋標準時':
                t += datetime.timedelta(hours=17)
            elif m.group(1) == '米国太平洋夏時間':
                t += datetime.timedelta(hours=16)
            return t.strftime('%Y-%m-%d')
    return None


def parse(lines):
    i0, i1 = lines.index('わざの変更'), lines.index('覚えられるわざの変更')
    blk, cur = {}, None
    for l in lines[i0 + 1:i1]:
        m = re.fullmatch(r'「(.+?)」', l)
        if m:
            cur = m.group(1); blk[cur] = ''
        elif cur:
            blk[cur] += l + '\n'
    changes = []
    for nm, t in blk.items():
        flat = t.replace('\n', '')
        c = {'ja': nm}
        p = re.search(r'トレーナーバトル[：:]?威力(\d+)\s*→\s*威力(\d+)', flat)
        if p:
            c['pvp'] = [int(p.group(1)), int(p.group(2))]
        r = re.search(r'レイドバトル[：:]?威力(\d+)\s*→\s*威力(\d+)', flat)
        if r:
            c['raid'] = [int(r.group(1)), int(r.group(2))]
        if 'されやすく' in t:
            c['meter'] = 'easy'
        elif 'されにくく' in t:
            c['meter'] = 'hard'
        changes.append(c)
    learns = []
    end = len(lines)
    for j in range(i1 + 1, len(lines)):
        if lines[j].startswith('『Pokémon GO』を遊ぶ際') or lines[j].startswith('—Pokémon GO'):
            end = j; break
    for l in lines[i1 + 1:end]:
        m = re.search(r'「(.+?)」\s*が、(ノーマルアタック|スペシャルアタック)「(.+?)」を覚えられる', l)
        if m:
            learns.append({'pokemon': m.group(1).strip(), 'kind': 'fast' if m.group(2) == 'ノーマルアタック' else 'charged',
                           'move': m.group(3)})
    seen, uniq = set(), []
    for x in learns:
        k = (x['pokemon'], x['kind'], x['move'])
        if k not in seen:
            seen.add(k); uniq.append(x)
    return changes, uniq


def poke_name(n):
    m = re.fullmatch(r'(.+?)（(アローラ|ガラル|ヒスイ|パルデア)のすがた）', n)
    return REGION[m.group(2)] + m.group(1) if m else n


def main():
    P = json.load(open(os.path.join(ROOT, 'pvp_data.json'), encoding='utf-8'))
    G = json.load(open(os.path.join(ROOT, 'godata.json'), encoding='utf-8'))
    import news_auto
    urls = sys.argv[1:] or find_article()
    page = lines = url = None
    for u in urls:
        try:
            pg = news_auto.fetch(u)
        except Exception as e:
            print('記事が読めない', u, e); continue
        ls = news_auto.to_lines(pg)
        if 'わざの変更' in ls and '覚えられるわざの変更' in ls:
            page, lines, url = pg, ls, u; break
    if not lines:
        print('わざの変更が載ったGOバトルリーグの記事が見つかりません'); return 1
    title = next((l for l in lines if re.search(r'「GOバトルリーグ[：:](.+?)」', l)), '')
    nm = re.search(r'GOバトルリーグ[：:](.+?)」', title)
    season = nm.group(1) if nm else '（不明）'
    start = start_of(lines)
    changes, learns = parse(lines)
    # 名前 → ID（推測で当てない）
    pmv = {}
    for k, v in P['moves'].items():
        pmv.setdefault((v['n'], 'tn' in v), []).append(k)
    # 同名の専用わざ（カメックス専用など）より短いIDを選ぶ。ただし同じ名前でタイプが違う（めざめるパワーなど）ときは
    # どれか決められないので当てない（＝当てられない行になり、手の表のまま）
    pick = lambda ids: (sorted(ids, key=len)[0] if len({P['moves'][i].get('t') for i in ids}) == 1 else None) if ids else None
    gid = lambda mid, fast: (mid + '_FAST') if fast and (mid + '_FAST') in G['moves'] else (mid if mid in G['moves'] else None)
    pk_by = {}
    for k, v in P['pokemon'].items():
        if not v.get('mega'):
            pk_by.setdefault(v['n'], []).append(k)
    gk_by = {v['n']: k for k, v in G['pokemon'].items()}
    unmapped, mc, um_c, um_l = [], [], [], []
    for c in changes:
        fast_ids, ch_ids = pmv.get((c['ja'], True), []), pmv.get((c['ja'], False), [])
        if fast_ids and not ch_ids:
            mid, fast = pick(fast_ids), True
        elif ch_ids and not fast_ids:
            mid, fast = pick(ch_ids), False
        else:
            mid, fast = None, None
        if mid is None:
            why = ('同じ名前のノーマルとSPがある' if fast_ids and ch_ids else
                   '同じ名前でタイプの違うわざがある' if fast_ids or ch_ids else 'わざが見つからない')
            unmapped.append(f'わざの変更「{c["ja"]}」（{why}）'); um_c.append(c['ja']); continue
        row = {'ja': c['ja'], 'id': mid, 'pve': gid(mid, fast), 'kind': 'fast' if fast else 'charged'}
        for x in ('pvp', 'raid', 'meter'):
            if x in c:
                row[x] = tuple(c[x]) if isinstance(c[x], list) else c[x]
        mc.append(row)
    nl = []
    for x in learns:
        pn = poke_name(x['pokemon'])
        keys = pk_by.get(pn) or []
        ids = pmv.get((x['move'], x['kind'] == 'fast'), [])
        mid = pick(ids) if ids else None
        if not keys or mid is None:
            why = 'ポケモンが見つからない' if not keys else ('わざが見つからない' if not ids else '同じ名前でタイプの違うわざがある')
            unmapped.append(f'覚えるわざ「{x["pokemon"]}：{x["move"]}」（{why}）'); um_l.append([x['pokemon'], x['move']]); continue
        for k in sorted(keys):
            if k.endswith('_shadow'):
                continue
            nl.append([pn, k, gk_by.get(pn), mid, gid(mid, x['kind'] == 'fast')])
    # ゲージの旧値の控え（始まる前に読めたとき）と、始まったあとの新値
    try:
        old = json.load(open(OUT, encoding='utf-8'))
    except Exception:
        old = {}
    snap = old.get('snapshot') if old.get('url') == url else None
    today = datetime.datetime.now(JST).strftime('%Y-%m-%d')
    started = bool(start) and today >= start
    if snap is None and not started:
        snap = {r['id']: P['moves'][r['id']].get('eg' if r['kind'] == 'fast' else 'e') for r in mc}
    if snap is None and started:
        snap = _snapshot_from_history(start, mc)
    if started and snap:
        for r in mc:
            o = snap.get(r['id'])
            n = P['moves'][r['id']].get('eg' if r['kind'] == 'fast' else 'e')
            if o is not None and n is not None and o != n:
                r['pvp_e'] = (o, n)
            elif o is not None and o == n and r.get('meter'):
                r['meter_pending'] = o   # 公式はメーターの変更を告知したのに、ゲージがまだ変わっていない（情報元の遅れ）
    out = {'season': season, 'url': url, 'start': start, 'read': today, 'move_changes': mc, 'new_learns': nl,
           'unmapped': unmapped, 'unmapped_changes': um_c, 'unmapped_learns': um_l, 'snapshot': snap}
    if {k: v for k, v in old.items() if k != 'read'} == json.loads(json.dumps({k: v for k, v in out.items() if k != 'read'})):
        out['read'] = old.get('read', today)   # 中身が同じ日は書き直さない（毎日の無駄な保存を出さない）
    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'シーズン「{season}」（{start}開始）: わざの変更{len(mc)}件・覚えるわざ{len(nl)}件・名前が当てられない{len(unmapped)}件'
          + ('' if snap else '・ゲージの旧値の控えなし'))
    for u in unmapped:
        print('  当てられない', u)
    return 0


def _snapshot_from_history(start, mc):
    """始まったあとに初めて読んだとき: 始まる前の最後の版の pvp_data.json からゲージの旧値を取る（履歴が無ければ None）"""
    try:
        # GitHub の実行環境は履歴を1つだけ取り寄せる（浅い取り寄せ）ので、足りなければ取り足す
        if subprocess.run(['git', 'rev-parse', '--is-shallow-repository'], cwd=ROOT, capture_output=True, text=True).stdout.strip() == 'true':
            subprocess.run(['git', 'fetch', '-q', '--deepen=400', 'origin'], cwd=ROOT, capture_output=True, timeout=300)
        sha = subprocess.run(['git', 'log', '-1', '--format=%H', f'--before={start}T05:59:00+09:00', '--', 'pvp_data.json'],
                             cwd=ROOT, capture_output=True, text=True, timeout=60).stdout.strip()
        if not sha:
            return None
        D = json.loads(subprocess.run(['git', 'show', f'{sha}:pvp_data.json'], cwd=ROOT, capture_output=True, timeout=60).stdout)
        return {r['id']: (D['moves'].get(r['id']) or {}).get('eg' if r['kind'] == 'fast' else 'e') for r in mc}
    except Exception:
        return None


if __name__ == '__main__':
    sys.exit(main())
