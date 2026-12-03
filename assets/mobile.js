/* せいどラガ：スマホで使いやすくするための共通の動き（2026-12-03）
   1. スライダーに −／＋ ボタン（年収などのお金は1万円きざみ）。数字をタップすると直接入力できる
   2. 計算の答えを画面の下にずっと出す（答えそのものが見えているあいだは隠す）
   3. スマホでは上の広告の注意書きを1行に短くする
   4. 年月の入力（type=month）を「年」「月」の2つの選択にする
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

  function enhance() {
    Array.prototype.forEach.call(document.querySelectorAll('input[type=range]'), stepper);
    Array.prototype.forEach.call(document.querySelectorAll('input[type=month]'), yearMonth);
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
