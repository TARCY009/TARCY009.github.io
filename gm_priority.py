# -*- coding: utf-8 -*-
"""対戦データ（GBL・ロケット団・図鑑・ブレイクポイントなどが使う pvp_data）を、ゲーム内データに合わせて自動で直す
（2026-12-02タダシさん指示「見つけたら止めるのではなく、自動で修正・改善して自己完結する仕組みに」）

決まり（CLAUDE.md「情報の取り寄せ先と優先順位」）: ①実機で確かめた値 ＞ ②公式ニュース ＞ ③ゲーム内データ ＞ ④対戦データの情報元。
対戦データは④の情報元から組み立てるので、③と食い違うところは③に合わせる（情報元の遅れ・誤りを毎朝自動で直す）。
  - わざ: 威力・ゲージ（SPの消費／ノーマルの増える量とターン数）・能力変化
  - ポケモン: 種族値（メガ・ゲンシ・シャドウは対象外＝ゲーム内データの持ち方が違う）
  - 覚えるわざ: ゲーム内データにだけあるわざを足す（特別わざの印もゲーム内データどおり）。
    情報元にだけあるわざ（専用わざ・旧レガシーの扱いなど）は消さない（決まりどおり・取りこぼしより誤案内が悪い）
①の実機の値（verified.py）は、このあとで上書きされるので常に最優先のまま。
build_pvp_data.py から呼ぶ。直したものは changes.md（毎朝のお知らせ）に、前回から増えたものだけ出す。
"""
import json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(ROOT, '.github', 'gm_priority.json')


def _buffs(b):
    """ゲーム内データの能力変化を、対戦データの形（bf・bt・bc／両方に効くわざは bs・bo・bc）にする"""
    if not b:
        return {}
    sa, sd = b.get('attackerAttackStatStageChange', 0), b.get('attackerDefenseStatStageChange', 0)
    ta, td = b.get('targetAttackStatStageChange', 0), b.get('targetDefenseStatStageChange', 0)
    ch = float(b.get('buffActivationChance', 0) or 0)
    if (sa or sd) and (ta or td):   # 両方に効くわざ（ブロッキング）は情報元と同じ形（bt='both'・bf＝自分）
        return {'bf': [sa, sd], 'bt': 'both', 'bs': [sa, sd], 'bo': [ta, td], 'bc': ch}
    if sa or sd:
        return {'bf': [sa, sd], 'bt': 'self', 'bc': ch}
    if ta or td:
        return {'bf': [ta, td], 'bt': 'opponent', 'bc': ch}
    return {}


def fix_moves(moves, gm):
    """moves（対戦データのわざの表）をゲーム内データに合わせる。直した内容の一覧を返す"""
    combat = {}
    for e in gm:
        c = (e.get('data') or {}).get('combatMove')
        if c and isinstance(c.get('uniqueId'), str) and not c.get('_megaPlus'):
            combat[c['uniqueId']] = c
    out = []
    for k, v in moves.items():
        c = combat.get(k) or combat.get(k + '_FAST')
        if not c:
            continue
        fast = 'eg' in v or 'tn' in v
        want = {'p': int(c.get('power') or 0)}
        if fast:
            want['eg'] = abs(int(c.get('energyDelta') or 0))
            want['tn'] = int(c.get('durationTurns') or 0) + 1
        elif 'e' in v or c.get('energyDelta'):   # へんしんのようにゲージの無いわざは書き足さない
            want['e'] = abs(int(c.get('energyDelta') or 0))
        bw = _buffs(c.get('buffs'))
        cur_b = {x: v.get(x) for x in ('bf', 'bt', 'bc', 'bs', 'bo') if x in v}
        diff = {x: (v.get(x), y) for x, y in want.items() if v.get(x) != y and not (x == 'eg' and not y and not v.get(x))}
        if bw != cur_b:
            diff['能力変化'] = (cur_b or None, bw or None)
        if not diff:
            continue
        for x, y in want.items():
            if x == 'eg' and not y:
                continue   # へんしん等: ゲージの増えないノーマルは書かない（元の形のまま）
            v[x] = y
        for x in ('bf', 'bt', 'bc', 'bs', 'bo'):
            v.pop(x, None)
        v.update(bw)
        out.append(f'わざ {v.get("n", k)}: ' + '・'.join(f'{x} {a}→{b}' for x, (a, b) in diff.items()))
    return out


