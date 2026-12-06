// 画面の一部を画像にして保存する（全ツール共通・2026-09-12タダシさん指示）
//
// ① 一般の人向け: ランキングに「📷 画像を保存」ボタン（下の PUB の設定があるページだけ）。
//    保存される画像は「ツール名・条件の見出し＋上位10件＋GOナビのロゴ」の枠つき1枚（幅720で作るので端末によらず同じ形）。
// ② 開発者向け（home.js の site_dev＝一度 ?dev=1 を開いた端末）: 画面の左下に📷ボタン。押すと「撮影モード」になり、
//    画面のどこでもタップした部分をロゴなしで保存できる（ひと回り外側・内側／背景あり・透明）。動画の素材づくり用。
//    ランキングの「画像を保存」も、開発者の端末ではロゴなしになる。
// ⚠ GBL対戦記録・フィードバック一覧では何も出さない（タダシさん指示で対戦記録は対象外）。
//
// しくみ: 選んだ要素を複製し、ページのCSSを書き写して SVG の foreignObject に入れ、canvas に描いて PNG にする
//   （ブラウザ自身の描画をそのまま使うので見た目が崩れにくい）。
// ⚠ SVGを画像にするとき外部のファイルは読まれないので、画像・書体は data: の形にして埋め込む。
// ⚠ 親要素のクラスで効くCSSがあるので、親は「箱の飾りを消した浅い複製」で包んで残す（.snapanc）。
// ⚠ :root / html / body を狙ったCSSは .snaproot / .snapbody に書き換える。
// ⚠ 一般向けは幅720で作り、@media はその幅で判定させる。撮影モードは画面の見た目どおりにするため、
//   @media をいまのブラウザの幅で判定して中身だけ残す。
(function () {
  'use strict';
  var PATH = location.pathname.replace(/index\.html$/, '');
  if (/^\/(battlelog|feedback)\//.test(PATH)) return;

  // 判定は home.js の1か所(?dev=1 で開いたタブ／ホーム画面のアプリは端末の印)
  function isDev() { try { return !!(window.GonaviDev && window.GonaviDev()); } catch (e) { return false; } }
  // 一覧の画像は上位5件（2026-09-12タダシさん指示「10位までだと小さくなるので5位までにしてサイズにピッタリ」）。
  // 10位までは「📊 グラフ画像」（棒グラフ・GRAPH_N）で見せる
  var LIMIT = 5, GRAPH_N = 10;

  // ---------------------------------------------------------------- 一般向けボタンの設定
  // target=画像にする要素 / rows=1行の要素(上位LIMIT件だけ残す) / drop=画像から外す要素 /
  // ctx=見出しの下に出す条件の文字 / tags=点灯中の絞り込みボタン(ピルで出す) / barIn=ボタンを置く場所(無ければtargetの直前)
  // search＝一覧を名前で絞る入力欄（入っているあいだは一覧の下のグラフを隠す・グラフは上位10位のためのもの）
  // graph＝「📊 グラフ画像」用に、1行の中の名前(name)・数値(val)・シャドウの印(shadow)の場所と、数値の単位(unit)。
  // cat＝キョダイマックス／ダイマックス／特別の札（名前の上に札と同じ色の小さな文字で出す・2026-10-03タダシさん指示）
  var PUB = {
    '/dps/': { target: '#rankList', rows: '.rank-row', drop: '.more', ctx: ['#bossView .bossname'],
               tags: '.c-rank .modes [aria-pressed="true"]:not(#fTp)', title: 'レイド火力ランキング',
               graph: { name: '.rname .nm', val: '.rdps', shadow: '.rname .shadowmark,.rname .sh', unit: 'DPS', head: '#bossView .bossname', floor: 35,
                       floorOn: '#fShadow[aria-pressed="true"],#fMega[aria-pressed="true"]', floorUp: 40 } },
    '/bulk/': { target: '#rankList', rows: '.rank-row', drop: '.more,#moreBtn', search: '#q',
                tags: '.rhead [aria-pressed="true"]:not(#cntSeg *)', title: '耐久指数ランキング',
                graph: { name: '.rname .nm', val: '.rval', shadow: '.rname .shadowmark', unit: '耐久指数' } },
    '/scp/': { target: '#rankList', rows: '.rank-row', drop: '.more,#moreBtn', search: '#q',
               tags: '.rhead [aria-pressed="true"]:not(#cntSeg *):not(#viewSeg *)', title: 'スーパーリーグ SCPランキング',
               graph: { name: '.rname .nm', val: '.rval', unit: 'SCP', floor: 1500 } },
    '/scp/hyper/': { target: '#rankList', rows: '.rank-row', drop: '.more,#moreBtn', search: '#q',
               tags: '.rhead [aria-pressed="true"]:not(#cntSeg *):not(#viewSeg *)', title: 'ハイパーリーグ SCPランキング',
               graph: { name: '.rname .nm', val: '.rval', unit: 'SCP', floor: 2000 } },
    '/gym-attack/': { target: '#ranklist', rows: '.card', ctx: ['#defender .dname'],
                      tags: '.gtabs [aria-pressed="true"]', title: 'ジム挑戦オススメ',
                      graph: { name: '.pname .nm', val: '.score', shadow: '.pname .shadowmark', unit: 'ポイント', head: '#defender .dname' } },
    '/gym-defense/': { target: '#list', rows: '.row', search: '#q', tags: '.gtabs [aria-pressed="true"]', title: 'ジム防衛オススメ',
                       graph: { name: '.pname', val: '.pts b', unit: 'ポイント' } },
    '/max-battle/': { target: '#list', rows: '.row', ctx: ['#bname'],
                      tags: '#tabs [aria-selected="true"],#filters [aria-pressed="true"]', title: 'マックスバトル対策',
                      // 1920×1440は左右4位ずつ・8位まで。絞り込みの札はボス名の横（2026-09-16タダシさん指示）
                      l1920: { type: 'grid', per: 4, inlineTags: true },
                      graph: { name: '.nm', val: '.pts b', unit: 'ポイント', head: '#bname', cat: '.cattag' } },
    '/max-type/': { target: '#list', rows: '.row', ctx: ['#curTypeName'],
                    tags: '.rhead [aria-pressed="true"]', title: 'マックスバトル タイプ別アタッカー',
                    graph: { name: '.pname .nm', val: '.pts b', unit: 'ポイント', head: '#curTypeName', cat: '.cattag' } },
    '/max-type/tank/': { target: '#list', rows: '.row', ctx: ['#curTypeName'],
                    tags: '.rhead [aria-pressed="true"]', title: 'マックスバトル タイプ別タンク',
                    graph: { name: '.pname .nm', val: '.pts b', unit: 'ポイント', head: '#curTypeName' } },
    // 動画で大事なのは「ポケモン名・リーグ・個体値順」の3つ（2026-09-17タダシさん指示）。ツール名と、入力した個体の順位・CPは出さない。
    // 開発者の端末では枠ごとのボタンを出さず、この並びに「表だけ」「進化系統」をまとめる（ボタンの渋滞を解消）
    '/iv-checker/': { target: '#result .tblwrap', rows: 'tbody tr', barIn: '#result .tophead', limit: 10,
                      title: '個体値順 TOP10', head: ivHead, strip: ['me'], no1920: true, devFrames: false,
                      devBtns: [{ k: 'tbl', label: '表だけ', title: '表の枠だけを保存します（表示中の行すべて）' },
                                { k: 'fam', label: '進化系統', title: '進化前・進化後・メガの、スーパー・ハイパー・マスターの上位5位を1枚ずつ作ります' }] }
  };

  function ivHead() {
    var nm = txt('#lgtitle .lgtname') || txt('#lgtitle > span:first-child');
    var act = document.querySelector('#lgcard .lgc.act');
    var lg = { lc: 'リトルカップ', gl: 'スーパーリーグ', ul: 'ハイパーリーグ', ml: 'マスターリーグ', gu: 'スーパー＋ハイパー両立', ga: 'メガ スーパー＋ハイパー＋メガ前 ハイパー' }[act && act.getAttribute('data-lg')] || '';
    // 2役・3役を「全リーグ100位以内」にしぼっているときは、広げた幅(200位以内など)ごと書く(2026-12-05・平均順の画像と見分けるため)
    var nm2 = document.getElementById('narmode'), nar = document.getElementById('nar100');
    if (lg && nm2 && nm2.style.display !== 'none' && nar && nar.classList.contains('act')) {
      var nw = (txt('#toplabel .tpl').match(/(全リーグ|メガ)\d+位以内/) || [''])[0];
      if (nw) lg += '・' + nw;
    }
    var srt = document.querySelector('.srt.act[data-s="atk"]') ? '攻撃優先順' : '個体値順';
    // 計算の前提のうち既定(野生・PL上限50)から変えたものを、条件の行の右にピルで出す(2026-11-29タダシさん指示「交換の順位を保存したら設定が画像に出ない」)
    var pills = [], src = document.querySelector('.src.act'), cap = document.querySelector('.cap.act');
    if (src && src.getAttribute('data-floor') !== '0') {
      var sm = src.querySelector('small'), sname = src.textContent.replace(sm ? sm.textContent : '', '').trim();
      if (src.getAttribute('data-floor') === 't') {
        var fl = document.querySelector('.fl.act small');
        sname = '交換' + (fl ? '・' + fl.textContent.trim() : '');
      }
      var floorTxt = (src.querySelector('small') || {}).textContent || '';
      var fm = (floorTxt.match(/\d+/) || [''])[0];
      try { if (typeof state.floor === 'number') fm = state.floor; } catch (e) {}   // 交換は仲良し度で1〜5に変わるので、いまの値を使う
      pills.push(sname.replace(/\s+/g, '') + '（最低' + fm + '）');
    }
    if (cap && cap.getAttribute('data-cap') !== '50') {
      var cs = cap.querySelector('small');
      pills.push('PL上限' + cap.getAttribute('data-cap') + (cs ? '（' + cs.textContent.replace(/\s+/g, '') + '）' : ''));
    }
    return { title: nm, ctx: [lg, srt + ' TOP10'].filter(Boolean), pillsR: pills, file: nm + '_' + lg + '_' + srt + (pills.length ? '_' + pills.join('_') : '') };
  }

  // ---------------------------------------------------------------- ファイルを data: にする
  var urlCache = {};
  function toDataURL(url) {
    if (urlCache[url]) return urlCache[url];
    urlCache[url] = fetch(url).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
      .then(function (b) {
        if (b.size > 1600000) return null;
        return new Promise(function (res) {
          var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { res(null); };
          fr.readAsDataURL(b);
        });
      }).catch(function () { return null; });
    return urlCache[url];
  }
  async function inlineUrls(css, base) {
    var re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g, m, found = {};
    while ((m = re.exec(css))) {
      var u = m[2];
      if (/^(data:|#|about:)/.test(u)) continue;
      try { found[u] = new URL(u, base).href; } catch (e) {}
    }
    var keys = Object.keys(found);
    var datas = await Promise.all(keys.map(function (k) { return toDataURL(found[k]); }));
    keys.forEach(function (k, i) {
      if (!datas[i]) return;
      css = css.split(k).join(datas[i]);
    });
    return css;
  }
  // 別のサイトから読む書体のCSS（Google Fonts）。文字を絞っていない日本語書体は数百のファイルに分かれるので取らない
  var fontCss = {};
  function fetchFontCSS(href) {
    if (fontCss[href]) return fontCss[href];
    fontCss[href] = fetch(href).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      if ((t.match(/url\(/g) || []).length > 24) return '';
      return inlineUrls(t, href);
    }).catch(function () { return ''; });
    return fontCss[href];
  }

  // ---------------------------------------------------------------- ページのCSSを書き写す
  function rwSel(sel) {
    return sel.replace(/:root/g, '.snaproot')
      .replace(/(^|[\s,>+~(])html(?=$|[\s.#:\[>+~,)])/g, '$1.snaproot')
      .replace(/(^|[\s,>+~(])body(?=$|[\s.#:\[>+~,)])/g, '$1.snapbody');
  }
  // ⚠ Chromeの不具合: 「background:var(--x)」のような変数入りの省略形のあとに background-clip:text などの個別指定があると、
  //   cssText が「background-image: ;」と中身の空な形で出てくる（マックスバトルのポイントの数字が消えた・2026-09-12）。
  //   空になったときは、省略形を getPropertyValue で元の書き方のまま取り出して先に書き、そのあと中身のある個別指定を書く
  var SHORT = ['background', 'font', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-color',
    'border-width', 'border-style', 'border-radius', 'margin', 'padding', 'inset', 'outline', 'flex', 'flex-flow', 'grid',
    'grid-template', 'grid-area', 'grid-row', 'grid-column', 'gap', 'place-items', 'place-content', 'place-self',
    'transition', 'animation', 'list-style', 'text-decoration', 'columns', 'overflow', 'mask', '-webkit-mask', 'offset',
    'background-position', 'mask-position', 'text-emphasis', 'border-image', 'scroll-margin', 'scroll-padding'];
  // ⚠ getPropertyValue('background') も空で返る（中身がブラウザの内部表現から消えている）ので、
  //   CSSファイルの元の文章から同じ見出し(セレクタ)の塊を探し、変数入りの省略形の指定だけをそこから取り戻す
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function findBlock(raw, sel) {
    if (!raw) return '';
    var pat = sel.split(/\s*([>+~,])\s*|\s+/).filter(function (x) { return x !== undefined && x !== ''; })
      .map(function (tok) { return /^[>+~,]$/.test(tok) ? '\\s*' + escRe(tok) + '\\s*' : escRe(tok); });
    // 並びを「子孫の空白」と「結合子」で組み直す
    var src = '', prev = null;
    pat.forEach(function (p) {
      var isComb = /^\\s\*/.test(p);
      if (prev !== null && !isComb && !prev) src += '\\s+';
      src += p; prev = isComb;
    });
    var m = new RegExp('(?:^|[}\\s;])' + src + '\\s*\\{([^}]*)\\}').exec(raw);
    return m ? m[1] : '';
  }
  function parseDecls(block) {
    var out = [], cur = '', depth = 0, q = '';
    for (var i = 0; i < block.length; i++) {
      var c = block[i];
      if (q) { cur += c; if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if (c === '(') depth++; else if (c === ')') depth--;
      if (c === ';' && depth === 0) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim()) out.push(cur);
    return out.map(function (d) {
      var k = d.indexOf(':'); if (k < 0) return null;
      return [d.slice(0, k).trim().toLowerCase(), d.slice(k + 1).trim()];
    }).filter(Boolean);
  }
  function ser(st, sel, raw) {
    var t = st.cssText;
    if (!/:\s*;/.test(t) && !/:\s*$/.test(t)) return t;
    var parts = [];
    var decls = parseDecls(findBlock(raw, sel));
    decls.forEach(function (d) {
      if (SHORT.indexOf(d[0]) >= 0 && /var\(/.test(d[1])) parts.push(d[0] + ':' + d[1]);
    });
    SHORT.forEach(function (sh) {
      var v = st.getPropertyValue(sh);
      if (v && /var\(/.test(v) && !decls.some(function (d) { return d[0] === sh; })) parts.push(sh + ':' + v + (st.getPropertyPriority(sh) ? ' !important' : ''));
    });
    for (var i = 0; i < st.length; i++) {
      var p = st[i], v = st.getPropertyValue(p);
      if (v === '') continue;
      parts.push(p + ':' + v + (st.getPropertyPriority(p) ? ' !important' : ''));
    }
    return parts.join(';');
  }
  // CSSファイルの元の文章（ser の取り戻しに使う）。<style> はその中身、同じサイトのファイルは取りに行く
  var rawCache = {};
  function rawOf(sheet) {
    try {
      if (sheet.ownerNode && sheet.ownerNode.tagName === 'STYLE') return Promise.resolve(sheet.ownerNode.textContent || '');
      var h = sheet.href; if (!h || new URL(h).origin !== location.origin) return Promise.resolve('');
      if (!rawCache[h]) rawCache[h] = fetch(h).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; });
      return rawCache[h];
    } catch (e) { return Promise.resolve(''); }
  }
  async function walk(rules, base, mode, raw) {
    var s = '';
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      try {
        if (r.type === 1) {
          s += rwSel(r.selectorText) + '{' + ser(r.style, r.selectorText, raw) + '}\n';
        } else if (r.type === 4) {
          if (mode === 'window') {
            if (window.matchMedia(r.media.mediaText).matches) s += await walk(r.cssRules, base, mode, raw);
          } else {
            s += '@media ' + r.media.mediaText + '{' + (await walk(r.cssRules, base, mode, raw)) + '}\n';
          }
        } else if (r.type === 3) {
          var ok = false;
          if (r.styleSheet) {
            try { s += await walk(r.styleSheet.cssRules, r.styleSheet.href || base, mode, await rawOf(r.styleSheet)); ok = true; } catch (e) {}
          }
          if (!ok) s += await fetchFontCSS(new URL(r.href, base).href);
        } else if (r.type === 12) {
          if (window.CSS && CSS.supports(r.conditionText)) s += await walk(r.cssRules, base, mode, raw);
        } else {
          s += r.cssText + '\n';
        }
      } catch (e) {}
    }
    return s;
  }
  var cssCache = {};
  async function collectCSS(mode) {
    var key = mode + '|' + (mode === 'window' ? innerWidth + 'x' + innerHeight : '');
    if (cssCache[key]) return cssCache[key];
    var out = [];
    var sheets = document.styleSheets;
    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i];
      if (sh.ownerNode && sh.ownerNode.id === 'snapui-css') continue;
      var rules = null;
      try { rules = sh.cssRules; } catch (e) { rules = null; }
      if (!rules) { if (sh.href) out.push(await fetchFontCSS(sh.href)); continue; }
      out.push(await walk(rules, sh.href || location.href, mode, await rawOf(sh)));
    }
    var css = await inlineUrls(out.join('\n'), location.href);
    cssCache[key] = css;
    return css;
  }

  // ---------------------------------------------------------------- 要素を複製する
  var NEUTRAL = 'margin:0!important;padding:0!important;border:0!important;background:none!important;' +
    'box-shadow:none!important;width:auto!important;max-width:none!important;min-width:0!important;' +
    'height:auto!important;min-height:0!important;max-height:none!important;position:static!important;' +
    'transform:none!important;overflow:visible!important;filter:none!important;opacity:1!important;';

  async function prepClone(el, o) {
    var c = el.cloneNode(true);
    // 入力欄の中身（複製では消える）
    var sIn = el.querySelectorAll('input,select,textarea'), dIn = c.querySelectorAll('input,select,textarea');
    for (var i = 0; i < sIn.length; i++) {
      var s = sIn[i], d = dIn[i]; if (!d) continue;
      if (s.tagName === 'SELECT') {
        for (var j = 0; j < d.options.length; j++) {
          if (j === s.selectedIndex) d.options[j].setAttribute('selected', ''); else d.options[j].removeAttribute('selected');
        }
      } else if (s.type === 'checkbox' || s.type === 'radio') {
        if (s.checked) d.setAttribute('checked', ''); else d.removeAttribute('checked');
      } else if (s.tagName === 'TEXTAREA') { d.textContent = s.value; }
      else d.setAttribute('value', s.value);
    }
    // canvas は画像に置きかえる
    var sCv = el.querySelectorAll('canvas'), dCv = c.querySelectorAll('canvas');
    for (i = 0; i < sCv.length; i++) {
      try {
        var im = document.createElement('img');
        im.src = sCv[i].toDataURL(); im.className = sCv[i].className;
        im.setAttribute('style', (sCv[i].getAttribute('style') || '') + ';width:' + sCv[i].clientWidth + 'px;height:' + sCv[i].clientHeight + 'px');
        dCv[i].replaceWith(im);
      } catch (e) {}
    }
    c.querySelectorAll('script,.snapbar,[data-snap-skip],#snapui,.snapui').forEach(function (x) { x.remove(); });
    if (o.drop) c.querySelectorAll(o.drop).forEach(function (x) { x.remove(); });
    // data-snap-cls＝画像のときだけ付けるクラス（保存用の見た目をCSS側で持つ・2026-09-16 GBLの1対1の結果）
    if (el.getAttribute('data-snap-cls')) el.getAttribute('data-snap-cls').split(/\s+/).concat(o.big ? ['snapbig'] : []).forEach(function (k) { if (k) c.classList.add(k); });
    // strip＝画像では外すクラス（個体値チェッカーの「あなたの個体」の点灯など）
    (o.strip || []).forEach(function (k) { c.querySelectorAll('.' + k).forEach(function (x) { x.classList.remove(k); }); });
    // under＝要素そのものの下に敷く背景（半透明の枠を、画面で透けて見えている色ごと写す）
    if (o.under) c.style.setProperty('background', o.under, 'important');
    // fill＝自分の背景を持たない行に敷く背景（画面では外側のパネルが見せている色）。行の外は透明のまま
    if (o.rows && o.fill) {
      var sR = el.querySelectorAll(o.rows), dR = c.querySelectorAll(o.rows);
      for (i = 0; i < dR.length; i++) {
        var rs = sR[i] && getComputedStyle(sR[i]);
        if (rs && rs.backgroundImage === 'none' && isClear(rs.backgroundColor)) dR[i].style.setProperty('background', o.fill, 'important');
        // frame＝枠の無い行(上の線が無い行)を、1〜3位と同じ形の独立した枠にする（画像のときだけ）
        if (rs && o.frame && rs.borderTopStyle === 'none') {
          for (var k in o.frame) dR[i].style.setProperty(k, o.frame[k], 'important');
        }
        // padR＝行の右の余白（画像のときだけ。右端の数字が枠に付かないようにする。メーターはそのぶん縮む）
        if (o.padR) dR[i].style.setProperty('padding-right', o.padR, 'important');
      }
    }
    if (o.rows && o.limit) {
      // from＝何件目から残すか（1920×1440で「1〜5位｜6〜10位」の2列に分けるため）
      var from = o.from || 0;
      Array.prototype.forEach.call(c.querySelectorAll(o.rows), function (x, i) { if (i < from || i >= from + o.limit) x.remove(); });
    }
    // 画像を data: に
    var imgs = c.querySelectorAll('img');
    await Promise.all(Array.prototype.map.call(imgs, async function (im) {
      var src = im.getAttribute('src'); if (!src || /^data:/.test(src)) return;
      var d = await toDataURL(new URL(src, location.href).href);
      if (d) im.setAttribute('src', d); else im.remove();
      im.removeAttribute('loading'); im.removeAttribute('srcset');
    }));
    var styled = c.querySelectorAll('[style*="url("]');
    for (i = 0; i < styled.length; i++) styled[i].setAttribute('style', await inlineUrls(styled[i].getAttribute('style'), location.href));
    // 画像にする要素そのもの: 幅を固定し、画面の上での位置取り(固定表示など)を外す
    var w = o.width;
    c.style.setProperty('width', w + 'px', 'important');
    c.style.setProperty('max-width', 'none', 'important');
    c.style.setProperty('min-width', '0', 'important');
    c.style.setProperty('box-sizing', 'border-box', 'important');
    c.style.setProperty('margin', '0', 'important');
    c.style.setProperty('position', 'relative', 'important');
    c.style.setProperty('inset', 'auto', 'important');
    c.style.setProperty('transform', 'none', 'important');
    if (getComputedStyle(el).display === 'none') c.style.setProperty('display', 'block', 'important');
    return c;
  }
  // 親要素の浅い複製で包む（親のクラスで効くCSSを生かしつつ、親の箱の飾りは消す）
  function wrapChain(el, clone) {
    var node = clone;
    for (var a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      var sh = a.cloneNode(false);
      var disp = getComputedStyle(a).display;
      sh.setAttribute('style', NEUTRAL + (/^table/.test(disp) ? '' : 'display:block!important;'));
      sh.classList.add('snapanc');
      sh.appendChild(node);
      node = sh;
    }
    return node;
  }

  var EXTRA = '.snaproot{margin:0!important;padding:0!important}' +
    '.snapanc::before,.snapanc::after{display:none!important}' +
    '.snaproot *{animation:none!important;transition:none!important;caret-color:transparent!important}';

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function isClear(c) { return !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c); }

  // 要素を画像(canvas)にする。戻り値 {canvas, w, h, s}
  async function renderEl(el, o) {
    var W = Math.max(40, Math.round(o.width));
    var P = o.pad || 0;
    var css = await collectCSS(o.mode);
    var clone = await prepClone(el, { width: W, big: o.big, drop: o.drop, rows: o.rows, limit: o.limit, from: o.from, fill: o.fill, frame: o.frame, padR: o.padR, under: o.under, strip: o.strip });
    var chain = wrapChain(el, clone);
    var bcs = getComputedStyle(document.body);
    var bodyStyle = 'margin:0!important;padding:' + P + 'px!important;min-height:0!important;height:auto!important;' +
      'width:' + (W + P * 2) + 'px!important;box-sizing:border-box!important;background-attachment:scroll!important;' +
      'overflow:visible!important;' + (o.bg ? '' : 'background:none!important;');
    var rootCls = 'snaproot ' + (o.rootCls || '');
    var bodyCls = 'snapbody ' + (o.bodyCls || '');
    // 高さを測る（同じ中身をいったん見えない枠で組む）
    var TW = W + P * 2;
    var f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;left:-100000px;top:0;width:' + TW + 'px;height:50px;border:0;visibility:hidden;pointer-events:none';
    document.body.appendChild(f);
    var d = f.contentDocument;
    d.open(); d.write('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0"></body></html>'); d.close();
    var st = d.createElement('style'); st.textContent = css + EXTRA; d.head.appendChild(st);
    var root = d.createElement('div'); root.className = rootCls; root.setAttribute('style', 'width:' + TW + 'px');
    var body = d.createElement('div'); body.className = bodyCls; body.setAttribute('style', bodyStyle);
    body.appendChild(d.importNode(chain, true)); root.appendChild(body); d.body.appendChild(root);
    try { await d.fonts.ready; } catch (e) {}
    await Promise.all(Array.prototype.map.call(d.images, function (im) { return im.decode ? im.decode().catch(function () {}) : 0; }));
    await sleep(30);
    var H0 = Math.ceil(root.getBoundingClientRect().height);
    // ⚠ ここで測った高さと、SVGの中で描いたときの高さは少し違うことがある（書体の選ばれ方の差で行が高くなる。
    //   個体値チェッカーの表で10位の行が切れた・2026-09-12）。高さは多めに取って描き、下の空白を切り落として決める。
    //   背景ありのときは空白が見分けられないので、背景なしで一度描いて高さを決めてから、背景ありで描き直す
    var HX = Math.ceil(H0 * 1.25) + 80;
    function svgOf(h, withBg) {
      var xroot = d.createElementNS('http://www.w3.org/1999/xhtml', 'div');
      xroot.className = rootCls; xroot.setAttribute('style', 'width:' + TW + 'px;height:' + h + 'px');
      var xst = d.createElementNS('http://www.w3.org/1999/xhtml', 'style'); xst.textContent = css + EXTRA;
      xroot.appendChild(xst);
      var b2 = body.cloneNode(true);
      if (!withBg) b2.setAttribute('style', b2.getAttribute('style') + 'background:none!important;');
      // ⚠ 背景ありのときは、背景を塗る箱を画像の高さいっぱいまで伸ばす(2026-09-12)。
      //   高さは枠の影まで含めて決めるので、箱が中身ぶんしか無いと、いちばん下の帯に背景が届かず
      //   外側の層が崩れた模様(青い横じま)で写った
      else b2.setAttribute('style', b2.getAttribute('style') + 'min-height:' + h + 'px!important;');
      xroot.appendChild(b2);
      var xml = new XMLSerializer().serializeToString(xroot);
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + TW + '" height="' + h + '"><foreignObject x="0" y="0" width="100%" height="100%">' + xml + '</foreignObject></svg>';
    }
    async function draw(svg, h, s) {
      var img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await new Promise(function (res, rej) { img.onload = res; img.onerror = function () { rej(new Error('svg')); }; });
      var cv = document.createElement('canvas');
      cv.width = Math.round(TW * s); cv.height = Math.round(h * s);
      var cx = cv.getContext('2d');
      // 書体が間に合わないことがあるので、少し待って描き直す
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      await sleep(160);
      cx.clearRect(0, 0, cv.width, cv.height);
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      return cv;
    }
    // 大きすぎると描けないので倍率を下げる
    var s = o.scale || 2;
    s = Math.min(s, Math.sqrt(2.0e8 / (TW * HX)), 15000 / HX, 15000 / TW);
    var probe = await draw(svgOf(HX, false), HX, s);
    // 下から見て、何か描かれている最後の行を探す（ほぼ透明の画素は無視）
    var pc = probe.getContext('2d'), last = -1, step = 64;
    for (var yEnd = probe.height; yEnd > 0 && last < 0; yEnd -= step) {
      var y0 = Math.max(0, yEnd - step), hh = yEnd - y0;
      var data = pc.getImageData(0, y0, probe.width, hh).data;
      for (var yy = hh - 1; yy >= 0 && last < 0; yy--) {
        for (var xx = 0, base = yy * probe.width * 4; xx < probe.width; xx++) {
          if (data[base + xx * 4 + 3] > 8) { last = y0 + yy; break; }
        }
      }
    }
    var H = last < 0 ? H0 : Math.max(10, Math.ceil((last + 1) / s) + P);
    var out;
    try {
      if (o.bg) out = await draw(svgOf(H, true), H, s);
      else {
        out = document.createElement('canvas'); out.width = probe.width; out.height = Math.round(H * s);
        out.getContext('2d').drawImage(probe, 0, 0);
      }
    } finally { f.remove(); }
    return { canvas: out, w: TW, h: H, s: s };
  }

  // ---------------------------------------------------------------- 一般向けの枠
  var logoImg = null;
  function loadLogo() {
    if (logoImg) return logoImg;
    logoImg = new Promise(function (res) {
      var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); };
      im.src = '/assets/icons/home/icon-192.png';
    });
    return logoImg;
  }
  var JP = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif';
  function txt(sel) {
    var e = document.querySelector(sel); if (!e) return '';
    var t = (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
    return t.length > 60 ? t.slice(0, 58) + '…' : t;
  }
  function toolColor() {
    var w = document.querySelector('header .wmk') || document.querySelector('.wmk');
    var c = w ? getComputedStyle(w).getPropertyValue('--wmk-d').trim() : '';
    return c || '#7fb4ff';
  }
  function rrect(cx, x, y, w, h, r) {
    cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r);
    cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
  }
  function wrapText(cx, t, maxW) {
    var lines = [], cur = '';
    for (var ch of t) { if (cx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch; }
    if (cur) lines.push(cur); return lines;
  }
  // 条件の文字は「／」で区切った項目ごとに折り返す（「SCP」と「1327」を別の行に分けない・2026-09-17）。
  // 1項目が1行に入らないときだけ、項目の中の空白→文字の順で折る
  function wrapCtx(cx, items, maxW) {
    var SEP = '　／　', lines = [], cur = '';
    function add(piece, sep) {
      if (cur && cx.measureText(cur + sep + piece).width <= maxW) { cur += sep + piece; return true; }
      if (!cur && cx.measureText(piece).width <= maxW) { cur = piece; return true; }
      return false;
    }
    items.forEach(function (it, n) {
      if (add(it, n ? SEP : '')) return;
      if (cur) { lines.push(cur + (n ? SEP.trimEnd() : '')); cur = ''; }
      if (add(it, '')) return;
      it.split(' ').forEach(function (w) {
        if (add(w, ' ')) return;
        if (cur) lines.push(cur);
        cur = '';
        if (!add(w, '')) { var ws = wrapText(cx, w, maxW); cur = ws.pop(); lines = lines.concat(ws); }
      });
    });
    if (cur) lines.push(cur);
    return lines;
  }
  // ファイル名に点灯中の絞り込みを入れる(2026-10-08タダシさん指示: 名前の後ろに「シャドウ」「メガ・ゲンシ」)。
  // 「含む」と絵文字は外す。ファイル名に使えない記号も外す
  function fileTags(sel) {
    return tagLabels(sel).map(function (t) {
      return t.replace(/含む$/, '').replace(/[^\p{L}\p{N}・ー]/gu, '');
    }).filter(Boolean).map(function (t) { return '_' + t; }).join('');
  }
  function tagLabels(sel) {
    if (!sel) return [];
    var out = [];
    document.querySelectorAll(sel).forEach(function (b) {
      if (b.offsetParent === null) return;
      var t = (b.innerText || b.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t) t = (b.getAttribute('aria-label') || '').trim();
      if (!t && b.querySelector('.shadowmark')) t = 'シャドウ';
      // 画像のピルの表記(2026-09-12タダシさん指示): シャドウ含む／メガ・ゲンシ含む／メガLv4
      if (/^シャドウ/.test(t)) t = 'シャドウ含む';
      else if (t === 'メガ・ゲンシ') t = 'メガ・ゲンシ含む';
      else if (/^[1-4]$/.test(t) && b.closest('.megalv,.mlvseg')) t = 'メガLv' + t;
      else if (b.closest('.tpseg')) t = 'チームパワー' + t;   // レイド火力の人数（ボタンは「2人」だけなので名前を足す）
      if (t && t.length <= 16 && out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }
  // 条件のピルを左からk倍の大きさで描く(2026-09-16タダシさん指示: 一覧の画像もグラフ画像と同じ色に)。
  // シャドウ＝紫＋炎、メガ・ゲンシ／メガLv＝マゼンタ→紫のグラデーション、ほかはツールの色。上半分に薄い光沢
  function drawPills(cx, tags, x, y, maxW, k, col) {
    if (!flameP) flameP = new Path2D(FLAME);
    cx.font = '800 ' + (13 * k) + 'px ' + JP;
    var tx = x, H = 26 * k, ico = 17 * k;
    tags.forEach(function (t) {
      var fl = /^シャドウ/.test(t), mega = /メガ|ゲンシ/.test(t);
      var pad = fl ? 7 * k + ico + 4 * k : 11 * k;
      var tw = cx.measureText(t).width + pad + 11 * k;
      if (tx + tw > x + maxW) return;
      rrect(cx, tx, y, tw, H, H / 2);
      if (mega) { var mg = cx.createLinearGradient(tx, 0, tx + tw, 0); mg.addColorStop(0, '#d63384'); mg.addColorStop(1, '#7a3cc4'); cx.fillStyle = mg; }
      else cx.fillStyle = fl ? '#7c3aed' : hexA(col, 0.5);
      cx.fill();
      rrect(cx, tx, y, tw, H / 2, H / 4); cx.fillStyle = 'rgba(255,255,255,.14)'; cx.fill();
      if (fl) { var s2 = ico / 1024; cx.save(); cx.translate(tx + 7 * k, y + (H - ico) / 2); cx.scale(s2, s2); cx.fillStyle = '#ffffff'; cx.fill(flameP); cx.restore(); }
      cx.fillStyle = '#ffffff'; cx.fillText(t, tx + pad, y + 18 * k); tx += tw + 8 * k;
    });
  }

  // 保存する画像は全ツール「四隅を丸く・枠の外は透明のPNG」(2026-09-12タダシさん指示「タイプ別火力と同じ方式に」)。
  // 丸みはタイプ別火力のグラフと同じ比率(幅1920で半径34)。edge=true なら同じ青系の細い縁取りも付ける。
  // すでに角丸で描いた画像(一般向けの幅720・グラフ画像)は __rounded の印を付け、二重に切らない
  function roundFrame(src, edge) {
    var W = src.width, H = src.height, k = W / 1920;
    var R = Math.max(10, Math.round(34 * k)), M = edge ? 2.8 * k : 0;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var cx = cv.getContext('2d');
    rrect(cx, M, M, W - M * 2, H - M * 2, R); cx.save(); cx.clip(); cx.drawImage(src, 0, 0); cx.restore();
    if (edge) {
      var eg = cx.createLinearGradient(0, 0, W, H);
      eg.addColorStop(0, '#5ee7ff'); eg.addColorStop(0.5, '#4f8dff'); eg.addColorStop(1, '#8a7bff');
      rrect(cx, M, M, W - M * 2, H - M * 2, R); cx.lineWidth = M * 2; cx.strokeStyle = eg; cx.stroke();
    }
    cv.__rounded = true;
    return cv;
  }

  async function publicImage(cfg) {
    var el = document.querySelector(cfg.target);
    if (!el) throw new Error('target');
    var dev = isDev();
    var W = 720, P = 30, S = 2;
    var content = await renderEl(el, { width: W, mode: 'native', rootCls: '', bodyCls: '', bg: false, pad: 0,
                                       rows: cfg.rows, limit: cfg.limit || LIMIT, drop: cfg.drop, strip: cfg.strip, scale: S });
    var col = toolColor();
    var eyebrow = txt('header .eyebrow').toUpperCase();
    var hd = cfg.head ? cfg.head() : null;
    var title = hd ? hd.title : cfg.title;
    var ctxs = hd ? hd.ctx : (cfg.ctx || []).map(txt).filter(Boolean);
    var tags = tagLabels(cfg.tags);
    // 見出しの高さを先に測る
    var cv0 = document.createElement('canvas').getContext('2d');
    var TW = W + P * 2;
    cv0.font = '700 17px ' + JP;
    // 右上のロゴ・gonavi.jp と重ならないよう、その手前で折り返す（2026-09-17・個体値チェッカーでSCPが重なった）
    var ctxLines = ctxs.length ? wrapCtx(cv0, ctxs, dev ? W : W - BRAND_W) : [];
    // 右寄せのピル(個体値チェッカーの計算の前提など)。条件の最後の行の右に入らなければ、その下の行に左寄せ
    var pillsR = (hd && hd.pillsR) || [];
    var pRW = 0;
    if (pillsR.length) {
      cv0.font = '800 13px ' + JP;
      pillsR.forEach(function (t, i) { pRW += cv0.measureText(t).width + 22 + (i ? 8 : 0); });
      cv0.font = '700 17px ' + JP;
    }
    var lastW = ctxLines.length ? cv0.measureText(ctxLines[ctxLines.length - 1]).width : 0;
    var pillsInline = pillsR.length && ctxLines.length && (lastW + 24 + pRW <= W);
    var headH = 28 + (eyebrow ? 22 : 0) + 38 + (ctxLines.length ? 10 + ctxLines.length * 26 : 0) + (tags.length ? 14 + 30 : 0) + (pillsR.length && !pillsInline ? 12 + 30 : 0) + 22;
    var footH = 26;
    var TH = headH + content.h + footH;
    var cv = document.createElement('canvas');
    cv.width = TW * S; cv.height = TH * S;
    var cx = cv.getContext('2d'); cx.scale(S, S);
    // 地（濃紺・ツールの色をごく淡く）と角丸・細い枠
    rrect(cx, 1, 1, TW - 2, TH - 2, 22); cx.save(); cx.clip();
    var g = cx.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#131c3a'); g.addColorStop(1, '#0a0f22');
    cx.fillStyle = g; cx.fillRect(0, 0, TW, TH);
    var rg = cx.createRadialGradient(TW * 0.08, 0, 0, TW * 0.08, 0, TW * 0.9);
    rg.addColorStop(0, hexA(col, 0.18)); rg.addColorStop(1, hexA(col, 0));
    cx.fillStyle = rg; cx.fillRect(0, 0, TW, TH);
    var bar = cx.createLinearGradient(0, 0, TW * 0.85, 0); bar.addColorStop(0, col); bar.addColorStop(1, hexA(col, 0));
    cx.fillStyle = bar; cx.fillRect(0, 0, TW, 5);
    cx.restore();
    rrect(cx, 1, 1, TW - 2, TH - 2, 22); cx.lineWidth = 1.5; cx.strokeStyle = 'rgba(140,170,255,.28)'; cx.stroke();
    // 右上: GOナビのロゴとアドレス・日付（開発者の端末では出さない）
    if (!dev) await drawBrand(cx, P + W, 26, 1);
    // 見出し
    var y = 28;
    cx.textBaseline = 'alphabetic';
    if (eyebrow) {
      cx.font = '600 13px Oswald,"Avenir Next","Helvetica Neue",Arial,sans-serif';
      cx.fillStyle = col;
      var ex = P; for (var ch of eyebrow) { cx.fillText(ch, ex, y + 13); ex += cx.measureText(ch).width + 2.2; }
      y += 22;
    }
    cx.font = '900 28px ' + JP; cx.fillStyle = '#ffffff';
    cx.fillText(title, P, y + 29);
    y += 38;
    if (ctxLines.length) {
      y += 10; cx.font = '700 17px ' + JP; cx.fillStyle = '#c4d0f0';
      ctxLines.forEach(function (ln, i) {
        cx.fillText(ln, P, y + 18);
        if (pillsInline && i === ctxLines.length - 1) drawPills(cx, pillsR, P + W - pRW, dev ? y - 3 : Math.max(y - 3, 110), pRW + 2, 1, col);   // ロゴ・gonavi.jp(下端およそ100)に重ねない
        y += 26;
      });
    }
    if (pillsR.length && !pillsInline) {
      y += 12; drawPills(cx, pillsR, P, y, W, 1, col);
      y += 30;
    }
    if (tags.length) {
      y += 14; drawPills(cx, tags, P, y, W, 1, col);
      y += 30;
    }
    y += 22;
    cx.drawImage(content.canvas, P, y, content.w, content.h);
    cv.__rounded = true;   // 角丸の枠で描いてある(枠の外は透明)
    return cv;
  }
  // ---------------------------------------------------------------- 1920×1440（動画用・2026-09-12タダシさん指示）
  // 見出しと下のロゴを k 倍の大きさで描く（1920×1440用）
  // inline＝絞り込みの札を条件（ボス名など）の右横に並べる（見出しの高さを1段ぶん詰める）
  var BRAND_W = 100;   // 右上のロゴ・gonavi.jp が占める幅（倍率1のとき・すき間込み）
  function drawHead(cx, cfg, x, y, maxW, k, col, inline) {
    var eyebrow = txt('header .eyebrow').toUpperCase();
    var ctxs = (cfg.ctx || []).map(txt).filter(Boolean);
    var tags = tagLabels(cfg.tags);
    cx.textBaseline = 'alphabetic';
    if (eyebrow) {
      cx.font = '600 ' + (13 * k) + 'px Oswald,"Avenir Next","Helvetica Neue",Arial,sans-serif';
      cx.fillStyle = col;
      var ex = x; for (var ch of eyebrow) { cx.fillText(ch, ex, y + 13 * k); ex += cx.measureText(ch).width + 2.2 * k; }
      y += 22 * k;
    }
    cx.font = '900 ' + (28 * k) + 'px ' + JP; cx.fillStyle = '#ffffff';
    cx.fillText(cfg.title, x, y + 29 * k); y += 38 * k;
    if (ctxs.length && tags.length && inline) {
      cx.font = '700 ' + (17 * k) + 'px ' + JP; cx.fillStyle = '#c4d0f0';
      y += 10 * k;
      var ct = ctxs.join('　／　'), cw = cx.measureText(ct).width;
      cx.fillText(ct, x, y + 21 * k);
      drawPills(cx, tags, x + cw + 18 * k, y + 1 * k, maxW - cw - 18 * k, k, col);
      return y + 30 * k;
    }
    if (ctxs.length) {
      cx.font = '700 ' + (17 * k) + 'px ' + JP; cx.fillStyle = '#c4d0f0';
      y += 10 * k;
      wrapCtx(cx, ctxs, maxW).forEach(function (ln) { cx.fillText(ln, x, y + 18 * k); y += 26 * k; });
    }
    if (tags.length) {
      y += 14 * k; drawPills(cx, tags, x, y, maxW, k, col);
      y += 30 * k;
    }
    return y;
  }
  // GOナビのロゴ・アドレス・日付を右上に描く（right＝右端・y＝上端・k＝大きさの倍率）。
  // 2026-09-13タダシさん指示: 下に置くと、共有されたときにトリミングで切られやすいので右上へ
  // 同日タダシさん指示: 日付は出さない・ロゴと文字をまとめて1.35倍・右端にそろえる
  // 2026-09-16タダシさん指示: 「GOナビ」の文字は出さず、ロゴを少し大きくして「gonavi.jp」の上に載せる（右端そろえ）
  async function drawBrand(cx, right, y, k) {
    k *= 1.35;
    var logo = await loadLogo(), L = 40 * k;
    cx.textBaseline = 'alphabetic';
    cx.font = '700 ' + (12 * k) + 'px ' + JP; var w2 = cx.measureText('gonavi.jp').width;
    var bw = Math.max(L, w2), cxm = right - bw / 2;
    if (logo) {
      var lx = cxm - L / 2;
      rrect(cx, lx, y, L, L, 10 * k); cx.save(); cx.clip(); cx.drawImage(logo, lx, y, L, L); cx.restore();
    }
    cx.textAlign = 'center'; cx.fillStyle = '#93a3cf'; cx.fillText('gonavi.jp', cxm, y + L + 14 * k);
    cx.textAlign = 'left';
  }

  // ランキングを1920×1440いっぱいに収める。縦に長い一覧は「1〜5位｜6〜10位」の2列にしたほうが大きく入るので、
  // 1列と2列のうち大きく描けるほうを選ぶ（角丸なし＝動画の画面にそのまま置く）
  async function publicImage1920(cfg, lay) {
    lay = lay || cfg.l1920 || 'auto';
    var el = document.querySelector(cfg.target);
    if (!el) throw new Error('target');
    var dev = isDev(), CW = 720, W = 1920, H = 1440, P = 84, K = 1.8;
    var col = toolColor();
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var cx = cv.getContext('2d');
    var g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#131c3a'); g.addColorStop(1, '#0a0f22');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    var rg = cx.createRadialGradient(W * 0.06, 0, 0, W * 0.06, 0, W * 0.8);
    rg.addColorStop(0, hexA(col, 0.18)); rg.addColorStop(1, hexA(col, 0));
    cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
    var bar = cx.createLinearGradient(0, 0, W * 0.85, 0); bar.addColorStop(0, col); bar.addColorStop(1, hexA(col, 0));
    cx.fillStyle = bar; cx.fillRect(0, 0, W, 8);
    // lay は文字('auto'など)か、2列の並べ方の指定 {type:'grid', per:1列の行数, headK:見出しの倍率, dropDetail:細かい数値の行を外すか}
    var G2 = typeof lay === 'object' ? lay : null;
    var HK = G2 && G2.headK || K;
    var top = drawHead(cx, cfg, P, 60, W - P * 2 - (dev ? 0 : BRAND_W * HK), HK, col, G2 && G2.inlineTags) + (G2 ? 26 : 34);
    var bottom = H - 60;
    if (!dev) await drawBrand(cx, W - P, 60, HK);   // 右上にGOナビ(開発者の端末では出さない)
    var areaW = W - P * 2, areaH = bottom - top;
    // 上位5件を1列で。横長の枠に縦長の一覧を入れると左右が空くので、枠の形に合う幅で描き直してからぴったり収める
    var base = { mode: 'native', rootCls: '', bodyCls: '', bg: false, pad: 0, rows: cfg.rows, drop: cfg.drop, scale: 3, from: 0, limit: cfg.limit || LIMIT };
    if (G2 && G2.type === 'grid') {
      // 2列×per行（左に1〜per位・右にper+1〜2per位）。
      // 列の幅は「per行ぶんの高さ」に合わせて決め直す＝枠の高さと列の幅の両方にぴったり収める
      var per = G2.per || 4, GP = 44, cW = (areaW - GP) / 2;
      var gb = Object.assign({}, base, G2.dropDetail ? { drop: [cfg.drop, '.detail'].filter(Boolean).join(',') } : {});
      var probe = await renderEl(el, Object.assign({}, gb, { width: 600, from: 0, limit: per }));
      // 行の高さは幅でほとんど変わらないので、幅 = 高さ × (列の横 ÷ 枠の高さ) にすると、ちょうど両方に届く
      var gw = Math.round(Math.max(460, Math.min(900, probe.h * cW / areaH)));
      var L = gw === 600 ? probe : await renderEl(el, Object.assign({}, gb, { width: gw, from: 0, limit: per }));
      var R = await renderEl(el, Object.assign({}, gb, { width: gw, from: per, limit: per }));
      var fg = Math.min(cW / L.w, areaH / Math.max(L.h, R.h));
      var gtw = L.w * fg * 2 + GP, gx = P + (areaW - gtw) / 2, gy = top + Math.max(0, (areaH - Math.max(L.h, R.h) * fg) / 2);
      cx.drawImage(L.canvas, gx, gy, L.w * fg, L.h * fg);
      cx.drawImage(R.canvas, gx + L.w * fg + GP, gy, R.w * fg, R.h * fg);
      return roundFrame(cv, true);
    }
    if (lay === 'two') {
      // 2列（1〜3位｜4〜5位）。列ごとに同じ幅で描き、同じ倍率で並べる
      var GAP = 48, colW = (areaW - GAP) / 2, cw = +cfg.l1920w2 || 560;
      var a = await renderEl(el, Object.assign({}, base, { width: cw, from: 0, limit: 3 }));
      var b = await renderEl(el, Object.assign({}, base, { width: cw, from: 3, limit: 2 }));
      var f2 = Math.min(colW / a.w, areaH / Math.max(a.h, b.h));
      // 見出しのすぐ下から並べる（中央寄せにすると見出しとのあいだが大きく空く）
      var tw = a.w * f2 * 2 + GAP, x0 = P + (areaW - tw) / 2, y0 = top + Math.max(0, Math.min(40, (areaH - a.h * f2) / 2));
      cx.drawImage(a.canvas, x0, y0, a.w * f2, a.h * f2);
      cx.drawImage(b.canvas, x0 + a.w * f2 + GAP, y0, b.w * f2, b.h * f2);
      return roundFrame(cv, true);
    }
    if (lay === 'compact') {
      // 行の下の細かい数値(.detail)を外して1行を低くし、1列で大きく描く
      var cw2 = +cfg.l1920w || 760;
      var c1 = await renderEl(el, Object.assign({}, base, { width: cw2, drop: [cfg.drop, cfg.l1920drop || '.detail'].filter(Boolean).join(',') }));
      var fc = Math.min(areaW / c1.w, areaH / c1.h);
      cx.drawImage(c1.canvas, P + (areaW - c1.w * fc) / 2, top + Math.max(0, (areaH - c1.h * fc) / 2), c1.w * fc, c1.h * fc);
      return roundFrame(cv, true);
    }
    if (lay === 'narrow' || lay === 'top3') {
      // 1列を狭い幅のまま描き、高さいっぱいまで拡大する（文字が大きくなる・左右は空く）
      var nw = +cfg.l1920w || 640;
      var n1 = await renderEl(el, Object.assign({}, base, { width: nw, limit: lay === 'top3' ? 3 : cfg.limit || LIMIT }));
      var fn = Math.min(areaW / n1.w, areaH / n1.h);
      cx.drawImage(n1.canvas, P + (areaW - n1.w * fn) / 2, top + Math.max(0, (areaH - n1.h * fn) / 2), n1.w * fn, n1.h * fn);
      return roundFrame(cv, true);
    }
    var one = await renderEl(el, Object.assign({}, base, { width: CW }));
    // ⚠ 下限は561px（560ちょうどだとスマホ用の @media (max-width:560px) が当たり、幅720で作る画像には出ている
    //   タイプアイコン等が1920×1440だけ消える・2026-09-20に耐久指数で発見）
    var ideal = Math.round(Math.max(561, Math.min(1100, one.h * areaW / areaH)));
    if (Math.abs(ideal - CW) > 40) one = await renderEl(el, Object.assign({}, base, { width: ideal }));
    var f = Math.min(areaW / one.w, areaH / one.h);
    var dw = one.w * f, dh = one.h * f;
    cx.drawImage(one.canvas, P + (areaW - dw) / 2, top + Math.max(0, (areaH - dh) / 2), dw, dh);
    return roundFrame(cv, true);   // 四隅を丸く・枠の外は透明・青系の細い縁取り(タイプ別火力と同じ)
  }
  // ---------------------------------------------------------------- 📊 グラフ画像（2026-09-12タダシさん指示）
  // 上位10件を縦棒グラフにした1920×1440。タイプ別火力ランキングのグラフと同じ作り（細めの棒・光彩と上端の光・棒の中に順位・
  // 上に値・下に名前・シャドウは炎マーク・右上にGOナビ・真ん中に淡いロゴ）で、棒の色だけツールの色にする。
  // 名前と値は画面の一覧から読む（PUB の graph に場所を書く）＝画面の順位・数値と必ず同じになる
  var FLAME = 'M348 8C362 130 400 232 452 330C512 442 566 536 572 640C575 700 560 742 540 772C566 700 566 620 552 556C596 596 640 660 656 726C672 668 682 610 676 548C724 610 768 686 782 772C800 884 700 1010 470 1018C250 1026 30 962 14 812C2 700 60 596 132 520C124 590 138 650 168 700C168 620 196 540 244 486C244 546 258 596 282 634C300 566 292 486 268 410C238 314 262 150 348 8Z';
  var flameP = null;
  function firstText(e) {
    for (var n = e.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim()) return n.nodeValue.trim();
    return (e.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function shadeRGB(hex, f) {
    var h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, t = f > 0 ? 255 : 0, a = Math.abs(f);
    var c = function (v) { return Math.round(v + (t - v) * a); };
    return 'rgb(' + c(r) + ',' + c(g) + ',' + c(b) + ')';
  }
  function niceStep(range) {
    var raw = Math.max(range, 1e-9) / 6, mag = Math.pow(10, Math.floor(Math.log10(raw))), ms = [1, 2, 5, 10];
    for (var i = 0; i < ms.length; i++) if (raw <= ms[i] * mag) return ms[i] * mag;
    return 10 * mag;
  }
  function fmtTick(v, step) {
    var d = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9));
    var x = Number(v.toFixed(d));
    return x >= 10000 ? x.toLocaleString() : x.toFixed(d);
  }
  async function publicGraph(cfg) {
    var el = document.querySelector(cfg.target);
    if (!el) throw new Error('target');
    var G = cfg.graph, dev = isDev(), W = 1920, H = 1440;
    var rows = Array.prototype.slice.call(el.querySelectorAll(cfg.rows), 0, GRAPH_N).map(function (r, i) {
      var ne = r.querySelector(G.name), ve = r.querySelector(G.val), rk = r.querySelector('.rk,.rank');
      var vt = ve ? firstText(ve) : '', rn = rk ? parseInt(rk.textContent, 10) : NaN;
      return { name: ne ? firstText(ne) : '', vt: vt, v: parseFloat(vt.replace(/,/g, '')), rank: isFinite(rn) ? rn : i + 1,
               shadow: !!(G.shadow && r.querySelector(G.shadow)), cat: G.cat ? r.querySelector(G.cat) : null };
    }).filter(function (x) { return x.name && isFinite(x.v); });
    if (!rows.length) throw new Error('rows');
    var col = toolColor(), c2 = shadeRGB(col, 0.35);
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var cx = cv.getContext('2d');
    // 地（角丸・青系のグラデーションの細い枠＝タイプ別火力のグラフと同じ）
    var M = 2.8, RX = 34;
    rrect(cx, M, M, W - M * 2, H - M * 2, RX); cx.save(); cx.clip();
    var g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#111a35'); g.addColorStop(1, '#0b1023');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    var rg = cx.createRadialGradient(W * 0.12, 0, 0, W * 0.12, 0, W);
    rg.addColorStop(0, hexA(col, 0.16)); rg.addColorStop(0.55, hexA(col, 0));
    cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
    cx.restore();
    var eg = cx.createLinearGradient(0, 0, W, H);
    eg.addColorStop(0, '#5ee7ff'); eg.addColorStop(0.5, '#4f8dff'); eg.addColorStop(1, '#8a7bff');
    rrect(cx, M, M, W - M * 2, H - M * 2, RX); cx.lineWidth = M * 2; cx.strokeStyle = eg; cx.stroke();
    // 名前の行組み（最大3行。1文字だけ残らないよう行数を決めてから均等に割る）→ 名前の高さから棒の底(B)を決める
    var n = rows.length, L = 118, R = W - 52, T = 252, PAD = 52;
    var colW = (R - L) / n, barW = Math.min(colW * 0.42, 96);
    var names = rows.map(function (r) {
      var fs = 26, chars = Array.from(r.name), maxC = Math.max(3, Math.floor((colW - 6) / fs));
      while (chars.length > maxC * 3 && fs > 11) { fs -= 2; maxC = Math.max(3, Math.floor((colW - 6) / fs)); }
      // 括弧のある名前（ルガルガン（たそがれ）など）は括弧の前で折る（「ルガルガン（」「たそがれ）」と途中で折れたため）
      var pi = r.name.search(/[（(]/);
      if (pi > 0 && chars.length > maxC) {
        var a = Array.from(r.name.slice(0, pi)), b = Array.from(r.name.slice(pi));
        while ((a.length > maxC || b.length > maxC) && fs > 11) { fs -= 2; maxC = Math.max(3, Math.floor((colW - 6) / fs)); }
        if (a.length <= maxC && b.length <= maxC) return { fs: fs, lines: [a.join(''), b.join('')] };
      }
      var nl = Math.min(3, Math.ceil(chars.length / maxC)), per = Math.ceil(chars.length / nl), lines = [];
      for (var p = 0; p < chars.length; p += per) lines.push(chars.slice(p, p + per).join(''));
      return { fs: fs, lines: lines.slice(0, 3) };
    });
    // 名前の上の札（キョダイマックス＝赤〜橙／ダイマックス＝青／特別＝紫・画面の札と同じ色）。1つでもあれば全員の名前を同じだけ下げてそろえる
    var CATC = { G: '#ff6a78', D: '#8fb8ff', S: '#c98fff' };
    rows.forEach(function (r) {
      var c = r.cat; r.cat = null;
      if (!c) return;
      var k = c.classList.contains('G') ? 'G' : c.classList.contains('D') ? 'D' : 'S';
      r.cat = { t: (c.textContent || '').trim(), c: CATC[k] };
    });
    var catOff = rows.some(function (r) { return r.cat; }) ? 30 : 0;
    var nameH = Math.max.apply(null, names.map(function (x) {
      return 34 + catOff + x.fs * 0.9 + (x.lines.length - 1) * x.fs * 1.2 + x.fs * 0.3;
    }).concat([40]));
    var B = Math.round(H - PAD - nameH);
    var vals = rows.map(function (r) { return r.v; });
    var dmax = Math.max.apply(null, vals), dmin = Math.min.apply(null, vals);
    // 目盛りの下限は固定(2026-09-16タダシさん指示で30)。レイド火力だけ35(2026-10-08タダシさん指示・タイプ別火力のグラフと同じ値。
    // 10/3にタイプ別火力だけ35にして、こちらを30のまま残していた)。ページごとの値は PUB の graph.floor。
    // 下限を切る値があるとき・耐久指数のように桁が大きく下限が刻みに乗らないときだけ0から
    // floorOn＝この絞り込みが点灯中は下限を floorUp に上げる（切る値があれば元の下限・2026-10-31タダシさん指示）
    var FL = G.floor || 30;
    if (G.floorOn && document.querySelector(G.floorOn) && dmin >= G.floorUp) FL = G.floorUp;
    var step = niceStep((dmax - FL) || dmax * 0.2 || 1);
    var v0 = (dmin >= FL && step <= FL) ? FL : 0;
    if (v0 === 0) step = niceStep(dmax || 1);
    var v1 = Math.ceil(dmax * 1.02 / step) * step;
    if (v1 <= v0) v1 = v0 + step;
    var yv = function (v) { return B - (v - v0) / (v1 - v0) * (B - T); };
    var logo = dev ? null : await loadLogo();
    // 真ん中の淡いロゴ（切り取られても残る透かし・開発者の端末では出さない）
    if (logo) {
      // 中央より少し上に置く(2026-09-15タダシさん指示: 棒の上に「ナビ」の文字が少し見えるくらい・タイプ別火力と同じ位置)
      var cs = Math.min(R - L, B - T) * 0.62;
      cx.globalAlpha = 0.07; cx.drawImage(logo, (L + R) / 2 - cs / 2, (T + B) / 2 - cs / 2 - (B - T) * 0.17, cs, cs); cx.globalAlpha = 1;
    }
    // 目盛り（点線）と単位
    cx.textBaseline = 'alphabetic';
    cx.textAlign = 'right';
    cx.font = '700 22px ' + JP; cx.fillStyle = '#6b76a3'; cx.fillText(G.unit, L - 14, T - 20);
    cx.font = '23px ' + JP;
    for (var v = v0; v <= v1 + step * 1e-6; v += step) {
      var gy = yv(v);
      cx.strokeStyle = '#232c4f'; cx.lineWidth = v === v0 ? 2 : 1.2; cx.setLineDash(v === v0 ? [] : [3, 9]);
      cx.beginPath(); cx.moveTo(L, gy); cx.lineTo(R, gy); cx.stroke();
      cx.fillStyle = '#6b76a3'; cx.fillText(fmtTick(v, step), L - 14, gy + 8);
    }
    cx.setLineDash([]);
    // 棒
    var MD = { 1: '#ffd873', 2: '#dfe8f2', 3: '#e8a06a' };
    if (!flameP) flameP = new Path2D(FLAME);
    rows.forEach(function (r, i) {
      var cxm = L + colW * i + colW / 2, by = yv(r.v), bh = B - by, bx = cxm - barW / 2, rr = Math.min(12, barW / 2);
      var path = function () {
        cx.beginPath(); cx.moveTo(bx, B); cx.lineTo(bx, by + rr); cx.quadraticCurveTo(bx, by, bx + rr, by);
        cx.lineTo(bx + barW - rr, by); cx.quadraticCurveTo(bx + barW, by, bx + barW, by + rr); cx.lineTo(bx + barW, B); cx.closePath();
      };
      cx.save(); cx.shadowColor = hexA(col, 0.55); cx.shadowBlur = 26; path(); cx.fillStyle = hexA(col, 0.5); cx.fill(); cx.restore();
      var bg2 = cx.createLinearGradient(0, by, 0, B);
      bg2.addColorStop(0, c2); bg2.addColorStop(0.45, col); bg2.addColorStop(1, shadeRGB(col, -0.38));
      path(); cx.fillStyle = bg2; cx.fill();
      var hh = Math.min(bh * 0.45, 150);
      if (hh > 8) {
        var hl = cx.createLinearGradient(0, by, 0, by + hh);
        hl.addColorStop(0, 'rgba(255,255,255,.55)'); hl.addColorStop(0.25, 'rgba(255,255,255,.12)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
        rrect(cx, bx + 3, by + 3, barW - 6, hh, Math.max(2, rr - 3)); cx.fillStyle = hl; cx.fill();
      }
      cx.textAlign = 'center';
      if (bh > 52) {
        cx.font = '800 27px ' + JP; cx.globalAlpha = MD[r.rank] ? 0.95 : 0.5; cx.fillStyle = MD[r.rank] || '#ffffff';
        cx.fillText(String(r.rank), cxm, B - 16); cx.globalAlpha = 1;
      }
      cx.font = '800 34px ' + JP; cx.fillStyle = '#ffffff'; cx.fillText(r.vt, cxm, by - 16);
      var nm = names[i];
      if (r.cat) {
        var cfs = 20; cx.font = '800 ' + cfs + 'px ' + JP;
        while (cx.measureText(r.cat.t).width > colW - 10 && cfs > 12) { cfs--; cx.font = '800 ' + cfs + 'px ' + JP; }
        cx.fillStyle = r.cat.c; cx.fillText(r.cat.t, cxm, B + 34 + 18);
      }
      nm.lines.forEach(function (ln, li) {
        var ly = B + 34 + catOff + nm.fs * 0.9 + li * nm.fs * 1.2;
        cx.font = '700 ' + nm.fs + 'px ' + JP; cx.fillStyle = '#cfe3ff';
        if (li === 0 && r.shadow) {
          var w3 = cx.measureText(ln).width, sc = nm.fs / 1024 * 1.1, fw = 800 * sc, sx = cxm - (w3 + fw + 4) / 2;
          cx.save(); cx.translate(sx, ly - nm.fs * 0.88); cx.scale(sc, sc); cx.fillStyle = '#b06cff'; cx.fill(flameP); cx.restore();
          cx.textAlign = 'left'; cx.fillStyle = '#cfe3ff'; cx.fillText(ln, sx + fw + 4, ly); cx.textAlign = 'center';
        } else cx.fillText(ln, cxm, ly);
      });
    });
    cx.textAlign = 'left';
    // 見出し: 小さな前書き → （ボス名など）＋ツール名 ＋ TOPnのチップ → 下線
    var pre = txt('header .eyebrow') || ('ポケモンGO ' + cfg.title);
    cx.font = '700 26px ' + JP; cx.fillStyle = '#8b96c2';
    var px0 = 72; for (var ch of pre) { cx.fillText(ch, px0, 74); px0 += cx.measureText(ch).width + 4; }
    var head = G.head ? txt(G.head).replace(/^[^:：]{1,6}[:：]\s*/, '') : '';
    cx.font = '800 62px ' + JP;
    var x = 72;
    if (head) {
      var hw = cx.measureText(head).width, hg = cx.createLinearGradient(x, 0, x + hw, 0);
      hg.addColorStop(0, c2); hg.addColorStop(1, col); cx.fillStyle = hg; cx.fillText(head, x, 152); x += hw + 22;
    }
    cx.fillStyle = '#ffffff'; cx.fillText(cfg.title, x, 152); x += cx.measureText(cfg.title).width + 30;
    rrect(cx, x, 104, 150, 56, 13);
    var chg = cx.createLinearGradient(x, 104, x + 150, 160); chg.addColorStop(0, c2); chg.addColorStop(1, col);
    cx.fillStyle = chg; cx.fill();
    cx.font = '800 32px ' + JP; cx.fillStyle = '#0b1023'; cx.textAlign = 'center'; cx.fillText('TOP' + n, x + 75, 144); cx.textAlign = 'left';
    var chipEnd = x + 150;
    rrect(cx, 72, 176, 640, 5, 2.5);
    var ul = cx.createLinearGradient(72, 0, 712, 0); ul.addColorStop(0, col); ul.addColorStop(1, hexA(col, 0));
    cx.fillStyle = ul; cx.fill();
    // 条件のピル（右寄せ。シャドウは紫＋炎、メガ・ゲンシはマゼンタ、ほかはツールの色）。見出しとぶつかるなら下の段へ
    var tags = tagLabels(cfg.tags);
    cx.font = '800 31px ' + JP;
    var pills = tags.map(function (t) {
      var fl = /^シャドウ/.test(t);
      return { t: t, flame: fl, mega: /メガ|ゲンシ/.test(t), w: cx.measureText(t).width + (fl ? 58 : 24) + 24 };
    });
    var totalPW = pills.reduce(function (a, p) { return a + p.w + 16; }, 0);
    var BRW = logo ? 128 : 0;   // 右上のロゴの幅ぶん、札を左へずらす
    var py = chipEnd + 30 > W - 70 - BRW - totalPW ? 196 : 92, pxr = W - 70 - BRW;
    for (var k = pills.length - 1; k >= 0; k--) {
      var p = pills[k]; pxr -= p.w;
      rrect(cx, pxr, py, p.w, 60, 30);
      if (p.mega) { var mg = cx.createLinearGradient(pxr, 0, pxr + p.w, 0); mg.addColorStop(0, '#d63384'); mg.addColorStop(1, '#7a3cc4'); cx.fillStyle = mg; }
      else cx.fillStyle = p.flame ? '#7c3aed' : hexA(col, 0.5);
      cx.fill();
      rrect(cx, pxr, py, p.w, 30, 15); cx.fillStyle = 'rgba(255,255,255,.14)'; cx.fill();
      if (p.flame) { var s2 = 40 / 1024; cx.save(); cx.translate(pxr + 16, py + 9); cx.scale(s2, s2); cx.fillStyle = '#ffffff'; cx.fill(flameP); cx.restore(); }
      cx.fillStyle = '#ffffff'; cx.fillText(p.t, pxr + (p.flame ? 58 : 24), py + 41);
      pxr -= 16;
    }
    // 右上: GOナビのロゴ＋その下に gonavi.jp（開発者の端末では出さない）
    if (logo) {
      var lg = 88, y0 = 30;
      cx.font = '700 22px ' + JP; var tw2 = cx.measureText('gonavi.jp').width;
      var bm = W - 72 - Math.max(lg, tw2) / 2;
      cx.globalAlpha = 0.92;
      rrect(cx, bm - lg / 2, y0, lg, lg, 18); cx.save(); cx.clip(); cx.drawImage(logo, bm - lg / 2, y0, lg, lg); cx.restore();
      cx.textAlign = 'center'; cx.fillStyle = '#8b96c2'; cx.fillText('gonavi.jp', bm, y0 + lg + 26); cx.textAlign = 'left';
      cx.globalAlpha = 1;
    }
    cv.__rounded = true;   // 角丸と縁取りは描いてある
    return cv;
  }

  // ページの背景だけを W×H で描く（撮影モードの1920×1440で、選んだ部分の後ろに敷く）
  async function pageBg(W, H) {
    var css = await collectCSS('window');
    var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var rootCls = 'snaproot ' + document.documentElement.className;
    var bodyCls = 'snapbody ' + document.body.className.replace(/\bbfull\b/, '');
    var xml = '<div xmlns="http://www.w3.org/1999/xhtml" class="' + esc(rootCls) + '" style="width:' + W + 'px;height:' + H + 'px">' +
      '<style>' + esc(css + EXTRA) + '</style>' +
      '<div class="' + esc(bodyCls) + '" style="margin:0!important;padding:0!important;width:' + W + 'px!important;height:' + H +
      'px!important;min-height:0!important;background-attachment:scroll!important;overflow:hidden!important"></div></div>';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="100%" height="100%">' + xml + '</foreignObject></svg>';
    var img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await new Promise(function (res, rej) { img.onload = res; img.onerror = function () { rej(new Error('bg')); }; });
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(img, 0, 0, W, H);
    return cv;
  }
  // 撮影モードの1920×1440: 選んだ部分を中央に大きく置く（背景ありならページの背景を全面に敷く）
  async function fit1920(res, withBg, margin) {
    var W = 1920, H = 1440, M = margin == null ? 60 : margin;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var cx = cv.getContext('2d');
    if (withBg) { try { cx.drawImage(await pageBg(W, H), 0, 0); } catch (e) {} }
    var f = Math.min((W - M * 2) / res.w, (H - M * 2) / res.h);
    var dw = res.w * f, dh = res.h * f;
    cx.drawImage(res.canvas, (W - dw) / 2, (H - dh) / 2, dw, dh);
    return cv;
  }

  function hexA(hex, a) {
    var h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16); if (isNaN(n)) return 'rgba(127,180,255,' + a + ')';
    return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  // ---------------------------------------------------------------- 見本を見せて保存
  function stamp() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  // 開発者の端末で保存する画像は、動画編集でいつもかけている色調整を済ませておく(2026-09-17タダシさん指示)。
  // 調整前後の2枚から割り出した色の行列(彩度・明るさ・黒の締まり)。各行＝[R,G,B,足す値]・0〜1の値で計算
  var DEV_GRADE = [[1.1968, -0.1788, 0.0185, -0.0305], [-0.0761, 1.2186, -0.0356, -0.0149], [-0.0618, -0.2227, 1.2804, 0.011]];
  function devGrade(src) {
    if (!isDev() || src.__graded) return src;
    var cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height;
    var cx = cv.getContext('2d'); cx.drawImage(src, 0, 0);
    var img = cx.getImageData(0, 0, cv.width, cv.height), d = img.data, M = DEV_GRADE;
    var lut = [];   // 0〜255 → 0〜1 の表で掛け算を減らす
    for (var k = 0; k < 256; k++) lut[k] = k / 255;
    for (var i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;   // 透明な画素はそのまま
      var r = lut[d[i]], g = lut[d[i + 1]], b = lut[d[i + 2]];
      d[i] = (M[0][0] * r + M[0][1] * g + M[0][2] * b + M[0][3]) * 255;   // 範囲外と端数は画素の配列が自動で丸める
      d[i + 1] = (M[1][0] * r + M[1][1] * g + M[1][2] * b + M[1][3]) * 255;
      d[i + 2] = (M[2][0] * r + M[2][1] * g + M[2][2] * b + M[2][3]) * 255;
    }
    cx.putImageData(img, 0, 0);
    cv.__rounded = src.__rounded; cv.__graded = true;
    return cv;
  }
  function preview(canvas, filename) {
    // 全部の画像の最後の仕上げ: 四隅を丸く・枠の外は透明(まだ角丸にしていない画像だけ)
    if (!canvas.__rounded) { try { canvas = roundFrame(canvas, false); } catch (e) {} }
    try { canvas = devGrade(canvas); } catch (e) {}
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        if (!blob) { alert('画像を作れませんでした'); resolve(); return; }
        var url = URL.createObjectURL(blob);
        var ov = document.createElement('div'); ov.className = 'snapov'; ov.id = 'snapui';
        ov.innerHTML = '<div class="snapbox"><div class="snapimg"><img alt="保存する画像"></div>' +
          '<p class="snaphint">スマホは画像を長押しでも保存できます</p>' +
          '<div class="snapbtns"><button type="button" class="snapgo">保存する</button><button type="button" class="snapno">閉じる</button></div></div>';
        ov.querySelector('img').src = url;
        document.body.appendChild(ov);
        // ⚠ 画像の一時アドレスはすぐ捨てない（保存の書き込みが終わる前に捨てると、ブラウザが書きかけのファイル
        // （.download／.crdownload）を残し、移動も画像ソフトでの読み込みもできなくなる・2026-10-03タダシさん報告）
        var close = function () { ov.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 120000); resolve(); };
        ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
        ov.querySelector('.snapno').onclick = close;
        ov.querySelector('.snapgo').onclick = async function () {
          var file = new File([blob], filename, { type: 'image/png' });
          var touch = window.matchMedia && matchMedia('(pointer:coarse)').matches;
          if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
            try { await navigator.share({ files: [file] }); close(); return; } catch (e) { if (e && e.name === 'AbortError') return; }
          }
          var a = document.createElement('a'); a.href = url; a.download = filename;
          document.body.appendChild(a); a.click(); a.remove();
          close();
        };
      }, 'image/png');
    });
  }
  // 複数の画像を並べて、1枚ずつ／まとめて保存する（個体値チェッカーの進化系統・2026-09-17）。items＝[{canvas, name}]
  function previewMany(items) {
    return new Promise(function (resolve) {
      var list = items.map(function (it) {
        var cv = it.canvas;
        if (!cv.__rounded) { try { cv = roundFrame(cv, false); } catch (e) {} }
        try { cv = devGrade(cv); } catch (e) {}
        return { url: cv.toDataURL('image/png'), name: it.name, label: it.label || it.name };
      });
      var ov = document.createElement('div'); ov.className = 'snapov'; ov.id = 'snapui';
      ov.innerHTML = '<div class="snapbox many"><div class="snapbtns"><button type="button" class="snapgo" data-all>すべて保存（' + list.length + '枚）</button>' +
        '<button type="button" class="snapno">閉じる</button></div><div class="snapgrid">' +
        list.map(function (x, i) {
          return '<figure><img alt=""><figcaption>' + x.label.replace(/</g, '&lt;') + '</figcaption><button type="button" class="snapgo" data-i="' + i + '">保存</button></figure>';
        }).join('') + '</div></div>';
      ov.querySelectorAll('.snapgrid img').forEach(function (im, i) { im.src = list[i].url; });
      document.body.appendChild(ov);
      var dl = function (x) { var a = document.createElement('a'); a.href = x.url; a.download = x.name; document.body.appendChild(a); a.click(); a.remove(); };
      var close = function () { ov.remove(); resolve(); };
      ov.addEventListener('click', async function (e) {
        if (e.target === ov) return close();
        var b = e.target.closest('button'); if (!b) return;
        if (b.classList.contains('snapno')) return close();
        if (b.hasAttribute('data-all')) { for (var i = 0; i < list.length; i++) { dl(list[i]); await sleep(250); } return; }
        dl(list[+b.getAttribute('data-i')]); b.textContent = '保存済み';
      });
    });
  }
  function busy(on) {
    var b = document.getElementById('snapbusy');
    if (on && !b) { b = document.createElement('div'); b.id = 'snapbusy'; b.textContent = '画像を作っています…'; document.body.appendChild(b); }
    if (!on && b) b.remove();
  }

  // ---------------------------------------------------------------- 一般向けのボタンを置く
  function setupPublic() {
    var cfg = PUB[PATH]; if (!cfg) return;
    var tries = 0;
    (function place() {
      var target = document.querySelector(cfg.target);
      var holder = cfg.barIn ? document.querySelector(cfg.barIn) : null;
      if (!target || (cfg.barIn && !holder)) { if (tries++ < 40) setTimeout(place, 250); return; }
      if (document.querySelector('.snapbar')) return;
      var bar = document.createElement(cfg.barIn ? 'span' : 'div');
      bar.className = 'snapbar' + (cfg.barIn ? ' inl' : '');
      // ボタンは2つ: ふつうの保存（幅720の縦長）と、動画用の1920×1440（2026-09-12タダシさん指示）
      // devBtns＝開発者の端末だけに出すボタン（同じ並びにまとめる）。no1920＝1920×1440を出さない
      bar.innerHTML = '<button type="button" class="snapbtn" data-run="n">📷 画像を保存</button>' +
        // 1920×1440 と 📊グラフ画像 は動画用なので開発者だけ（2026-11-17タダシさん指示。一般の人は「📷 画像を保存」と、一覧の下のグラフの保存だけ）
        (cfg.no1920 ? '' : '<button type="button" class="snapbtn alt devonly" data-run="b" title="動画でそのまま使える1920×1440の画像にします（上位5件・開発者だけ）">1920×1440サイズ</button>') +
        (cfg.graph ? '<button type="button" class="snapbtn gr devonly" data-run="g" title="上位10件を棒グラフにした1920×1440の画像にします（開発者だけ）">📊 グラフ画像</button>' : '') +
        (cfg.devBtns || []).map(function (d) {
          return '<button type="button" class="snapbtn alt devonly" data-run="' + d.k + '" title="' + d.title + '（開発者だけ）">' + d.label + '</button>';
        }).join('');
      if (holder) holder.appendChild(bar); else target.parentNode.insertBefore(bar, target);
      var btns = bar.querySelectorAll('button'), btn = btns[0];
      var sync = function () {
        var n = cfg.rows ? target.querySelectorAll(cfg.rows).length : target.children.length;
        var dev = isDev();
        bar.hidden = !n || target.offsetParent === null;
        btn.textContent = dev ? '📷 画像を保存（開発者）' : '📷 画像を保存';
        bar.querySelectorAll('.devonly').forEach(function (x) { x.hidden = !dev; });
      };
      sync();
      new MutationObserver(sync).observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
      setInterval(sync, 1500);
      // kind: 'n'＝ふつう(上位5件) / 'b'＝1920×1440(上位5件) / 'g'＝棒グラフ(上位10件・1920×1440)
      var run = async function (kind) {
        if (btn.disabled) return;
        btns.forEach(function (x) { x.disabled = true; }); busy(true);
        try {
          if (kind === 'tbl') { busy(false); await devSave(target, false, false, { strip: cfg.strip }); }
          else if (kind === 'fam') {
            var items = window.GonaviFamilyImages ? await window.GonaviFamilyImages() : [];
            busy(false);
            if (items.length) await previewMany(items); else alert('進化前・進化後のポケモンがいません');
          } else {
            var cv = kind === 'g' ? await publicGraph(cfg) : kind === 'b' ? await publicImage1920(cfg) : await publicImage(cfg);
            busy(false);
            var tail = kind === 'g' ? '_グラフ_1920x1440' : kind === 'b' ? '_1920x1440' : '';
            var base = cfg.head ? cfg.head().file : cfg.title;
            await preview(cv, 'GOナビ_' + base.replace(/\s+/g, '') + fileTags(cfg.tags) + '_' + stamp().slice(0, 8) + tail + '.png');
          }
        } catch (e) { busy(false); console.warn('snap', e); alert('画像を作れませんでした。このブラウザでは対応していない可能性があります'); }
        btns.forEach(function (x) { x.disabled = false; });
      };
      btns.forEach(function (x) { x.onclick = function () { run(x.getAttribute('data-run')); }; });
      if (cfg.graph) setupListGraph(cfg, target);
    })();
  }

  // ---------------------------------------------------------------- 一覧の下のグラフ（2026-11-17タダシさん指示）
  // ランキングのツールすべてで、順位の一覧のすぐ下に上位10件の棒グラフ（タイプ別火力ランキングと同じ形）を画面に出す。
  // 中身は「📊 グラフ画像」と同じ publicGraph（名前と値は画面の一覧から読む＝一覧と必ず同じ）。
  // 一般の人も「📷 画像を保存」で保存できる。枠は 4:3 で先に場所を取る（描き終わってから下の中身が動かないように）
  function setupListGraph(cfg, target) {
    if (document.querySelector('.snapgraph')) return;
    var box = document.createElement('div');
    box.className = 'snapgraph'; box.setAttribute('data-snap-skip', '');
    box.innerHTML = '<div class="sgcv"></div><div class="snapbar"><button type="button" class="snapbtn" data-run="lg">📷 画像を保存</button></div>';
    target.parentNode.insertBefore(box, target.nextSibling);
    var holder = box.querySelector('.sgcv'), sbtn = box.querySelector('button'), sig = '', timer = 0, busyDraw = false;
    var rowSig = function () {
      return Array.prototype.slice.call(target.querySelectorAll(cfg.rows), 0, GRAPH_N).map(function (r) {
        return (r.textContent || '').replace(/\s+/g, ' ');
      }).join('|') + '#' + Array.prototype.map.call(document.querySelectorAll(cfg.tags || '_'), function (x) { return x.textContent; }).join(',');
    };
    var draw = async function () {
      timer = 0;
      var n = target.querySelectorAll(cfg.rows).length;
      var q = cfg.search ? document.querySelector(cfg.search) : null;
      var searching = !!(q && q.value.trim());
      box.hidden = !n || target.offsetParent === null || searching;
      if (box.hidden) return;
      var s2 = rowSig() + (isDev() ? 'D' : '');
      if (s2 === sig || busyDraw) return;
      busyDraw = true;
      try {
        var cv = await publicGraph(cfg);
        holder.innerHTML = ''; holder.appendChild(cv); sig = s2;
      } catch (e) { /* 行がまだそろっていない */ }
      busyDraw = false;
      if (rowSig() + (isDev() ? 'D' : '') !== sig) later();
    };
    var later = function () { if (!timer) timer = setTimeout(draw, 350); };
    var sq = cfg.search ? document.querySelector(cfg.search) : null;
    if (sq) sq.addEventListener('input', later);
    new MutationObserver(later).observe(target, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    setInterval(later, 2000);
    later();
    sbtn.onclick = async function () {
      if (sbtn.disabled) return;
      sbtn.disabled = true; busy(true);
      try {
        var cv = await publicGraph(cfg); busy(false);
        var base = cfg.head ? cfg.head().file : cfg.title;
        await preview(cv, 'GOナビ_' + base.replace(/\s+/g, '') + fileTags(cfg.tags) + '_' + stamp().slice(0, 8) + '_グラフ.png');
      } catch (e) { busy(false); console.warn('snap', e); alert('画像を作れませんでした。このブラウザでは対応していない可能性があります'); }
      sbtn.disabled = false;
    };
  }

  // ---------------------------------------------------------------- 開発者: 狭い画面の上位N位（2026-09-13タダシさん指示）
  // パソコンのブラウザを最小まで縮めた幅(500px)の見た目で、上位3/5/8/10位の行だけを、行の外は透明にして保存する。
  // マックスバトルだけは行の中の文字が多いので少し広い幅(640px)。
  // vw＝そろえる画面の幅（@media はこの幅で判定させる） / w＝その画面幅での一覧の幅（実測・2026-09-13）
  var NARROW = {
    '/dps/': { target: '#rankList', rows: '.rank-row', drop: '.more', vw: 500, w: 448, padR: '12px', title: 'レイド火力ランキング' },
    '/type-dps/': { target: '#rankList', rows: '.rank-row', vw: 500, w: 446, padR: '12px', title: 'タイプ別火力ランキング' },
    '/gym-attack/': { target: '#ranklist', rows: '.card', vw: 500, w: 468, title: 'ジム挑戦オススメ' },
    '/gym-defense/': { target: '#list', rows: '.row', vw: 500, w: 468, title: 'ジム防衛オススメ' },
    '/max-battle/': { target: '#list', rows: '.row', vw: 640, w: 608, title: 'マックスバトル対策' }
  };
  var NARROW_N = [3, 5, 8, 10];
  // 4位以下（枠の無い行）に付ける枠。角の丸み・行の間隔・左の余白は1〜3位の枠と同じ、線はページの罫線の色
  //（2026-09-13タダシさん指示「画像保存時のみ各順位独立したフレームに」）
  var NARROW_FRAME = { 'border': '1px solid var(--line)', 'border-radius': '12px', 'margin': '3px 0',
                       'padding-left': '12px', 'overflow': 'hidden', 'position': 'relative' };
  // 透明な周りを切り落とす（m＝残す余白。枠の影が切れないように少しだけ残す）
  function trimAlpha(src, m) {
    var W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data;
    var x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (var y = 0; y < H; y++) {
      for (var x = 0, b = y * W * 4; x < W; x++) {
        if (d[b + x * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
      }
    }
    if (x1 < 0) return src;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W - 1, x1 + m); y1 = Math.min(H - 1, y1 + m);
    var cv = document.createElement('canvas'); cv.width = x1 - x0 + 1; cv.height = y1 - y0 + 1;
    cv.getContext('2d').drawImage(src, -x0, -y0);
    cv.__rounded = true; // 行の外は透明なので、仕上げの角丸で枠の角を削らない
    return cv;
  }
  // 行の中の背景＝画面でその行の後ろに見えている色（一覧を包むパネル）。パネルが半透明なら下にページの地の色を敷く
  function rowFill(el) {
    var layers = [];
    for (var a = el; a && a !== document.documentElement; a = a.parentElement) {
      var cs = getComputedStyle(a);
      if (cs.backgroundImage !== 'none') layers.push(cs.backgroundImage);
      if (!isClear(cs.backgroundColor)) {
        layers.push('linear-gradient(' + cs.backgroundColor + ',' + cs.backgroundColor + ')');
        if (!/rgba\(.*,\s*0?\.\d+\)$/.test(cs.backgroundColor)) break; // 不透明な色に届いたらそこまで
      }
    }
    var light = /\blight\b/.test(document.documentElement.className);
    layers.push(light ? 'linear-gradient(#f3f6ff,#f3f6ff)' : 'linear-gradient(#0b1023,#0b1023)');
    return layers.join(',');
  }
  async function narrowImage(cfg, n) {
    var el = document.querySelector(cfg.target);
    if (!el) throw new Error('target');
    var P = Math.round((cfg.vw - cfg.w) / 2); // 左右の余白込みで vw になる＝その画面幅の見た目で組まれる
    var res = await renderEl(el, { width: cfg.w, mode: 'native', rootCls: document.documentElement.className,
                                   bodyCls: document.body.className.replace(/\bbfull\b/, ''), bg: false, pad: P,
                                   rows: cfg.rows, limit: n, drop: cfg.drop, fill: rowFill(el), frame: NARROW_FRAME, padR: cfg.padR, scale: 3 });
    return trimAlpha(res.canvas, Math.round(4 * res.s));
  }
  function setupNarrow() {
    var cfg = NARROW[PATH]; if (!cfg) return;
    var tries = 0;
    (function place() {
      var target = document.querySelector(cfg.target);
      if (!target) { if (tries++ < 40) setTimeout(place, 250); return; }
      if (document.querySelector('.snapnar')) return;
      var bar = document.createElement('div');
      bar.className = 'snapnar'; bar.hidden = true;
      bar.innerHTML = '<span class="snapnlab" title="画面幅' + cfg.vw + 'pxの見た目で、行の外を透明にして保存します（開発者だけ）">狭い画面</span>' +
        NARROW_N.map(function (n) { return '<button type="button" class="snapbtn nar" data-n="' + n + '">' + (n === 3 ? '1〜3位' : '〜' + n + '位') + '</button>'; }).join('');
      target.parentNode.insertBefore(bar, target);
      var btns = bar.querySelectorAll('button');
      var sync = function () {
        var n = target.querySelectorAll(cfg.rows).length;
        bar.hidden = !isDev() || !n || target.offsetParent === null;
      };
      sync();
      new MutationObserver(sync).observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
      setInterval(sync, 1500);
      bar.addEventListener('click', async function (e) {
        var b = e.target.closest('button'); if (!b || b.disabled) return;
        var n = +b.getAttribute('data-n');
        btns.forEach(function (x) { x.disabled = true; }); busy(true);
        try {
          var cv = await narrowImage(cfg, n);
          busy(false);
          await preview(cv, 'GOナビ_' + cfg.title + '_上位' + n + '_' + cfg.vw + 'px_' + stamp() + '.png');
        } catch (err) { busy(false); console.warn('snap', err); alert('画像を作れませんでした'); }
        btns.forEach(function (x) { x.disabled = false; });
      });
    })();
  }

  // ---------------------------------------------------------------- 開発者の撮影モード
  var pick = { on: false, el: null, locked: false, stack: [], bg: 'clear' };   // 既定は枠の外を透明(2026-09-17タダシさん指示)
  var fab, hi, bar;
  function ui() {
    if (fab) return;
    fab = document.createElement('button'); fab.type = 'button'; fab.id = 'snapfab'; fab.className = 'snapui';
    fab.title = '撮影モード（開発者だけ）: 画面のどこでも画像にして保存'; fab.textContent = '📷';
    fab.onclick = function (e) { e.stopPropagation(); pick.on ? stopPick() : startPick(); };
    document.body.appendChild(fab);
  }
  function startPick() {
    pick.on = true; pick.el = null; pick.locked = false; pick.stack = [];
    fab.classList.add('on');
    hi = document.createElement('div'); hi.className = 'snaphi snapui'; document.body.appendChild(hi);
    bar = document.createElement('div'); bar.className = 'snaptool snapui';
    bar.innerHTML = '<span class="snapdesc">撮りたい所をタップ</span>' +
      '<button type="button" data-a="up" title="ひと回り外側">▲外側</button>' +
      '<button type="button" data-a="down" title="ひと回り内側">▼内側</button>' +
      '<button type="button" data-a="bg">背景透明</button>' +
      '<button type="button" data-a="save" class="go">保存</button>' +
      '<button type="button" data-a="s1920" class="go" title="選んだ部分を1920×1440の中央に大きく置いて保存">1920×1440</button>' +
      '<button type="button" data-a="x">✕</button>';
    document.body.appendChild(bar);
    bar.addEventListener('click', onTool);
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', drawHi, true);
    window.addEventListener('resize', drawHi);
    syncTool();
  }
  function stopPick() {
    pick.on = false; fab.classList.remove('on');
    if (hi) hi.remove(); if (bar) bar.remove(); hi = bar = null;
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('scroll', drawHi, true);
    window.removeEventListener('resize', drawHi);
  }
  function isUI(n) { return n && n.closest && n.closest('.snapui,#snapui'); }
  function pickable(n) {
    while (n && n !== document.body && n !== document.documentElement) {
      if (n.nodeType === 1 && !isUI(n)) {
        var r = n.getBoundingClientRect();
        if (r.width >= 40 && r.height >= 22) return n;
      }
      n = n.parentElement;
    }
    return null;
  }
  function drawHi() {
    if (!hi) return;
    if (!pick.el) { hi.style.display = 'none'; return; }
    var r = pick.el.getBoundingClientRect();
    hi.style.display = 'block';
    hi.style.left = r.left + 'px'; hi.style.top = r.top + 'px'; hi.style.width = r.width + 'px'; hi.style.height = r.height + 'px';
    hi.classList.toggle('locked', pick.locked);
  }
  function syncTool() {
    if (!bar) return;
    var d = bar.querySelector('.snapdesc');
    if (pick.el) {
      var r = pick.el.getBoundingClientRect();
      var nm = pick.el.tagName.toLowerCase() + (pick.el.id ? '#' + pick.el.id : '') +
        (pick.el.classList.length ? '.' + Array.prototype.slice.call(pick.el.classList, 0, 2).join('.') : '');
      d.textContent = (pick.locked ? '選択中 ' : '') + nm + '  ' + Math.round(r.width) + '×' + Math.round(r.height);
    } else d.textContent = '撮りたい所をタップ';
    bar.querySelector('[data-a="bg"]').textContent = pick.bg === 'page' ? '背景あり' : '背景透明';
    bar.querySelector('[data-a="save"]').disabled = !pick.el;
    bar.querySelector('[data-a="s1920"]').disabled = !pick.el;
  }
  function onMove(e) {
    if (pick.locked || isUI(e.target)) return;
    var n = pickable(e.target); if (n !== pick.el) { pick.el = n; pick.stack = []; drawHi(); syncTool(); }
  }
  function onClick(e) {
    if (isUI(e.target)) return;
    e.preventDefault(); e.stopPropagation();
    var n = pickable(e.target);
    if (!n) return;
    pick.el = n; pick.locked = true; pick.stack = []; drawHi(); syncTool();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); stopPick(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); act('up'); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); act('down'); }
    else if (e.key === 'Enter' && pick.el) { e.preventDefault(); act('save'); }
  }
  function onTool(e) {
    var b = e.target.closest('button'); if (!b) return;
    e.stopPropagation(); act(b.getAttribute('data-a'));
  }
  async function act(a) {
    if (a === 'x') { stopPick(); return; }
    if (a === 'bg') { pick.bg = pick.bg === 'page' ? 'clear' : 'page'; syncTool(); return; }
    if (a === 'up' && pick.el) {
      var p = pick.el.parentElement;
      if (p && p !== document.body && p !== document.documentElement) { pick.stack.push(pick.el); pick.el = p; pick.locked = true; }
    }
    if (a === 'down' && pick.stack.length) { pick.el = pick.stack.pop(); pick.locked = true; }
    if ((a === 'save' || a === 's1920') && pick.el) {
      hi.style.display = 'none'; bar.style.visibility = 'hidden';
      await devSave(pick.el, a === 's1920', pick.bg === 'page');
      if (bar) bar.style.visibility = '';
    }
    drawHi(); syncTool();
  }

  // ---------------------------------------------------------------- 開発者: 枠ごとの保存ボタン（2026-09-12タダシさん指示「図鑑とか、あらゆる所に」）
  // 撮影モード(📷→タップ)とは別に、画面の主な枠の右上に「📷 画像を保存」「1920×1440」を直接出す。
  // ページごとにクラス名がばらばらなので名前で指定せず、「角が丸く、枠線・影・背景のどれかがあり、画面幅の半分以上ある、
  // いちばん外側の箱」を枠とみなす（一覧の1行1行のように枠の中にある箱には付けない）。
  // ボタンは枠の中に入れず、枠の上辺にまたがる位置に浮かせる（中身に重ねない・overflow:hidden の枠でも切れない）
  var devLayer = null, devMap = [];
  function isFrame(cs) {
    if ((parseFloat(cs.borderTopLeftRadius) || 0) < 8) return false;
    var bw = parseFloat(cs.borderTopWidth) || 0;
    return (bw > 0 && cs.borderTopStyle !== 'none') || cs.boxShadow !== 'none' || cs.backgroundImage !== 'none' ||
      !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
  }
  function findFrames() {
    if (PUB[PATH] && PUB[PATH].devFrames === false) return [];
    var out = [], minW = Math.min(280, document.documentElement.clientWidth * 0.5);
    // ランキングの一覧（一般向けの保存ボタンを付けている一覧）は、一覧全体を1つの枠にする。
    // 一覧を包む枠が無いページ（ジム防衛・ジム挑戦・マックスバトル）で、1行ずつにボタンが50個並んだため（2026-09-12）
    var pubT = PUB[PATH] ? document.querySelector(PUB[PATH].target) : null;
    var ovOut = null, ovNone = false;   // 固定の覆い（ウィンドウ）が開いているあいだは、その中の枠だけに付ける（後ろに隠れた枠のボタンが覆いの上に透けて出ないように）
    (function walk(n) {
      for (var c = n.firstElementChild; c; c = c.nextElementSibling) {
        if (c.id === 'snapdevlayer' || isUI(c) || /^(SCRIPT|STYLE|HEADER|NAV|NOSCRIPT|TEMPLATE|svg)$/.test(c.tagName)) continue;
        var cs = getComputedStyle(c);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        var r = c.getBoundingClientRect();
        // 固定表示は枠にしない（HUD・帯など）。ただし画面をほぼ覆う固定の覆い＝ウィンドウの幕（図鑑のわざ詳細 .mvov 等）は、
        // その中の枠（わざ詳細ウィンドウ）にボタンを付けたいので中を見に行く（2026-09-16タダシさん指示「図鑑のわざ性能ウィンドウも保存できるように」）
        if (cs.position === 'fixed') {
          var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
          if (r.width >= vw * 0.9 && r.height >= vh * 0.9) {
            // data-snap-nodev＝ページが自前の保存ボタンを持つ覆い（わざ図鑑の性能ウィンドウ）。中の枠には付けず、後ろの枠のボタンも隠す
            if (c.hasAttribute('data-snap-nodev')) { ovOut = ovOut || []; ovNone = true; continue; }
            var keep = out; out = ovOut = ovOut || []; walk(c); out = keep;
          }
          continue;
        }
        // data-snap-nodev＝ページが自前の開発者用保存ボタンを持つ枠（図鑑のわざ性能＝ジム・レイド／トレーナーバトルを別々に保存・2026-09-27）
        if (c.hasAttribute('data-snap-nodev')) continue;
        if (c === pubT) { if (r.height >= 40 && c.children.length) out.push(c); continue; }
        if (r.width < minW || r.height < 40) continue;
        if (r.height >= 70 && isFrame(cs)) {
          out.push(c);
          // data-snap-frame＝外側の枠の中にあっても、その部分だけを保存するボタンを付ける（個体値チェッカーのTOP10の表・2026-09-17）
          c.querySelectorAll('[data-snap-frame]').forEach(function (m) {
            var mr = m.getBoundingClientRect();
            if (mr.width >= minW && mr.height >= 40 && m.offsetParent !== null) out.push(m);
          });
          continue;
        }
        walk(c);
      }
    })(document.body);
    return ovOut && (ovOut.length || ovNone) ? ovOut : out;
  }
  function renderDev() {
    if (!isDev() || pick.on || document.querySelector('.bfull') || document.querySelector('.snapov')) {
      if (devLayer) devLayer.hidden = true;
      return;
    }
    if (!devLayer) {
      devLayer = document.createElement('div'); devLayer.id = 'snapdevlayer'; devLayer.className = 'snapui';
      devLayer.addEventListener('click', onDevBtn);
      document.body.appendChild(devLayer);
    }
    devLayer.hidden = false;
    var fr = findFrames();
    while (devLayer.children.length < fr.length) {
      var g = document.createElement('div'); g.className = 'snapdev';
      g.innerHTML = '<button type="button" data-k="n" title="この枠を画像にして保存（ロゴなし）">📷 画像を保存</button>' +
        '<button type="button" data-k="b" title="この枠を1920×1440の中央に大きく置いて保存">1920×1440</button>';
      devLayer.appendChild(g);
    }
    while (devLayer.children.length > fr.length) devLayer.lastChild.remove();
    devMap = fr;
    placeDev();
  }
  // ボタンの置き直しだけ（枠の探し直しはしない）。固定の覆いの中（図鑑のわざ詳細）は覆いの中だけがスクロールするので、
  // 文書の座標で置いたボタンが枠から離れる。スクロールのたびに位置だけそろえ直す
  function placeDev() {
    if (!devLayer || devLayer.hidden) return;
    var sx = window.scrollX, sy = window.scrollY;
    devMap.forEach(function (el, i) {
      var g = devLayer.children[i], r = el.getBoundingClientRect();
      if (!g) return;
      g.setAttribute('data-i', i);
      // 1920×1440は、中身を横長に組み直せる枠(data-snap-bigw)だけ。ほかは透明な余白が増えるだけなので出さない(2026-09-17タダシさん指示)
      var bb = g.querySelector('[data-k="b"]'); if (bb) bb.hidden = !el.hasAttribute('data-snap-bigw');
      g.style.left = Math.max(4, r.right + sx - g.offsetWidth - 14) + 'px';
      g.style.top = Math.max(0, r.top + sy - 13) + 'px';
    });
  }
  async function onDevBtn(e) {
    var b = e.target.closest('button'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var el = devMap[+b.parentNode.getAttribute('data-i')];
    // ⚠ ボタンが古い枠を指したままのことがある（図鑑はポケモンを選ぶ前の案内の枠が同じ場所にあり、選ぶと消える）。
    //   押した瞬間にまだ画面にあるかを確かめ、消えていたら置き直すだけにする（間違った枠を撮らない・2026-09-12実際に踏んだ）
    var r0 = el && el.isConnected ? el.getBoundingClientRect() : null;
    if (!r0 || r0.width < 1 || r0.height < 1) { renderDev(); return; }
    if (b.disabled) return;
    devLayer.hidden = true;
    await devSave(el, b.getAttribute('data-k') === 'b', false);   // 枠ボタンは枠の外を透明にする
    renderDev();
  }
  // 開発者の保存（枠のボタン・撮影モード共通）。画面の見た目どおり・ロゴなし。withBg＝枠の外にページの背景を敷くか
  async function devSave(el, big, withBg, extra) {
    busy(true);
    try {
      var r = el.getBoundingClientRect();
      // data-snap-bigw＝1920×1440のときだけ、その幅の横長の配置で描く（.snapbig・枠いっぱいに収める）
      var bigW = big && +el.getAttribute('data-snap-bigw');
      var rw = bigW || r.width;
      // 1920×1440は拡大して置くので、ぼやけないよう細かく描いておく。背景はあとで全面に敷くので、ここでは透明で描く
      var scl = big ? (bigW ? 2 : Math.min(4, Math.max(2, Math.ceil(Math.min(1800 / (r.width + 20), 1320 / (r.height + 20)))))) : 2;
      var res = await renderEl(el, { width: rw, big: !!bigW, mode: 'window', rootCls: document.documentElement.className,
                                     bodyCls: document.body.className.replace(/\bbfull\b/, ''), bg: big ? false : withBg,
                                     pad: !big && withBg ? 16 : 10, scale: scl,
                                     // 外側の枠の中にある枠(data-snap-frame)は地が半透明なので、画面で透けて見えている色を下に敷く
                                     under: el.hasAttribute('data-snap-frame') ? rowFill(el) : null,
                                     strip: extra && extra.strip });
      var outCv = big ? await fit1920(res, withBg, bigW ? 24 : 60) : res.canvas;
      busy(false);
      var h1 = txt('header h1') || document.title.split('｜')[0];
      await preview(outCv, h1.replace(/\s+/g, '') + (extra && extra.name ? '_' + extra.name : '') + '_' + stamp() + (big ? '_1920x1440' : '') + '.png');
    } catch (e) { busy(false); console.warn('snap', e); alert('画像を作れませんでした'); }
  }

  // ---------------------------------------------------------------- 見た目
  var css = document.createElement('style'); css.id = 'snapui-css';
  css.textContent =
    '.snapbar{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin:6px 0 8px}' +
    '.snapgraph{margin:14px 0 6px}.snapgraph .sgcv{aspect-ratio:4/3;width:100%;border-radius:14px;overflow:hidden;background:#0b1023}' +
    '.snapgraph .sgcv canvas{display:block;width:100%;height:100%}' +
    '.snapbtn.alt{color:#e8eeff;background:linear-gradient(160deg,#5566a3 0%,#34427a 55%,#232d57 100%);' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 2px 0 rgba(0,0,0,.35)}' +
    '.snapbtn.gr{color:#04232b;background:linear-gradient(160deg,#b9f6ff 0%,#43e0ff 55%,#0fa8c4 100%);' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 2px 0 rgba(0,0,0,.35)}' +
    '.snapbar.inl{display:inline-flex;margin:0 0 0 auto}' +
    '.snapnar{display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:6px;margin:2px 0 8px}' +
    '.snapnar[hidden]{display:none!important}' +
    '.snapnlab{font:800 11px/1 ' + JP + ';color:#9fb2e6;margin-right:2px}' +
    '.snapbtn.nar{padding:6px 11px;color:#e8eeff;background:linear-gradient(160deg,#6f5bd6 0%,#4a3aa8 55%,#2f2477 100%);' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 2px 0 rgba(0,0,0,.35)}' +
    '.snapbar[hidden]{display:none!important}' +
    '.snapbtn{font:inherit;font-size:.78rem;font-weight:800;cursor:pointer;border:0;border-radius:999px;padding:6px 14px;' +
      'color:#241800;background:linear-gradient(160deg,#ffe9a3 0%,#ffc83d 55%,#e0a200 100%);' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 2px 0 rgba(0,0,0,.35);transition:transform .15s}' +
    '.snapbtn:hover{transform:translateY(-1px)}.snapbtn:disabled{opacity:.6;cursor:wait}' +
    '#snapbusy{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483600;padding:9px 18px;border-radius:999px;' +
      'background:rgba(10,16,34,.94);color:#fff;font:700 13px/1.2 ' + JP + ';box-shadow:0 6px 20px rgba(0,0,0,.4)}' +
    '.snapov{position:fixed;inset:0;z-index:2147483500;background:rgba(4,8,20,.72);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.snapbox{max-width:min(94vw,820px);max-height:92vh;display:flex;flex-direction:column;gap:10px;align-items:center}' +
    // 見本の下地は明るい市松模様(透明の部分がひと目で分かるように。暗い色だと背景付きに見えた・2026-09-17)
    '.snapimg{overflow:auto;max-height:74vh;border-radius:14px;background:repeating-conic-gradient(#c9ced9 0% 25%,#eef0f4 0% 50%) 0 0/20px 20px}' +
    '.snapimg img{display:block;max-width:min(92vw,800px);height:auto}' +
    '.snaphint{margin:0;color:#b8c3e6;font:600 12px/1.4 ' + JP + '}' +
    '.snapbtns{display:flex;gap:10px}' +
    '.snapbtns button{font:800 14px/1 ' + JP + ';border:0;border-radius:999px;padding:11px 22px;cursor:pointer}' +
    '.snapgo{color:#241800;background:linear-gradient(160deg,#ffe9a3,#ffc83d 55%,#e0a200)}' +
    '.snapno{color:#dfe6ff;background:#26304f}' +
    '.snapbox.many{max-width:min(96vw,1100px);width:100%}' +
    '.snapgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;overflow:auto;max-height:78vh;width:100%;' +
      'padding:10px;border-radius:14px;background:repeating-conic-gradient(#c9ced9 0% 25%,#eef0f4 0% 50%) 0 0/20px 20px}' +
    '.snapgrid figure{margin:0;display:flex;flex-direction:column;gap:6px;align-items:center}' +
    '.snapgrid img{width:100%;height:auto;display:block}' +
    '.snapgrid figcaption{font:700 12px/1.3 ' + JP + ';color:#1a2342;text-align:center}' +
    '.snapgrid .snapgo{padding:5px 16px;font-size:.78rem}' +
    '#snapfab{position:fixed;left:12px;bottom:12px;z-index:2147483400;width:46px;height:46px;border-radius:50%;border:1px solid rgba(160,190,255,.4);' +
      'background:rgba(12,18,40,.88);font-size:22px;line-height:1;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.45)}' +
    '#snapfab.on{background:#ffc83d;border-color:#ffe9a3}' +
    '.snaphi{position:fixed;z-index:2147483300;pointer-events:none;border:2px dashed #5ee7ff;background:rgba(94,231,255,.10);border-radius:6px}' +
    '.snaphi.locked{border-style:solid;border-color:#ffc83d;background:rgba(255,200,61,.10)}' +
    '.snaptool{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147483450;display:flex;flex-wrap:wrap;gap:6px;align-items:center;' +
      'max-width:calc(100vw - 20px);padding:8px 10px;border-radius:14px;background:rgba(10,16,34,.95);border:1px solid rgba(160,190,255,.3);' +
      'box-shadow:0 8px 24px rgba(0,0,0,.45);font:700 12px/1.2 ' + JP + ';color:#dfe6ff}' +
    '.snapdesc{max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#9fb2e6;margin-right:4px}' +
    '.snaptool button{font:800 12px/1 ' + JP + ';border:0;border-radius:999px;padding:8px 12px;cursor:pointer;color:#e6ecff;background:#26304f}' +
    '.snaptool button.go{color:#241800;background:linear-gradient(160deg,#ffe9a3,#ffc83d 55%,#e0a200)}' +
    '.snaptool button:disabled{opacity:.45;cursor:default}' +
    '#snapdevlayer{position:absolute;left:0;top:0;width:0;height:0;z-index:2147483200}' +
    '#snapdevlayer[hidden]{display:none!important}' +
    '.snapdev{position:absolute;display:flex;gap:4px;white-space:nowrap}' +
    '.snapdev button{font:800 11px/1 ' + JP + ';border:0;border-radius:999px;padding:6px 10px;cursor:pointer;' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 2px 8px rgba(0,0,0,.45)}' +
    '.snapdev button[data-k="n"]{color:#241800;background:linear-gradient(160deg,#ffe9a3,#ffc83d 55%,#e0a200)}' +
    '.snapdev button[data-k="b"]{color:#e8eeff;background:linear-gradient(160deg,#5566a3,#34427a 55%,#232d57)}' +
    '.snapdev button[hidden],.snapbtn[hidden]{display:none!important}';
  document.head.appendChild(css);

  function boot() {
    setupPublic();
    setupNarrow();
    var sync = function () { if (isDev()) ui(); else if (fab) { if (pick.on) stopPick(); fab.remove(); fab = null; } };
    sync();
    setInterval(sync, 2000);
    // 枠ごとの保存ボタンは、画面が描き変わるたびに置き直す（図鑑はポケモンを選んでから枠ができるため）
    renderDev();
    setInterval(renderDev, 1000);
    window.addEventListener('resize', renderDev);
    // 固定の覆いの中がスクロールしたときは、ボタンの位置だけ次の描画でそろえ直す（capture で覆いのスクロールも拾う）
    var devRaf = null;
    document.addEventListener('scroll', function () {
      if (devRaf || !devLayer || devLayer.hidden) return;
      devRaf = requestAnimationFrame(function () { devRaf = null; placeDev(); });
    }, true);
    // 画面の中身が変わったら少し待って置き直す（1秒ごとの見直しだけだと、消えた枠を指したままの時間ができる）
    var devTimer = null;
    new MutationObserver(function (ms) {
      if (!isDev() || devTimer) return;
      for (var i = 0; i < ms.length; i++) {
        var t = ms[i].target, e = t.nodeType === 1 ? t : t.parentElement;
        if (e && (e.id === 'snapdevlayer' || isUI(e))) continue;
        devTimer = setTimeout(function () { devTimer = null; renderDev(); }, 150);
        return;
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.GonaviSnap = { renderEl: renderEl, publicImage: publicImage, publicImage1920: publicImage1920, publicGraph: publicGraph,
                        fit1920: fit1920, PUB: PUB, narrowImage: narrowImage, NARROW: NARROW,
                        // ページが自前で画像を組み立てるとき用（わざ図鑑の性能カード・2026-09-16）
                        preview: preview, previewMany: previewMany, busy: busy, stamp: stamp, isDev: isDev, devGrade: devGrade,
                        devSave: devSave };
})();
