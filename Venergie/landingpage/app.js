/* Venergie · venergie.fr : menu mobile + test d'éligibilité en plusieurs étapes */
(function () {
  'use strict';

  /* ---------- Menu mobile ---------- */
  var head = document.querySelector('.site-head');
  var menuBtn = document.querySelector('.menu-btn');
  if (head && menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = head.classList.toggle('nav-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    head.querySelectorAll('.nav a, .head-cta').forEach(function (a) {
      a.addEventListener('click', function () {
        head.classList.remove('nav-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.setAttribute('aria-label', 'Ouvrir le menu');
      });
    });
  }

  /* ---------- Test d'éligibilité ---------- */
  var form = document.getElementById('eligibilite');
  if (!form) return;

  var steps = Array.prototype.slice.call(form.querySelectorAll('.step'));
  var nextBtn = form.querySelector('[data-next]');
  var backBtn = form.querySelector('[data-back]');
  var err = form.querySelector('.err');
  var navEl = form.querySelector('.step__nav');
  var progText = form.querySelector('.progress__text');
  var progFill = form.querySelector('.progress__fill');
  var reassure = form.querySelector('.tray__reassure');
  var current = 0;

  function path() {
    var p = form.querySelector('input[name="profil"]:checked');
    return p && p.value === 'professionnel' ? 'pro' : 'part';
  }

  function value(name) {
    var el = form.querySelector('[name="' + name + '"]:checked') || form.querySelector('[name="' + name + '"]:not([type="radio"])');
    return el ? el.value : '';
  }

  function visibleSteps() {
    var p = path();
    return steps.filter(function (s) {
      var sp = s.getAttribute('data-path');
      if (sp !== 'all' && sp !== p) return false;
      var when = s.getAttribute('data-when');
      if (when) {
        var kv = when.split('=');
        if (value(kv[0]) !== kv[1]) return false;
      }
      return true;
    });
  }

  function isChoiceStep(s) { return !!s.querySelector('.keys'); }

  function render(focus) {
    var list = visibleSteps();
    if (current > list.length - 1) current = list.length - 1;
    steps.forEach(function (s) { s.classList.remove('is-current'); });
    var s = list[current];
    s.classList.add('is-current');
    var last = current === list.length - 1;
    progText.textContent = 'Étape ' + (current + 1) + ' sur ' + list.length;
    progFill.style.transform = 'scaleX(' + Math.max(0.08, (current + 1) / list.length) + ')';
    backBtn.style.visibility = current === 0 ? 'hidden' : 'visible';
    nextBtn.textContent = last ? 'Envoyer ma demande' : (s.getAttribute('data-name') === 'locataire' ? 'Laisser mes coordonnées' : 'Continuer');
    nextBtn.hidden = false;
    navEl.hidden = false;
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

  function validate(s) {
    if (isChoiceStep(s) && !s.querySelector('input:checked')) {
      showError('Choisissez une réponse pour continuer.');
      return false;
    }
    var req = s.querySelectorAll('[data-required]');
    for (var i = 0; i < req.length; i++) {
      var f = req[i];
      if (f.type === 'checkbox' && !f.checked) { showError('Merci de cocher la case pour que nous puissions vous rappeler.', f); return false; }
      if (f.type !== 'checkbox' && !f.value.trim()) { showError('Ce champ est nécessaire : ' + labelOf(f) + '.', f); return false; }
      if ((f.name === 'code_postal' || f.name === 'code_postal_pro') && !/^\d{5}$/.test(f.value.trim())) { showError('Le code postal doit contenir 5 chiffres.', f); return false; }
      if (f.name === 'telephone' && f.value.replace(/\D/g, '').length < 10) { showError('Vérifiez votre numéro de téléphone (10 chiffres).', f); return false; }
      if (f.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim())) { showError('Vérifiez votre adresse e-mail.', f); return false; }
    }
    return true;
  }

  function labelOf(f) {
    var l = form.querySelector('label[for="' + f.id + '"]');
    return l ? l.textContent.replace(/\(.*\)/, '').trim().toLowerCase() : 'champ';
  }

  function next() {
    var list = visibleSteps();
    var s = list[current];
    if (!validate(s)) return;
    if (current === list.length - 1) { submit(); return; }
    current++;
    render(true);
  }

  nextBtn.addEventListener('click', next);
  backBtn.addEventListener('click', function () { if (current > 0) { current--; render(true); } });

  // Le client choisit, puis clique sur « Continuer » (pas de passage automatique)
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'profil') { current = 0; render(false); return; }
    if (t.type === 'radio' && t.closest('.keys')) hideError();
  });

  // Entrée = continuer
  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); next(); }
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); next(); });

  function submit() {
    nextBtn.setAttribute('aria-busy', 'true');
    nextBtn.disabled = true;
    nextBtn.textContent = 'Envoi en cours…';
    var data = new FormData(form);
    fetch(form.getAttribute('action'), { method: 'POST', body: data, headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error(res && res.message ? res.message : 'envoi');
        done();
      })
      .catch(function (e) {
        nextBtn.removeAttribute('aria-busy');
        nextBtn.disabled = false;
        nextBtn.textContent = 'Envoyer ma demande';
        showError(e && e.message && e.message !== 'envoi' && e.message !== 'Failed to fetch' ? e.message : "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez.");
      });
  }

  function done() {
    var prenom = (value('nom').trim().split(/\s+/)[0] || '');
    var locataire = path() === 'part' && value('statut') === 'Locataire';
    var pro = path() === 'pro';
    var box = document.createElement('div');
    box.className = 'done';
    box.setAttribute('tabindex', '-1');
    box.innerHTML =
      '<p class="done__stamp">Demande reçue</p>' +
      '<h2 class="tray__title" style="font-size:var(--text-xl)"></h2>' +
      '<p></p>' +
      (pro
        ? '<p class="muted small">Pour gagner du temps, préparez si possible une facture d\'énergie récente et la surface du bâtiment.</p>'
        : '<p class="muted small">Pensez à préparer votre dernier avis d\'impôt et une facture de chauffage : ils nous aident à chiffrer vos aides au plus juste.</p>' +
          '<p><a href="pompe-a-chaleur.html">En attendant, voir comment se passe une installation</a></p>');
    box.querySelector('h2').textContent = 'Merci' + (prenom ? ' ' + prenom : '') + ', c\'est noté.';
    box.querySelector('p:not(.done__stamp)').textContent = locataire
      ? 'Nous vous recontactons pour vous expliquer les aides que votre propriétaire peut demander.'
      : pro
        ? 'Un conseiller Venergie vous rappelle au créneau choisi pour faire le point sur votre bâtiment et votre projet.'
        : 'Un conseiller Venergie vous rappelle au créneau choisi pour faire le point sur votre projet et vos aides.';
    form.querySelectorAll('.tray__head ~ *').forEach(function (n) { n.hidden = true; n.style.display = 'none'; });
    form.appendChild(box);
    box.focus();
  }

  // Liens « Tester mon éligibilité » / « Demander une étude »
  document.querySelectorAll('[data-path]').forEach(function (a) {
    if (a.tagName !== 'A') return;
    a.addEventListener('click', function () {
      var want = a.getAttribute('data-path');
      var radio = document.getElementById(want === 'pro' ? 'who-pro' : 'who-part');
      if (radio && !radio.checked && a.getAttribute('href') === '#test') { radio.checked = true; current = 0; render(false); }
    });
  });

  // Ouvrir directement le parcours pro via #etude
  // (ou via ?profil=pro, utilisé par les annonces Google Ads pour les pros)
  var whoPro = document.getElementById('who-pro');
  if (whoPro && (location.hash === '#etude' || /[?&]profil=pro\b/.test(location.search))) {
    whoPro.checked = true;
    window.setTimeout(function () { document.getElementById('test').scrollIntoView(); }, 50);
  }

  // Projet présélectionné via ?besoin=destrat ou ?besoin=deshum (annonces Google Ads pros)
  var besoinQ = (location.search.match(/[?&]besoin=(destrat|deshum)\b/) || [])[1];
  if (besoinQ) {
    var bq = form.querySelector('input[name="besoin"][value="' + (besoinQ === 'destrat' ? 'Déstratificateur' : 'Déshumidificateur') + '"]');
    if (bq) { bq.checked = true; current = 1; }
  }

  render(false);

  /* ---------- Bouton mobile : caché quand le test est à l'écran ---------- */
  var mcta = document.querySelector('.mobile-cta');
  var tray = document.getElementById('test');
  if (mcta && tray && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { mcta.classList.toggle('is-hidden', en.isIntersecting); });
    }, { threshold: 0.15 }).observe(tray);
  }
})();

/* ---------- Diaporama des installations ---------- */
(function () {
  'use strict';
  var slider = document.getElementById('installations');
  if (!slider) return;
  var slides = Array.prototype.slice.call(slider.querySelectorAll('.slide'));
  var tabs = Array.prototype.slice.call(slider.querySelectorAll('.slider__tab'));
  var DELAI = 6000;
  var i = 0, timer = null, paused = false;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  slider.style.setProperty('--slide-time', DELAI / 1000 + 's');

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
    timer = window.setTimeout(function () { show(i + 1); }, DELAI);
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

  // Glisser du doigt sur téléphone
  var x0 = null;
  slider.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; paused = true; restart(); }, { passive: true });
  slider.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null; paused = false;
    if (Math.abs(dx) > 40) show(dx < 0 ? i + 1 : i - 1); else restart();
  });

  show(0);
})();
