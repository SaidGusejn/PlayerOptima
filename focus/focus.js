(function () {
  if (window.__focusInit || !window.Focus) return;
  window.__focusInit = 1;
  var F = window.Focus;

  function S() { try { return JSON.parse(F.state()); } catch (e) { return {}; } }
  function mk(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  var ICONS = {
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/>'
  };
  function ic(name) {
    var s = document.createElement('span'); s.className = 'fic';
    s.innerHTML = '<svg viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
    return s;
  }
  function withIcon(el, name, text) {
    el.textContent = ''; el.appendChild(ic(name)); el.appendChild(document.createTextNode(' ' + text));
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function human(m) {
    var h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? h + ' ч ' + r + ' мин' : h + ' ч') : r + ' мин';
  }
  function fmt(ms) {
    ms = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60;
    return h ? h + ':' + p2(m) + ':' + p2(s) : p2(m) + ':' + p2(s);
  }

  var css = mk('style');
  css.textContent =
    '.fpill{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:30;padding:8px 16px;border-radius:999px;background:rgba(0,0,0,.55);border:1px solid var(--warn);backdrop-filter:blur(8px);font-weight:800;font-variant-numeric:tabular-nums;pointer-events:none;white-space:nowrap}' +
    '.fpill[hidden]{display:none}' +
    '.fic{display:inline-flex;vertical-align:-.18em}' +
    '.fbig{font-size:40px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;color:var(--warn)}' +
    '.frow{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px}' +
    '.fbtn{height:34px;padding:0 12px;border-radius:10px;border:1px solid var(--accent);background:var(--surface2);cursor:pointer;flex:none}' +
    '.fwarn{border-color:var(--warn)!important;color:var(--warn)}' +
    '.fcust{display:flex;align-items:center;gap:8px;font-size:13px}' +
    '.fcust input{flex:1;min-width:0;height:38px;padding:0 12px;border-radius:10px;border:1px solid var(--accent);background:var(--surface2);color:inherit;font-size:16px}' +
    '.fcust input.on{border-color:var(--warn)}';
  document.head.appendChild(css);

  var pill = mk('div', 'fpill'); pill.hidden = true; document.body.appendChild(pill);
  var wasOn = false, hideT = 0, live = null, curBox = null, sig = '';

  window.__focus = function (rem, total, on) {
    if (on) {
      wasOn = true; clearTimeout(hideT);
      pill.hidden = false; withIcon(pill, 'lock', fmt(rem));
    } else if (wasOn) {
      wasOn = false; pill.hidden = false; withIcon(pill, 'check', 'Готово, ты свободен');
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
    var gh = mk('div', 'gh'); var gs = mk('span'); withIcon(gs, 'lock', 'Режим учёбы'); gh.appendChild(gs); box.appendChild(gh);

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
        cust.value = ''; cust.classList.remove('on');
        tiles.forEach(function (t) { t.el.classList.toggle('on', t.m === mins); });
        upd();
      });
      tiles.push({ el: b, m: m }); grid.appendChild(b);
    });
    box.appendChild(grid);

    var cr = mk('div', 'fcust'); cr.appendChild(mk('span', null, 'Своё, часов:'));
    var cust = mk('input'); cust.type = 'number'; cust.inputMode = 'decimal';
    cust.min = '0.1'; cust.max = '24'; cust.step = '0.5'; cust.placeholder = 'например 2.5';
    cust.addEventListener('input', function () {
      var h = parseFloat(String(cust.value).replace(',', '.'));
      armed = false;
      if (isFinite(h) && h > 0) {
        mins = Math.max(5, Math.min(1440, Math.round(h * 60)));
        cust.classList.add('on');
        tiles.forEach(function (t) { t.el.classList.remove('on'); });
      } else {
        cust.classList.remove('on');
        mins = 60;
        tiles.forEach(function (t) { t.el.classList.toggle('on', t.m === mins); });
      }
      upd();
    });
    cr.appendChild(cust); box.appendChild(cr);

    function row(text, ok, btn, fn) {
      var r = mk('div', 'frow'); var sp = mk('span'); withIcon(sp, ok ? 'check' : 'warn', text); r.appendChild(sp);
      if (!ok) { var b = mk('button', 'fbtn', btn); b.addEventListener('click', fn); r.appendChild(b); }
      box.appendChild(r);
    }
    row('Поверх других приложений', s.overlay, 'Разрешить', function () { F.overlaySettings(); });
    row('Это приложение — лаунчер', s.home, 'Сделать', function () { F.homeSettings(); });
    box.appendChild(mk('div', 'cap', 'Разрешение обязательно: без него приложение не сможет возвращаться. Лаунчер нужен, чтобы кнопка «Домой» вела сюда.'));
    box.appendChild(mk('div', 'cap', 'Выключи боковые панели и плавающие окна (Умная боковая панель на Oppo/Realme, Edge-панель на Samsung): через них открывается проводник.'));

    var go = mk('button', 'rs'), armed = false, armT = 0;
    function upd() {
      go.textContent = armed ? 'Точно? Отменить нельзя. Жми ещё раз' : 'Заблокировать на ' + human(mins);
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
