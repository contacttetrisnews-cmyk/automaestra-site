/* Auto Maestra : petits scripts de la page.
   1. "Ouvert / fermé" en heure de Paris, d'après les horaires de l'agence.
   2. Carte Google Maps chargée seulement au clic (pas de cookie Google avant le clic).
   3. Avis Google automatiques : remplissez data-google-key (clé API Google Maps, restreinte au domaine du site,
      API "Maps JavaScript" et "Places API (New)" activées) et data-place-id (Place ID de l'agence) sur
      <section id="avis">. Sans ces deux valeurs, les avis écrits dans la page restent affichés. */
(function () {
  'use strict';

  /* 1. Ouvert maintenant ------------------------------------------------------------- */
  // minutes depuis minuit ; 0 = dimanche
  var HORAIRES = { 1: [600, 1200], 2: [600, 1200], 3: [600, 1200], 4: [600, 1200], 5: [600, 1200], 6: [600, 840] };
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function hhmm(m) { var h = Math.floor(m / 60), mn = m % 60; return h + ' h' + (mn ? String(mn).padStart(2, '0') : ''); }
  function ouvert() {
    var p;
    try {
      p = {};
      new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    } catch (e) { return; }
    var jour = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
    var now = (+p.hour % 24) * 60 + +p.minute;
    var t = HORAIRES[jour], txt;
    if (t && now >= t[0] && now < t[1]) txt = 'Ouvert maintenant, jusqu’à ' + hhmm(t[1]);
    else {
      for (var k = 0; k < 8 && !txt; k++) {
        var d = (jour + k) % 7, s = HORAIRES[d];
        if (!s || (k === 0 && now >= s[0])) continue;
        txt = 'Fermé, ouvre ' + (k === 0 ? 'aujourd’hui' : k === 1 ? 'demain' : JOURS[d]) + ' à ' + hhmm(s[0]);
      }
    }
    document.querySelectorAll('[data-ouvert-now], [data-ouvert]').forEach(function (el) { el.textContent = txt; });
  }

  /* 2. Carte au clic ------------------------------------------------------------------ */
  function carte() {
    document.querySelectorAll('[data-map]').forEach(function (box) {
      var btn = box.querySelector('.map__load');
      if (!btn) return;
      btn.addEventListener('click', function () {
        var f = document.createElement('iframe');
        f.src = box.getAttribute('data-map');
        f.title = 'Carte Google Maps : 48 rue Pierre Loti, Bourg-la-Reine';
        f.loading = 'lazy';
        f.referrerPolicy = 'no-referrer-when-downgrade';
        box.innerHTML = '';
        box.appendChild(f);
        f.focus();
      });
    });
  }

  /* 3. Avis Google ------------------------------------------------------------------ */
  function chargerMaps(key) {
    if (window.google && google.maps && google.maps.importLibrary) return Promise.resolve();
    return new Promise(function (ok, ko) {
      window.__amMaps = ok;
      var s = document.createElement('script');
      s.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&v=weekly&loading=async&language=fr&callback=__amMaps';
      s.async = true; s.onerror = ko;
      document.head.appendChild(s);
    });
  }
  function court(nom) {
    var p = String(nom || '').trim().split(/\s+/);
    return p.length > 1 ? p[0] + ' ' + p[p.length - 1].charAt(0) + '.' : p[0] || 'Élève';
  }
  function etoiles(n) { n = Math.round(n || 0); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
  function avis() {
    var sec = document.getElementById('avis');
    if (!sec) return;
    var key = (sec.getAttribute('data-google-key') || '').trim(), id = (sec.getAttribute('data-place-id') || '').trim();
    if (!key || !id) return;
    chargerMaps(key).then(function () { return google.maps.importLibrary('places'); }).then(function (lib) {
      var place = new lib.Place({ id: id, requestedLanguage: 'fr' });
      return place.fetchFields({ fields: ['rating', 'userRatingCount', 'reviews', 'googleMapsURI'] }).then(function () { return place; });
    }).then(function (place) {
      if (place.rating) document.querySelectorAll('[data-avis-note]').forEach(function (el) { el.textContent = place.rating.toFixed(1).replace('.', ',') + '/5'; });
      if (place.userRatingCount) document.querySelectorAll('[data-avis-count]').forEach(function (el) { el.textContent = place.userRatingCount; });
      if (place.googleMapsURI) document.querySelectorAll('[data-avis-all]').forEach(function (el) { el.href = place.googleMapsURI; });
      var liste = (place.reviews || []).filter(function (r) { return r && r.text && (r.rating || 0) >= 4; }).map(function (r) {
        var txt = String(r.text);
        if (txt.length > 280) txt = txt.slice(0, 277).replace(/\s+\S*$/, '') + '…';
        return { nom: court(r.authorAttribution && r.authorAttribution.displayName), note: r.rating, txt: txt };
      });
      var q = sec.querySelector('.quote');
      if (q && liste.length) { var r0 = liste.shift(); q.querySelector('blockquote').textContent = '« ' + r0.txt + ' »'; q.querySelector('figcaption').textContent = r0.nom + ', avis Google'; }
      sec.querySelectorAll('[data-avis-list] .review').forEach(function (c, i) {
        var r = liste[i]; if (!r) return;
        c.querySelector('.review__name').textContent = r.nom;
        var st = c.querySelector('.stars'); st.textContent = etoiles(r.note); st.setAttribute('aria-label', (r.note || 0) + ' étoiles sur 5');
        c.querySelector('p').textContent = '« ' + r.txt + ' »';
      });
    }).catch(function () { /* en cas d'échec, les avis écrits dans la page restent */ });
  }

  function init() { ouvert(); carte(); avis(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
