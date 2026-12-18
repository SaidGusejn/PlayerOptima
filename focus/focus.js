(function () {
  if (window.__focusInit || !window.Focus) return;
  window.__focusInit = 1;
  var F = window.Focus;

  function S() { try { return JSON.parse(F.state()); } catch (e) { return {}; } }
  function mk(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(ms) {
    ms = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60;
    return h ? h + ':' + p2(m) + ':' + p2(s) : p2(m) + ':' + p2(s);
  }

  var css = mk('style');
  css.textContent =
    '.fpill{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:30;padding:8px 16px;border-radius:999px;background:rgba(0,0,0,.55);border:1px solid var(--warn);backdrop-filter:blur(8px);font-weight:800;font-variant-numeric:tabular-nums;pointer-events:none;white-space:nowrap}' +
    '.fpill[hidden]{display:none}' +
    '.fbig{font-size:40px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;color:var(--warn)}' +
    '.frow{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px}' +
    '.fbtn{height:34px;padding:0 12px;border-radius:10px;border:1px solid var(--accent);background:var(--surface2);cursor:pointer;flex:none}' +
    '.fwarn{border-color:var(--warn)!important;color:var(--warn)}';
  document.head.appendChild(css);

  var pill = mk('div', 'fpill'); pill.hidden = true; document.body.appendChild(pill);
  var wasOn = false, hideT = 0, live = null, curBox = null, sig = '';

  window.__focus = function (rem, total, on) {
    if (on) {
      wasOn = true; clearTimeout(hideT);
      pill.hidden = false; pill.textContent = '🔒 ' + fmt(rem);
    } else if (wasOn) {
      wasOn = false; pill.hidden = false; pill.textContent = '✅ Готово, ты свободен';
      clearTimeout(hideT); hideT = setTimeout(function () { pill.hidden = true; }, 5000);
    } else {
      pill.hidden = true;
    }
    if (live) live(rem, total, on);
  };
  var s0 = S();
  if (s0.on) window.__focus(s0.remain, s0.total, 1);

  var mins = 60;

  function fill(box) {
    box.textContent = '';
    var s = S();
    sig = [s.on, s.overlay, s.home].join();
    var gh = mk('div', 'gh'); gh.appendChild(mk('span', null, '🔒 Режим учёбы')); box.appendChild(gh);

    if (s.on) {
      var big = mk('div', 'fbig', fmt(s.remain)); box.appendChild(big);
      live = function (rem, total, on) { if (!on) { fill(box); return; } big.textContent = fmt(rem); };
      box.appendChild(mk('div', 'cap', 'Приложение заблокировано. Время идёт только пока оно открыто на экране: ушёл — оно вернётся само.'));
      return;
    }
    live = null;

    box.appendChild(mk('div', 'cap', 'Выбери время. Пока не досидишь, выйти из приложения не получится.'));
    var grid = mk('div', 'grid'), tiles = [];
    [15, 30, 60, 90, 120, 180].forEach(function (m) {
      var b = mk('button', 'ft' + (m === mins ? ' on' : ''));
      b.appendChild(mk('b', null, m)); b.appendChild(mk('small', null, 'мин'));
      b.addEventListener('click', function () {
        mins = m; armed = false;
        tiles.forEach(function (t) { t.el.classList.toggle('on', t.m === mins); });
        upd();
      });
      tiles.push({ el: b, m: m }); grid.appendChild(b);
    });
    box.appendChild(grid);

    function row(text, ok, btn, fn) {
      var r = mk('div', 'frow'); r.appendChild(mk('span', null, (ok ? '✅ ' : '⚠️ ') + text));
      if (!ok) { var b = mk('button', 'fbtn', btn); b.addEventListener('click', fn); r.appendChild(b); }
      box.appendChild(r);
    }
    row('Поверх других приложений', s.overlay, 'Разрешить', function () { F.overlaySettings(); });
    row('Это приложение — лаунчер', s.home, 'Сделать', function () { F.homeSettings(); });
    box.appendChild(mk('div', 'cap', 'Разрешение обязательно: без него приложение не сможет возвращаться. Лаунчер нужен, чтобы кнопка «Домой» вела сюда.'));

    var go = mk('button', 'rs'), armed = false, armT = 0;
    function upd() {
      go.textContent = armed ? 'Точно? Отменить нельзя. Жми ещё раз' : 'Заблокировать на ' + mins + ' мин';
      go.classList.toggle('fwarn', armed);
    }
    go.addEventListener('click', function () {
      if (!armed) { armed = true; upd(); clearTimeout(armT); armT = setTimeout(function () { armed = false; upd(); }, 4000); return; }
      clearTimeout(armT); armed = false;
      var r = F.start(mins);
      if (r === 'overlay') { upd(); F.overlaySettings(); return; }
      if (r === 'ok') { var sc = document.getElementById('scrim'); if (sc) sc.click(); return; }
      upd();
    });
    upd(); box.appendChild(go);
  }

  document.getElementById('btnSet').addEventListener('click', function () {
    var sheet = document.getElementById('sheet');
    if (!sheet || sheet.hidden) return;
    var box = mk('div', 'grp');
    fill(box); curBox = box;
    sheet.insertBefore(box, sheet.children[1] || null);
  });

  // после возврата с экрана разрешений обновляем галочки
  setInterval(function () {
    if (!curBox || !document.body.contains(curBox)) return;
    var s = S();
    if ([s.on, s.overlay, s.home].join() !== sig) fill(curBox);
  }, 1200);
})();