GROUPED = ('HIDDEN_POWER', 'WEATHER_BALL', 'TECHNO_BLAST', 'AURA_WHEEL')   # タイプ違いを1つにまとめるわざ


def _norm(m):
    m = m.replace('_FAST', '').replace('AEGISLASH_CHARGE_', '')
    for b in GROUPED:
        if m.startswith(b):
            return b
    return m.replace('_', '')


def fix_pokemon(pokes, gm, moves):
    """pokes（対戦データのポケモン）の種族値と覚えるわざを、ゲーム内データに合わせる。直した内容の一覧を返す"""
    idx = {}
    for e in gm:
        ps = (e.get('data') or {}).get('pokemonSettings')
        if not ps or not str(e.get('templateId', '')).startswith('V0'):
            continue
        key = ps.get('form') or ps.get('pokemonId')
        if isinstance(key, str):
            idx.setdefault(key, ps)
    by_norm = {}
    for mid in moves:
        by_norm.setdefault(_norm(mid), mid)
    out = []
    for sid, p in pokes.items():
        if not p.get('r') or p.get('mega') or sid.endswith(('_shadow', '_primal')) or '_mega' in sid:
            continue
        up = sid.upper()
        g = None
        # フォルム名の付いた項目（DUGTRIO_NORMAL）を先に読む。フォルム名の無い項目（DUGTRIO）は古い値のことがある
        # （2026-12-02: ダグトリオの防御134・デオキシスのでんじほうは、フォルム名の無い古い項目の値だった）
        for c in (up + '_NORMAL', up, up.replace('_ALOLAN', '_ALOLA'), up.replace('_PALDEAN', '_PALDEA')):
            if c in idx:
                g = idx[c]; break
        if not g:
            continue
        st = g.get('stats') or {}
        gs = (st.get('baseAttack'), st.get('baseDefense'), st.get('baseStamina'))
        if all(gs) and (p['a'], p['df'], p['h']) != gs:
            out.append(f'{p["n"]} の種族値 {p["a"]}/{p["df"]}/{p["h"]}→{gs[0]}/{gs[1]}/{gs[2]}')
            p['a'], p['df'], p['h'] = gs
        have = {_norm(m) for f in ('q', 'c', 'eq', 'ec') for m in p.get(f, [])}
        adds = []
        for src, slot in (('quickMoves', 'q'), ('eliteQuickMove', 'eq'), ('cinematicMoves', 'c'), ('eliteCinematicMove', 'ec')):
            for m in g.get(src) or []:
                if not isinstance(m, str):
                    continue
                n = _norm(m)
                mid = by_norm.get(n)
                # タイプ違いをまとめたわざ（めざめるパワー・ウェザーボール・テクノバスター・オーラぐるま）は、
                # どのタイプか決められないので足さない（覚えているかの判定にだけ使う）
                if n in have or not mid or n in GROUPED:
                    continue
                fast = 'eg' in moves[mid] or 'tn' in moves[mid]
                if fast != (slot in ('q', 'eq')):
                    continue
                p[slot] = list(p.get(slot, [])) + [mid]
                if slot in ('eq', 'ec'):   # 特別わざは c/q にも入る形（情報元と同じ）
                    base = 'q' if slot == 'eq' else 'c'
                    if mid not in p.get(base, []):
                        p[base] = list(p.get(base, [])) + [mid]
                have.add(n)
                adds.append(moves[mid].get('n', mid) + ('*' if slot in ('eq', 'ec') else ''))
        if adds:
            out.append(f'{p["n"]} が覚えるわざを追加（ゲーム内データにだけあった）: {"・".join(adds)}')
    return out


def report(fixes):
    """前回から増えた直しだけを changes.md 用の文にする（毎日同じものを知らせない）"""
    try:
        old = set(json.load(open(STATE, encoding='utf-8')))
    except Exception:
        old = None
    json.dump(sorted(fixes), open(STATE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    new = sorted(fixes) if old is None else sorted(set(fixes) - old)
    if not new:
        return ''
    return ('\n### 🛠 対戦データをゲーム内データに合わせて自動で直した（情報元の遅れ・誤り）\n'
            + ''.join(f'- {x}\n' for x in new))
