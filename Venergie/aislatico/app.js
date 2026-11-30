/* Aislatico · aislatico.es : menú móvil + formulario en varias etapas + carrusel */
(function () {
  'use strict';

  /* ---------- Menú móvil ---------- */
  var head = document.querySelector('.site-head');
  var menuBtn = document.querySelector('.menu-btn');
  if (head && menuBtn) {
    var setMenu = function (open) {
      head.classList.toggle('nav-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'Cerrar el menú' : 'Abrir el menú');
    };
    menuBtn.addEventListener('click', function () { setMenu(!head.classList.contains('nav-open')); });
    head.querySelectorAll('.nav a, .head-cta').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  }

  /* ---------- Formulario ---------- */
  var form = document.getElementById('solicitud');
  if (!form) return;

  var steps = Array.prototype.slice.call(form.querySelectorAll('.step'));
  var nextBtn = form.querySelector('[data-next]');
  var backBtn = form.querySelector('[data-back]');
  var err = form.querySelector('.err');
  var progText = form.querySelector('.progress__text');
  var progFill = form.querySelector('.progress__fill');
  var current = 0;

  function clean(v) { return v.replace(/[\s.\-]/g, ''); }
  function movilOk(v) { return /^(\+34|0034)?[67]\d{8}$/.test(clean(v)); }
  function cpOk(v) { return /^(0[1-9]|[1-4]\d|5[0-2])\d{3}$/.test(v.trim()); }
  function catastroOk(v) { return /^[0-9A-Z]{20}$/.test(clean(v).toUpperCase()); }

  function render(focus) {
    steps.forEach(function (s) { s.classList.remove('is-current'); });
    var s = steps[current];
    s.classList.add('is-current');
    var last = current === steps.length - 1;
    progText.textContent = 'Paso ' + (current + 1) + ' de ' + steps.length;
    progFill.style.transform = 'scaleX(' + Math.max(0.08, (current + 1) / steps.length) + ')';
    backBtn.style.visibility = current === 0 ? 'hidden' : 'visible';
    nextBtn.textContent = last ? 'Enviar mi solicitud' : 'Continuar';
    hideError();
    if (focus) {
      var leg = s.querySelector('legend');
      if (leg) { leg.setAttribute('tabindex', '-1'); leg.focus({ preventScroll: true }); }
    }
  }

  function showError(msg, field) {
    err.textContent = msg;
    err.hidden = false;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }
  function hideError() {
    err.hidden = true;
    form.querySelectorAll('[aria-invalid]').forEach(function (f) { f.removeAttribute('aria-invalid'); });
  }

  function labelOf(f) {
    var l = form.querySelector('label[for="' + f.id + '"]');
    return l ? l.textContent.trim().toLowerCase() : 'campo';
  }

  function validate(s) {
    var req = s.querySelectorAll('[data-required]');
    for (var i = 0; i < req.length; i++) {
      var f = req[i];
      if (f.type === 'checkbox') { if (!f.checked) { showError('Marca la casilla para que podamos llamarte.', f); return false; } continue; }
      if (!f.value.trim()) { showError('Falta un dato: ' + labelOf(f) + '.', f); return false; }
      if (f.name === 'movil' && !movilOk(f.value)) { showError('Revisa tu móvil: 9 cifras que empiezan por 6 o 7.', f); return false; }
      if (f.name === 'codigo_postal' && !cpOk(f.value)) { showError('El código postal debe tener 5 cifras (por ejemplo 28001).', f); return false; }
      if (f.name === 'referencia_catastral' && !catastroOk(f.value)) { showError('La referencia catastral tiene 20 letras y números. Revísala en tu recibo del IBI.', f); return false; }
    }
    return true;
  }

  function next() {
    if (!validate(steps[current])) return;
    if (current === steps.length - 1) { submit(); return; }
    current++;
    render(true);
  }

  nextBtn.addEventListener('click', next);
  backBtn.addEventListener('click', function () { if (current > 0) { current--; render(true); } });
  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); next(); }
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); next(); });

  // Referencia catastral en mayúsculas mientras se escribe
  var cat = document.getElementById('catastro');
  if (cat) cat.addEventListener('input', function () { var p = cat.selectionStart; cat.value = cat.value.toUpperCase(); cat.setSelectionRange(p, p); });

  function submit() {
    nextBtn.setAttribute('aria-busy', 'true');
    nextBtn.disabled = true;
    nextBtn.textContent = 'Enviando…';
    fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); })
      .then(function (res) { if (!res || !res.ok) throw new Error(res && res.message ? res.message : 'envio'); done(); })
      .catch(function (e) {
        nextBtn.removeAttribute('aria-busy');
        nextBtn.disabled = false;
        nextBtn.textContent = 'Enviar mi solicitud';
        showError(e && e.message && e.message !== 'envio' && e.message !== 'Failed to fetch' ? e.message : 'No se ha podido enviar. Revisa tu conexión e inténtalo de nuevo.');
      });
  }

  function done() {
    var nombre = document.getElementById('nombre').value.trim().split(/\s+/)[0] || '';
    var box = document.createElement('div');
    box.className = 'done';
    box.setAttribute('tabindex', '-1');
    box.innerHTML =
      '<p class="done__stamp">Solicitud recibida</p>' +
      '<h2 class="tray__title" style="font-size:var(--text-xl)"></h2>' +
      '<p>Un asesor de Aislatico te llama al móvil para concertar la visita técnica, gratuita.</p>' +
      '<p class="muted small">Ten a mano un recibo del IBI: nos ayuda a preparar el expediente CAE.</p>';
    box.querySelector('h2').textContent = 'Gracias' + (nombre ? ', ' + nombre : '') + '. Lo tenemos.';
    form.querySelectorAll('.tray__head ~ *').forEach(function (n) { n.hidden = true; n.style.display = 'none'; });
    form.appendChild(box);
    box.focus();
  }

  render(false);

  /* ---------- Botón móvil: oculto cuando el formulario está en pantalla ---------- */
  var mcta = document.querySelector('.mobile-cta');
  var tray = document.getElementById('test');
  if (mcta && tray && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { mcta.classList.toggle('is-hidden', en.isIntersecting); });
    }, { threshold: 0.15 }).observe(tray);
  }
})();

