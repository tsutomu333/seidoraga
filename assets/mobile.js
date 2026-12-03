/* せいどラガ：スマホで使いやすくするための共通の動き（2026-12-03）
   1. スライダーに −／＋ ボタン（年収などのお金は1万円きざみ）。数字をタップすると直接入力できる
   2. 計算の答えを画面の下にずっと出す（答えそのものが見えているあいだは隠す）
   3. スマホでは上の広告の注意書きを1行に短くする
   4. 年月の入力（type=month）を「年」「月」の2つの選択にする
   5. トップの組み合わせ表を、スマホでは「制度を1つ選ぶ→組み合わせを選ぶ」の2段階に（2026-12-03 第2段階）
   6. 横に長い表（4列以上）を、スマホでは1行ずつのカードに
   7. 入力が多いページ（遺族年金）を、スマホでは3つの段階に分ける（値と計算はそのまま）
   ページごとの計算のしくみには手を入れない（値を入れて input/change を起こすだけ） */
(function () {
  'use strict';
  var mobile = function () { return window.matchMedia && matchMedia('(max-width:700px)').matches; };
  var fire = function (el) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  var num = function (x) { return parseFloat(x); };

  function outOf(r) {
    return document.getElementById(r.id + 'Out') ||
      (r.parentNode && r.parentNode.querySelector('output')) || null;
  }

  // ---- 1. スライダー ----
  function stepper(r) {
    if (r.dataset.mx) return;
    r.dataset.mx = '1';
    var min = num(r.min || 0), max = num(r.max || 100), st = num(r.step || 1);
    var out = outOf(r);
    var txt = out ? out.textContent : '';
    var yen = /円/.test(txt) || max >= 100000;
    var big = yen && max >= 1000000;
    // お金で上限が100万円以上なら、スライダーも1万円きざみにする（はみ出す値は作らない）
    if (big && st > 10000 && min % 10000 === 0 && max % 10000 === 0 && num(r.value) % 10000 === 0) {
      r.step = 10000; st = 10000;
    }
    var bstep = big ? 10000 : st;
    var mk = function (s, d) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mx-b'; b.textContent = s;
      b.setAttribute('aria-label', d > 0 ? '増やす' : '減らす');
      var t1, t2;
      var go = function () {
        var v = Math.min(max, Math.max(min, Math.round((num(r.value) + d * bstep) / bstep) * bstep));
        if (v !== num(r.value)) { r.value = v; fire(r); }
      };
      var stop = function () { clearTimeout(t1); clearInterval(t2); };
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault(); go();
        t1 = setTimeout(function () { t2 = setInterval(go, 80); }, 450);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, stop); });
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return b;
    };
    r.parentNode.insertBefore(mk('−', -1), r);
    r.parentNode.insertBefore(mk('＋', 1), r.nextSibling);
    if (out) directInput(r, out, min, max);
  }

  function directInput(r, out, min, max) {
    out.classList.add('mx-out');
    out.setAttribute('title', 'タップすると数字を入力できます');
    out.addEventListener('click', function () {
      if (out.dataset.editing) return;
      var t = out.textContent;
      var unit = /万円/.test(t) ? 10000 : 1;
      var suf = (t.match(/[^\d,.\s\-−]+$/) || [''])[0];
      out.dataset.editing = '1';
      var wrap = document.createElement('span');
      var inp = document.createElement('input');
      inp.type = 'number'; inp.inputMode = 'decimal'; inp.className = 'mx-in';
      inp.value = num(r.value) / unit;
      var u = document.createElement('span'); u.className = 'mx-unit'; u.textContent = suf;
      wrap.appendChild(inp); wrap.appendChild(u);
      wrap.style.cssText = 'order:-1;flex-basis:100%;text-align:right';
      out.style.display = 'none';
      out.parentNode.insertBefore(wrap, out);
      inp.focus(); inp.select();
      var done = function (save) {
        if (!out.dataset.editing) return;
        delete out.dataset.editing;
        if (save && inp.value !== '') {
          var st = num(r.step || 1);
          var v = Math.min(max, Math.max(min, Math.round(num(inp.value) * unit / st) * st));
          r.value = v; fire(r);
        }
        wrap.remove(); out.style.display = '';
      };
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); done(true); }
        if (e.key === 'Escape') done(false);
      });
      inp.addEventListener('blur', function () { done(true); });
    });
  }

  // ---- 4. 年月の入力 ----
  function yearMonth(m) {
    if (m.dataset.mx) return;
    m.dataset.mx = '1';
    var lo = (m.min || '1990-01').split('-').map(Number), hi = (m.max || '2030-12').split('-').map(Number);
    var box = document.createElement('span'); box.className = 'mx-ym';
    var ys = document.createElement('select'), ms = document.createElement('select');
    ys.setAttribute('aria-label', '年'); ms.setAttribute('aria-label', '月');
    ys.add(new Option('年', ''));
    for (var y = hi[0]; y >= lo[0]; y--) ys.add(new Option(y + '年', y));
    ms.add(new Option('月', ''));
    for (var i = 1; i <= 12; i++) ms.add(new Option(i + '月', i));
    var cur = (m.value || '').split('-');
    if (cur.length === 2) { ys.value = +cur[0]; ms.value = +cur[1]; }
    var sync = function () {
      if (ys.value && ms.value) {
        var v = ys.value + '-' + ('0' + ms.value).slice(-2);
        if (m.min && v < m.min) v = m.min;
        if (m.max && v > m.max) v = m.max;
        m.value = v;
      } else m.value = '';
      fire(m);
    };
    ys.addEventListener('change', sync); ms.addEventListener('change', sync);
    box.appendChild(ys); box.appendChild(ms);
    m.style.display = 'none';
    m.parentNode.insertBefore(box, m.nextSibling);
  }

  // ---- 2. 答えを画面の下に ----
  var bar, target, area, seeT = false, seeA = false;
  function setupBar() {
    if (bar) return;
    target = document.querySelector('main .res .big') || document.querySelector('.res .big');
    if (!target || !('IntersectionObserver' in window)) return;
    area = target.closest('.calc') || target.closest('.card') || target.parentNode;
    bar = document.createElement('div'); bar.id = 'mx-bar'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span></span><b></b><i>くわしく▼</i>';
    document.body.appendChild(bar);
    var fill = function () {
      var s = target.querySelector('span'), b = target.querySelector('b');
      bar.children[0].textContent = s ? s.textContent : '';
      bar.children[1].textContent = b ? b.textContent : target.textContent.trim().slice(0, 20);
    };
    fill();
    new MutationObserver(fill).observe(target, { subtree: true, childList: true, characterData: true });
    var show = function () {
      var on = mobile() && seeA && !seeT && bar.children[1].textContent !== '';
      bar.classList.toggle('on', on);
      document.body.classList.toggle('mx-pad', on);
    };
    new IntersectionObserver(function (es) { es.forEach(function (e) { seeT = e.isIntersecting; }); show(); }).observe(target);
    new IntersectionObserver(function (es) { es.forEach(function (e) { seeA = e.isIntersecting; }); show(); }).observe(area);
    bar.addEventListener('click', function () { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  }

  // ---- 3. 広告の注意書きを短く ----
  function shortNote() {
    var p = document.querySelector('.adnote');
    if (!p || p.dataset.mx || !mobile()) return;
    p.dataset.mx = '1';
    p.title = p.textContent;
    p.textContent = 'このサイトはアフィリエイト広告（PR）を含みます。紹介料で計算結果や並び順は変えません。';
  }


  // ---- 5. トップの組み合わせ表 ----
  function matrixPicker(tb) {
    if (tb.dataset.mxp) return;
    var heads = tb.querySelectorAll('thead th'), rows = tb.querySelectorAll('tbody tr');
    if (heads.length < 3 || heads[0].textContent.trim() !== '' || rows.length !== heads.length - 1) return;
    tb.dataset.mxp = '1';
    var wrap = tb.closest('.mx') || tb.parentNode;
    wrap.classList.add('mx-has-pick');
    var names = [].map.call(rows, function (r) { return r.querySelector('th').textContent.trim(); });
    var box = document.createElement('div'); box.className = 'mx-pick';
    box.innerHTML = '<p class="mx-pick-h">1. 制度を1つえらぶ</p><div class="mx-chips"></div><div class="mx-pick-list"></div>';
    var chips = box.children[1], list = box.children[2];
    var show = function (i) {
      [].forEach.call(chips.children, function (c, k) { c.classList.toggle('on', k === i); c.setAttribute('aria-pressed', k === i); });
      var cells = rows[i].querySelectorAll('td'), html = '<p class="mx-pick-h">2. 計算する組み合わせをえらぶ</p>', self = '', combo = '', none = [];
      [].forEach.call(cells, function (td, j) {
        var a = td.querySelector('a');
        if (td.classList.contains('d') && a) self = '<a class="mx-pc mx-self" href="' + a.getAttribute('href') + '"><b>' + names[i] + 'だけ</b><small>' + (a.title || '') + '</small></a>';
        else if (a) combo += '<a class="mx-pc" href="' + a.getAttribute('href') + '"><b>' + names[i] + ' × ' + names[j] + '</b><small>まとめて計算</small></a>';
        else none.push(names[j]);
      });
      html += self + combo;
      if (none.length) {
        var why = (cells[0] && rows[i].querySelector('td.no') || {}).title || '';
        html += '<p class="mx-none">' + none.join('・') + 'とは組み合わせて計算することはありません。' + why + '</p>';
      }
      list.innerHTML = html;
    };
    names.forEach(function (n, i) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = n;
      b.addEventListener('click', function () { show(i); });
      chips.appendChild(b);
    });
    wrap.parentNode.insertBefore(box, wrap);
    show(0);
  }

  // ---- 6. 横に長い表をカードに ----
  function cardTable(tb) {
    if (tb.dataset.mxp || /\/kakunin\//.test(location.pathname)) return;
    var heads = [].map.call(tb.querySelectorAll('thead th'), function (h) { return h.textContent.replace(/\s+/g, ' ').trim(); });
    if (heads.length < 4) return;
    var rows = tb.querySelectorAll('tbody tr');
    var sig = tb.tBodies[0] ? tb.tBodies[0].innerHTML.length + ':' + rows.length : '';
    if (tb.dataset.mxc === sig) return;
    tb.dataset.mxc = sig;
    var box = tb.mxCards;
    if (!box) {
      box = document.createElement('div'); box.className = 'mx-cards';
      var host = tb.parentNode && /auto|scroll/.test(getComputedStyle(tb.parentNode).overflowX) && tb.parentNode.children.length === 1 ? tb.parentNode : tb;
      host.parentNode.insertBefore(box, host.nextSibling);
      tb.mxCards = box; tb.classList.add('mx-carded');
    }
    var html = '';
    [].forEach.call(rows, function (r) {
      var c = r.children; if (!c.length) return;
      html += '<div class="mx-card"><div class="mx-card-t">' + c[0].innerHTML + '</div><dl>';
      for (var j = 1; j < c.length; j++) html += '<dt>' + (heads[j] || '') + '</dt><dd>' + c[j].innerHTML + '</dd>';
      html += '</dl></div>';
    });
    box.innerHTML = html;
  }

  // ---- 7. 入力を段階に分ける ----
  var STEPS = {
    '/izoku-nenkin/': [['dead', '亡くなる人'], ['sa', '残る家族'], ['lv', 'お金']]
  };
  function steps() {
    var conf = STEPS[location.pathname];
    if (!conf || document.querySelector('.mx-steps')) return;
    var first = document.getElementById(conf[0][0]);
    var sec = first && first.closest('section');
    if (!sec) return;
    var starts = conf.map(function (c) { return sec.querySelector('label[for="' + c[0] + '"]'); });
    if (starts.some(function (x) { return !x || x.parentNode !== sec; })) return;
    var end = sec.querySelector(':scope > .res');
    var groups = conf.map(function () { var d = document.createElement('div'); d.className = 'mx-step'; return d; });
    var nav = document.createElement('div'); nav.className = 'mx-steps'; nav.setAttribute('role', 'tablist');
    sec.insertBefore(nav, starts[0]);
    var node = starts[0], k = 0;
    while (node && node !== end) {
      var nx = node.nextSibling;
      if (k + 1 < starts.length && node === starts[k + 1]) k++;
      groups[k].appendChild(node);
      node = nx;
    }
    groups.forEach(function (g) { sec.insertBefore(g, end); });
    var go = function (i, scroll) {
      groups.forEach(function (g, j) { g.classList.toggle('on', j === i); });
      [].forEach.call(nav.children, function (b, j) { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i); });
      if (scroll) nav.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    conf.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.innerHTML = '<i>' + (i + 1) + '</i>' + c[1];
      b.addEventListener('click', function () { go(i, false); });
      nav.appendChild(b);
      if (i + 1 < conf.length) {
        var n = document.createElement('button'); n.type = 'button'; n.className = 'mx-next';
        n.textContent = '次へ：' + conf[i + 1][1] + ' ▶';
        n.addEventListener('click', function () { go(i + 1, true); });
        groups[i].appendChild(n);
      }
    });
    go(0, false);
  }

  function enhance() {
    Array.prototype.forEach.call(document.querySelectorAll('input[type=range]'), stepper);
    Array.prototype.forEach.call(document.querySelectorAll('input[type=month]'), yearMonth);
    Array.prototype.forEach.call(document.querySelectorAll('.mx table'), matrixPicker);
    Array.prototype.forEach.call(document.querySelectorAll('main table'), cardTable);
    steps();
    setupBar();
    shortNote();
  }

  var t;
  function later() { clearTimeout(t); t = setTimeout(enhance, 60); }
  function start() {
    enhance();
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
