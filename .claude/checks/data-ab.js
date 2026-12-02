// データ更新の前後くらべ（data_inspect.py の I5 から呼ぶ・2026-12-02タダシさん指示）
//   node .claude/checks/data-ab.js <前の版のpvp_data.json> <今の版のpvp_data.json> <変わったわざID,…> <変わったポケモンキー,…>
// 環境上位40匹×3リーグ×シールド3通りを、同じ条件（個体値15・PL40・最適タイミング・ブラフなし・確率わざ不発）で
// 前の版と今の版のデータで戦わせ、結果（勝者・ターン数・残りHPとゲージ）が変わった対戦を数える。
// 変わった対戦は「変わったわざを使う側」か「数値が変わったポケモン」がいるはず。どちらもいないのに変わったら
// 説明のつかない変化（データの取り違え・作りまちがい）として返す。
// 結果は1行のJSON: {total, changed, unexplained:[…], skipped}
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/pvp-engine.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/meta_lists.js'), 'utf8'), ctx);
const E = ctx.window.PvpEngine, ML = ctx.window.META_LISTS;
const Do = JSON.parse(fs.readFileSync(process.argv[2])), Dn = JSON.parse(fs.readFileSync(process.argv[3]));
const CHG = new Set((process.argv[4] || '').split(',').filter(Boolean));
const PCHG = new Set((process.argv[5] || '').split(',').filter(Boolean));
let total = 0, changed = 0, skipped = 0; const unexplained = [];
const sig = r => JSON.stringify([r.winner, r.turns, (r.final || []).map(f => [f.hp, f.en])]);
for (const [cap, lg] of [[1500, '1500'], [2500, '2500'], [0, '0']]) {
  const L = (ML[lg] || []).slice(0, 40);
  const cfg = (m, sh) => ({ key: m.k, shadow: !!m.s, ivs: [15, 15, 15], level: 40, cap, fast: m.f,
                            charged: [m.c1, m.c2].filter(Boolean), shields: sh, timing: 'optimal', bluff: false });
  for (const a of L) for (const b of L) for (const sh of [0, 1, 2]) {
    // どちらかの版にいないポケモン・わざは数えない（追加・削除は差分の点検 I3 が受け持つ）
    const ok = D => [a, b].every(m => D.pokemon[m.k] && [m.f, m.c1, m.c2].filter(Boolean).every(id => D.moves[id]));
    if (!ok(Do) || !ok(Dn)) { skipped++; continue; }
    total++;
    let rn, ro;
    try {
      rn = E.simulate(Dn, cfg(a, sh), cfg(b, sh), { buffMode: 'none' });
      ro = E.simulate(Do, cfg(a, sh), cfg(b, sh), { buffMode: 'none' });
    } catch (e) { unexplained.push(`${lg} ${a.n} 対 ${b.n} 🛡${sh}: 計算がエラー（${e.message}）`); continue; }
    if (sig(rn) === sig(ro)) continue;
    changed++;
    const why = [a, b].some(m => PCHG.has(m.k) || [m.f, m.c1, m.c2].some(id => CHG.has(id)));
    if (!why) unexplained.push(`${lg === '0' ? 'マスター' : lg} ${a.n} 対 ${b.n} 🛡${sh}`);
  }
}
console.log(JSON.stringify({ total, changed, skipped, unexplained }));