/* ---------- Carrusel ---------- */
(function () {
  'use strict';
  var slider = document.getElementById('instalaciones');
  if (!slider) return;
  var slides = Array.prototype.slice.call(slider.querySelectorAll('.slide'));
  var tabs = Array.prototype.slice.call(slider.querySelectorAll('.slider__tab'));
  var DELAY = 6000;
  var i = 0, timer = null, paused = false;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  slider.style.setProperty('--slide-time', DELAY / 1000 + 's');

  function show(n, focusTab) {
    i = (n + slides.length) % slides.length;
    slides.forEach(function (s, k) { s.classList.toggle('is-active', k === i); s.setAttribute('aria-hidden', k === i ? 'false' : 'true'); s.inert = k !== i; });
    tabs.forEach(function (t, k) {
      var on = k === i;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var bar = t.querySelector('i'); if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
    });
    if (focusTab) tabs[i].focus();
    restart();
  }
  function restart() {
    window.clearTimeout(timer);
    if (reduce || paused) { slider.classList.remove('is-playing'); return; }
    slider.classList.add('is-playing');
    timer = window.setTimeout(function () { show(i + 1); }, DELAY);
  }
  function pause() { paused = true; restart(); }
  function resume() { paused = false; restart(); }

  tabs.forEach(function (t, k) {
    t.addEventListener('click', function () { show(k); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(i + 1, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1, true); }
    });
  });
  slider.querySelector('[data-slide="prev"]').addEventListener('click', function () { show(i - 1); });
  slider.querySelector('[data-slide="next"]').addEventListener('click', function () { show(i + 1); });
  slider.addEventListener('mouseenter', pause);
  slider.addEventListener('mouseleave', resume);
  slider.addEventListener('focusin', pause);
  slider.addEventListener('focusout', function (e) { if (!slider.contains(e.relatedTarget)) resume(); });
  document.addEventListener('visibilitychange', function () { document.hidden ? pause() : resume(); });

  var x0 = null;
  slider.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; paused = true; restart(); }, { passive: true });
  slider.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null; paused = false;
    if (Math.abs(dx) > 40) show(dx < 0 ? i + 1 : i - 1); else restart();
  });

  show(0);
})();
