// 「🏠 ツール一覧」ボタン（全ツール共通・2026-09-01）
//
// どのツールからでも1タップでトップページ（ツール一覧）へ戻れるようにする。
// ボタンはテーマスイッチ(#themesw)の先頭に差し込むので、ページ側のHTMLに追加する要素は無い。
// 必ず theme.js（#themesw を innerHTML で書き換える）と explain.js の「後」に読み込むこと。
// explain.js より後に読むと、この🏠が並びのいちばん左に来る（読む順: 🏠 → 📖 → テーマ）。
//
// トップページそのものでは出さない（自分自身へのリンクになるため）。
// 見た目は home.css に閉じてあるので、どのツールに置いても同じになる。
//
// 「↻ 更新」ボタン（2026-09-08タダシさん報告）: ホーム画面に追加したアイコンから開くと、アドレスバーも
// 更新ボタンも無く、下に引っ張っても更新されない（iPhone）。そのときだけ右上に「↻」を出して、
// 押したら最新の内容を読み込み直す（Service Workerの更新も先に頼む）。ふつうのブラウザでは出さない。
// **開発者の端末だけ**（一度 ?dev=1 を開いた端末・?dev=0 で解除）。使う人には出さない。
(function () {
  var path = location.pathname.replace(/index\.html$/, '');
  var isTop = (path === '/' || path === '');   // トップページでは🏠は出さない(自分自身へのリンクになる)
  var standalone = false, dev = false;
  try {
    // ⚠ 開発者の端末だけに出す(2026-09-08タダシさん判断: 使う人には意味が薄く、模擬戦の途中で押すと消える)。
    //   一度 ?dev=1 を開いた端末に印(site_dev)を残す。印は住所からすぐ消す(共有で広がらないように)
    // ⚠ location.search だけを見ない(feedback.js と同じ落とし穴): GBL系は自分で住所を書き直すツールで、
    //   その処理がこのスクリプトより先に走ると dev=1 が消えている。「最初に開いた住所」も見る
    var q = new URLSearchParams(location.search);
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var q0 = nav && nav.name ? new URL(nav.name).searchParams : q;
    var devQ = q.get('dev') || q0.get('dev');
    // ⚠ 開発者モードは「?dev=1 で開いたタブ」だけ(2026-09-13タダシさん報告「通常のURLで開いたタブにも赤い丸が付く」)。
    //   印を端末(localStorage)だけに持つと、同じブラウザのタブが全部開発者扱いになり、ふつうの見え方を確かめられない。
    //   ブラウザではタブごとの印(sessionStorage・そのタブ内の移動と再読み込みでは残る)で判定し、
    //   ホーム画面のアプリだけは端末の印(site_dev)で判定する(アプリは開き直すとタブの印が消えるため)
    if (devQ === '1') { localStorage.setItem('site_dev', '1'); sessionStorage.setItem('site_dev_tab', '1'); }
    if (devQ === '0') { localStorage.removeItem('site_dev'); sessionStorage.removeItem('site_dev_tab'); }
    if (q.get('dev') != null) { q.delete('dev');
      var u = location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash;
      history.replaceState(null, '', u); }
    standalone = (navigator.standalone === true) ||
      (window.matchMedia && ['standalone', 'fullscreen', 'minimal-ui'].some(function (m) {
        return window.matchMedia('(display-mode: ' + m + ')').matches; }));
  } catch (e) {}
  // 開発者モードかどうかの判定はここ1か所(snap.js・タイプ別火力の透かしもこれを呼ぶ)
  function isDevNow() {
    try {
      return standalone ? localStorage.getItem('site_dev') === '1' : sessionStorage.getItem('site_dev_tab') === '1';
    } catch (e) { return false; }
  }
  window.GonaviDev = isDevNow;
  dev = isDevNow();

  // ⚠ iPhoneではホーム画面のアプリとSafariの保存領域が別なので、Safariで ?dev=1 を開いても印はアプリに届かない
  //   (2026-09-08タダシさん報告「そのURLで開いても出てこない」)。アプリの中から印を付けられるよう、
  //   **ページのタイトル(h1)を1.5秒長押し**で開発者モードをON/OFFする(小さな知らせを出す)
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'devtoast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1800);
  }
  // 開発者の端末ではタブのアイコンに赤い丸を付ける(2026-09-12タダシさん指示「タブの一覧で開発者用か見分けたい」)。
  // もとのアイコンを canvas に描いて右下に白ふちの赤い丸を重ね、link の href を差し替える(OFFでもとに戻す)
  var iconOrig = null;
  function devIcon() {
    try {
      var links = [].slice.call(document.querySelectorAll('link[rel~="icon"]'));
      if (!links.length) return;
      if (!iconOrig) iconOrig = links.map(function (l) { return { href: l.href, type: l.getAttribute('type') }; });
      var restore = function () {
        links.forEach(function (l, i) {
          l.href = iconOrig[i].href;
          if (iconOrig[i].type) l.setAttribute('type', iconOrig[i].type); else l.removeAttribute('type');
        });
      };
      if (!dev) { restore(); return; }
      var img = new Image();
      img.onload = function () {
        // 読み込み後の処理は外側の try の外で動くので、ここでも包む(別サイトの画像だと書き出しでエラーになるため)
        try {
          if (!dev) return;
          var S = 64, c = document.createElement('canvas'); c.width = c.height = S;
          var x = c.getContext('2d'); x.drawImage(img, 0, 0, S, S);
          x.beginPath(); x.arc(S - 15, S - 15, 13, 0, Math.PI * 2);
          x.fillStyle = '#ff2d2d'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#ffffff'; x.stroke();
          var url = c.toDataURL('image/png');
          links.forEach(function (l) { l.setAttribute('type', 'image/png'); l.href = url; });
        } catch (e) {}
      };
      img.src = iconOrig[0].href;
    } catch (e) {}
  }
  devIcon();
  // ホーム画面のアプリどうしでは、別の画面で開発者モードを入れた・切ったときもアイコンをすぐそろえる
  // (ブラウザのタブはタブごとの印なので、ほかのタブの切り替えには連動しない)
  window.addEventListener('storage', function (e) {
    if (e.key === 'site_dev' && standalone) { dev = isDevNow(); devIcon(); }
  });
  function setDev(on) {
    dev = !!on;
    try {
      if (standalone) { if (dev) localStorage.setItem('site_dev', '1'); else localStorage.removeItem('site_dev'); }
      else if (dev) sessionStorage.setItem('site_dev_tab', '1'); else sessionStorage.removeItem('site_dev_tab');
    } catch (e) {}
    devIcon();
    var b = document.getElementById('reloadBtn');
    if (!dev && b) b.remove();
    if (dev) build();
    b = document.getElementById('reloadBtn');
    // 出た場所が分かるように、右上のボタンを数秒光らせる(2026-09-08タダシさん報告「画面下にボタンが出た」＝この知らせを
    // ボタンだと思った。本物は右上)
    if (dev && b) { b.classList.add('hey'); setTimeout(function () { b.classList.remove('hey'); }, 4000); }
    toast(dev ? (b ? '開発者モード ON：右上に「↻ 更新」ボタンを出しました' : '開発者モード ON：ホーム画面のアプリで開くと右上に「↻ 更新」が出ます')
              : '開発者モード OFF');
  }
  function armLongPress() {
    var h = document.querySelector('header h1') || document.querySelector('h1');
    if (!h || h.dataset.devlp) return;
    h.dataset.devlp = '1';
    var timer = null, sx = 0, sy = 0;
    var clear = function () { if (timer) { clearTimeout(timer); timer = null; } };
    var start = function (x, y) { sx = x; sy = y; clear(); timer = setTimeout(function () { timer = null; setDev(!dev); }, 1500); };
    var moved = function (x, y) { if (Math.abs(x - sx) > 12 || Math.abs(y - sy) > 12) clear(); };
    // ⚠ iPhoneでは長押しが「コピー」の吹き出し(文字の選択)になって、pointercancel で計測が途中で切れていた
    //   (2026-09-08タダシさん報告)。選択と吹き出しを止め(selectstart/contextmenu・CSSのuser-select:none)、
    //   計測は touch イベントで持つ(pointercancel では切らない)
    var touch = ('ontouchstart' in window);
    if (touch) {
      h.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (t) start(t.clientX, t.clientY); }, { passive: true });
      h.addEventListener('touchmove', function (e) { var t = e.touches[0]; if (t) moved(t.clientX, t.clientY); }, { passive: true });
      ['touchend', 'touchcancel'].forEach(function (ev) { h.addEventListener(ev, clear); });
    } else {
      h.addEventListener('pointerdown', function (e) { start(e.clientX, e.clientY); });
      h.addEventListener('pointermove', function (e) { moved(e.clientX, e.clientY); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { h.addEventListener(ev, clear); });
    }
    // 長押しが効かない端末向け: **素早く7回タップ**でも切り替える(タップならコピーの吹き出しは出ない・2026-09-08)
    var taps = 0, tapAt = 0;
    h.addEventListener('click', function () {
      var now = Date.now();
      taps = (now - tapAt < 700) ? taps + 1 : 1; tapAt = now;
      if (taps >= 7) { taps = 0; setDev(!dev); }
    });
    h.addEventListener('selectstart', function (e) { e.preventDefault(); });   // 長押しで文字を選択させない
    h.addEventListener('contextmenu', function (e) { e.preventDefault(); });   // 長押しのメニュー(コピー)を出さない
  }
  // ---- ページのいちばん下の案内リンク(2026-09-10・公開に向けて) ----
  // 運営者情報・プライバシーポリシー・フィードバックの3つを、すべてのツールの最下部に出す。
  // トップページは自前のフッターに同じリンクを持つので出さない。管理用の /feedback/ にも出さない
  function footLinks() {
    if (isTop || /^\/feedback\//.test(path) || document.getElementById('sitefoot')) return;
    var n = document.createElement('nav');
    n.id = 'sitefoot'; n.className = 'sitefoot'; n.setAttribute('aria-label', 'サイトの案内');
    n.innerHTML = '<a href="/guide/">読み物</a><a href="/about/">運営者情報</a><a href="/privacy/">プライバシーポリシー</a><a href="/contact/">フィードバック</a><a href="/backup/">データの引っ越し</a>';
    document.body.appendChild(n);
  }
  function build() {
    footLinks();
    armLongPress();
    var box = document.getElementById('themesw');
    if (!box) return;
    if (dev && standalone && !document.getElementById('reloadBtn')) {
      box.insertAdjacentHTML('beforeend',
        '<button id="reloadBtn" class="reloadsw" type="button" ' +
        'title="最新の内容に更新します（ホーム画面から開いたときだけ出ます。更新が反映されるまで1〜2分かかることがあります）">' +
        '<i class="hi">↻</i><span class="ht">更新</span></button>');
      document.getElementById('reloadBtn').onclick = function () {
        var b = this; b.disabled = true; b.classList.add('busy');
        var go = function () { location.reload(); };
        try {
          if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
            navigator.serviceWorker.getRegistrations().then(function (rs) {
              return Promise.all(rs.map(function (r) { return r.update().catch(function () {}); }));
            }).then(go, go);
            setTimeout(go, 2500);   // 更新の確認に時間がかかっても待ちすぎない
            return;
          }
        } catch (e) {}
        go();
      };
    }
    if (isTop || document.getElementById('homeBtn')) return;
    box.insertAdjacentHTML('afterbegin',
      '<a id="homeBtn" class="homesw" href="/" ' +
      'title="このサイトのツール一覧（トップページ）へ移動します">' +
      '<i class="hi">🏠</i><span class="ht">ツール一覧</span></a>');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();

  // ---- compact のときは「使い方」を閉じる（2026-09-23・タダシさん決定） ----
  // 切り替えは pageheader.css の --gonavi-mode の1行（full＝開いたまま・compact＝閉じる）。
  // 閉じるのはページ自身の開閉ボタンを1回押す形にする（ページごとに開閉の作りがちがうため・状態の食い違いを作らない）。
  // ボタンの処理はページのスクリプトがあとから付けるので、付くまで少し待つ。閉じたら二度と触らない（利用者が開き直せる）
  // ⚠ 処理の付け方は onclick のページと addEventListener のページ（マックスバトル・ジム挑戦・ジム防衛・個体値チェッカー）がある。
  //   どちらでも効くように本当に押す（click）。処理がまだ付いていなければ何も起きず aria-expanded が true のまま＝押し直す。
  //   どのページの処理も aria-expanded を書き換えるので、閉じたかどうかはそれで見る
  // ---- compact のときは「使い方」を見出しごとに開く箱にする（2026-11-17・タダシさん決定の案4） ----
  // 切り替えは pageheader.css の --gonavi-mode の1行（full＝これまでどおり開いた文章・compact＝箱）。
  // ・タイトルの下の3文の紹介文（header .intro）は「使い方」のいちばん上の箱「このツールでわかること」へ移す
  // ・「使い方」の中は h4 の見出しごとに箱にして、最初は全部閉じる。見出しを押すと開く
  // ・文章は消さない（隠すのは display だけ）。「使い方」のボタン自体は開いたまま
  // ⚠ GBL・ロケット団・対戦記録は使い方の文章をあとから入れるので、h4 が入るまで少し待つ
  function helpAccordion() {
    var mode = '';
    try { mode = getComputedStyle(document.documentElement).getPropertyValue('--gonavi-mode').trim(); } catch (e) {}
    if (mode !== 'compact') return;
    var tries = 0;
    (function step() {
      var body = document.getElementById('helpbody');
      if (!body || !body.querySelector('h4')) { if (++tries < 80) setTimeout(step, 150); return; }
      if (body.getAttribute('data-acc') === '1') return;
      body.setAttribute('data-acc', '1');
      function sec(title, nodes, isH4) {
        var box = document.createElement('div'); box.className = 'hacc';
        var h = isH4 || document.createElement('h4');
        if (!isH4) h.textContent = title;
        h.classList.add('hacch'); h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0'); h.setAttribute('aria-expanded', 'false');
        var b = document.createElement('div'); b.className = 'haccb';
        nodes.forEach(function (n) { b.appendChild(n); });
        box.appendChild(h); box.appendChild(b);
        function tg() { var o = box.classList.toggle('open'); h.setAttribute('aria-expanded', o ? 'true' : 'false'); }
        h.addEventListener('click', tg);
        h.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tg(); } });
        return box;
      }
      var kids = [].slice.call(body.childNodes), out = [], lead = [], cur = null, curNodes = [];
      // --intro1-move が 1 なら、タイトルの下の1文（.intro1）も先頭へ移す（2026-12-09・header の外に出るので見える）
      var mv1 = '';
      try { mv1 = getComputedStyle(document.documentElement).getPropertyValue('--intro1-move').trim(); } catch (e) {}
      var intro1 = mv1 === '1' && document.querySelector('header .intro1');
      if (intro1) lead.push(intro1);
      var intro = document.querySelector('header .intro');
      if (intro) lead.push(intro);
      kids.forEach(function (n) {
        if (n.nodeType === 1 && n.tagName === 'H4') {
          if (cur) out.push(sec('', curNodes, cur));
          cur = n; curNodes = [];
        } else if (cur) curNodes.push(n);
        else if (n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim())) lead.push(n);
      });
      if (cur) out.push(sec('', curNodes, cur));
      // 最初の見出しが「このツールでわかること」「このツールでできること」などなら、紹介文はその箱の先頭へ（同じ見出しを2つ並べない）
      var first = out[0] && out[0].querySelector('.hacch');
      if (lead.length && first && /^この(ツール|図鑑|ページ)で(わかる|分かる|できる)こと/.test(first.textContent.trim())) {
        var fb = out[0].querySelector('.haccb');
        lead.slice().reverse().forEach(function (n) { fb.insertBefore(n, fb.firstChild); });
      } else if (lead.length) out.unshift(sec('このツールでわかること', lead));
      out.forEach(function (x) { body.appendChild(x); });
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', helpAccordion);
  else helpAccordion();

  // ==== 名前の検索欄の守り（全ツール共通・2026-09-10タダシさん報告で新設） ====
  // 候補をタップせずにキーボードの「✓」や「完了」で入力を終えると、入力欄には打った名前が残るのに
  // 枠の中身は前のポケモンのまま・候補の一覧も開いたまま、になっていた（iPhoneで実際に起きた。
  // 模擬戦でヘルガーと打ったのにキュウコンのわざのまま＝「新わざが反映されていない」と誤解された）。
  // 各ツールがそれぞれ持っている検索欄を1か所で守る。ページ側の追加は要らない（home.js を読むだけ）:
  //   ・候補を選ばずに入力を終えたら、名前が完全に一致する候補（無ければ候補が1つだけのとき）を選んだことにする
  //   ・どれとも決まらなければ、入力欄を入力前の名前に戻して候補を閉じる（入力欄と中身を食い違わせない）
  //   ・キーボードの改行キーでも候補を選べる（一致する候補、無ければいちばん上）
  //   ・パソコンで候補を押したとき入力欄のフォーカスを外さない（押した瞬間に一覧が消えるのを防ぐ）
  // 対象は「.sugg または .searchbox の中にある入力欄」と、その中の候補一覧（.sugg-list／#sugg／#suggest）。
  // ⚠ 新しく名前の検索欄を作るときも、この形（入れ物 .sugg・一覧 .sugg-list・候補は一覧の直下の要素で、
  //   選べないものは class="dup" か disabled）にそろえること。そろえれば自動でこの守りが効く
  (function suggGuard() {
    var BOX = '.sugg,.searchbox', LIST = '.sugg-list,#sugg,#suggest';
    // 一覧の直下の要素(＝候補1つ)。⚠ LIST + ' > *' と書くと最後の #suggest にしか効かない(カンマ区切りのため)。
    //   その書き方だと候補を押しても「選んだ」と分からず、入力欄を離れた瞬間に元の名前へ戻してしまう(実際に踏んだ)
    var ITEM = LIST.split(',').map(function (x) { return x + ' > *'; }).join(',');
    var cur = null;   // いま入力中の検索欄
    function boxOf(el) { return el && el.closest ? el.closest(BOX) : null; }
    function listOf(inp) { var b = boxOf(inp); return b ? b.querySelector(LIST) : null; }
    function isSearch(el) {
      // 数字の欄(CP・個体値など inputmode が numeric/decimal)は名前の欄ではないので守りの対象にしない
      return !!(el && el.tagName === 'INPUT' && /^(search|text)$/.test(el.type || 'text') &&
        !/^(numeric|decimal)$/.test(el.getAttribute('inputmode') || '') && listOf(el));
    }
    function shown(l) { return !!(l && l.children.length && getComputedStyle(l).display !== 'none'); }
    function items(l) {
      return [].filter.call(l.children, function (c) {
        return !c.classList.contains('dup') && !c.classList.contains('sep') && !c.disabled;
      });
    }
    function kata(s) { return (s || '').replace(/[ぁ-ゖ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }).replace(/\s+/g, ''); }
    function nameOf(c) {
      var n = c.querySelector('.srow') || c.firstElementChild || c;
      var x = n.cloneNode(true);
      [].forEach.call(x.querySelectorAll('i,small,.evtag,.unrel,.mvtag,.dupn,.bs'), function (e) { e.remove(); });
      return kata(x.textContent);
    }
    function match(inp, l, orFirst) {
      var it = items(l); if (!it.length) return null;
      var v = kata(inp.value).replace(/^シャドウ/, '');
      for (var i = 0; i < it.length; i++) if (nameOf(it[i]) === v) return it[i];
      return (orFirst || it.length === 1) ? it[0] : null;
    }
    // 入力を始めたときの状態を控える。**毎回取り直す**（同じ欄で続けて入力したとき、前回の「選んだ」を引きずらない）。
    // ただし抜けた直後(0.25秒以内)に戻ってきたとき(✕で消して打ち直す等)は、同じ入力の続きとして扱う
    // iPhoneの入力補助を止める(2026-09-11タダシさん報告「連絡先を自動入力」のバーが出る・変換や大文字化が勝手に入る)。
    // ページごとに書き忘れても効くよう、ここで全部の名前検索欄にそろえて付ける
    function quiet(inp) {
      if (inp._sgQuiet) return; inp._sgQuiet = true;
      inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocorrect', 'off');
      inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('spellcheck', 'false');
      if (!inp.getAttribute('enterkeyhint')) inp.setAttribute('enterkeyhint', 'done');
      // iPhoneは入力欄の説明文に「名前」があると、人の名前の欄だと判断して連絡先の自動入力を出す。ポケモンの欄だと分かる言い方にする
      if (/名前/.test(inp.placeholder || '')) inp.placeholder = inp.placeholder.replace(/名前/g, 'ポケモン');
    }
    // ⚠ 付けるのは「入力欄にふれる前」。ふれた瞬間(focus)に付けても、iPhoneはその時点でキーボードの設定を決めてしまう。
    //   読み込み時と、あとから作られる欄(GBLの枠など)の両方にかける
    function quietAll(root) {
      [].forEach.call((root || document).querySelectorAll('input'), function (i) { if (isSearch(i)) quiet(i); });
    }
    quietAll();
    var qt = 0;
    new MutationObserver(function () {
      if (qt) return;
      qt = requestAnimationFrame(function () { qt = 0; quietAll(); });
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('pointerdown', function (e) { if (isSearch(e.target)) quiet(e.target); }, true);
    document.addEventListener('focusin', function (e) {
      var inp = e.target; if (!isSearch(inp)) return;
      quiet(inp);
      if (cur === inp && inp._sgOutAt && Date.now() - inp._sgOutAt < 250) return;
      cur = inp; inp._sgBefore = inp.value; inp._sgPicked = false; inp._sgShown = shown(listOf(inp)); inp._sgOutAt = 0;
      inp._sgTyped = null;
    });
    // 打つたびに「候補が出たか」を控える（候補が一度も出ない欄＝CPの数字欄などは守りの対象にしない）
    document.addEventListener('input', function (e) {
      var inp = e.target; if (!isSearch(inp)) return;
      inp._sgTyped = inp.value;   // 自分で打った文字(ページ側が入れた名前と見分けるため)
      setTimeout(function () { if (shown(listOf(inp))) inp._sgShown = true; }, 0);
    });
    // 候補を押した＝選んだ（一覧の直下の、選べる候補だけ）
    document.addEventListener('click', function (e) {
      var l = e.target.closest && e.target.closest(LIST); if (!l) return;
      var c = e.target.closest(ITEM);
      var b = boxOf(l), inp = b && b.querySelector('input');
      if (inp && c && items(l).indexOf(c) >= 0) {
        inp._sgPicked = true;
        // 選んだら入力は終わり＝キーボードを閉じる(iPhoneは候補を押しても入力欄から離れず、キーボードが残っていた・2026-09-11)。
        // ページ側の「選んだ」処理が先に走るよう、少し後で外す
        setTimeout(function () { if (document.activeElement === inp) inp.blur(); }, 0);
      }
    }, true);
    // パソコン: 候補を押した瞬間に入力欄のフォーカスが外れて一覧が消えるのを防ぐ（スクロールは妨げない）
    document.addEventListener('mousedown', function (e) {
      if (e.target.closest && e.target.closest(LIST)) e.preventDefault();
    }, true);
    document.addEventListener('keydown', function (e) {
      var inp = e.target; if (!isSearch(inp)) return;
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;   // 日本語の変換の確定は除く
      var l = listOf(inp);
      var c = shown(l) ? match(inp, l, true) : null;
      e.preventDefault();
      if (c) { c.click(); inp._sgPicked = true; cur = null; }
      // 候補が無くても「完了/改行」で入力を終える＝キーボードを閉じる(残ったままになっていた・2026-09-11)
      inp.blur();
    });
    document.addEventListener('focusout', function (e) {
      var inp = e.target; if (!isSearch(inp)) return;
      inp._sgOutAt = Date.now();
      setTimeout(function () {
        if (!inp.isConnected || document.activeElement === inp) return;   // 戻ってきた(✕で消して打ち直す等)
        if (cur === inp) cur = null;
        // ⚠ 以前は「候補が一度も出なかった入力」を守らなかったため、どれにも当たらない文字(例「アアア」)を打って離れると
        //   入力欄は「アアア」なのに中身は前のポケモン、という食い違いが残った(2026-09-11に発見)。数字の欄は isSearch で除いたので、名前の欄は常に守る
        if (inp._sgPicked) return;
        // ⚠ 入力欄の文字が「自分で打った文字」でないなら、ページ側が一覧の外から名前を入れた(裏読み・よく出る・最近のパーティ・
        //   ★登録リストのボタン等)ので、そちらを尊重して何もしない。以前はここで「入力前の名前」に戻してしまい、
        //   中身は入ったのに欄の文字だけ消えていた(2026-09-14タダシさん報告: 裏読みのエンペルトを押すと2匹目の欄が空になった)
        if (inp.value !== (inp._sgTyped == null ? inp._sgBefore : inp._sgTyped)) return;
        var l = listOf(inp);
        var c = shown(l) ? match(inp, l, false) : null;
        if (c) { c.click(); return; }
        // 決まらなかった: 入力前の名前に戻して閉じる（空にしたときは、ページ側の「消す」操作を尊重してそのまま）
        if (inp.value && inp.value !== inp._sgBefore) inp.value = inp._sgBefore || '';
        if (l) l.style.display = 'none';
      }, 200);
    });
  })();
})();
