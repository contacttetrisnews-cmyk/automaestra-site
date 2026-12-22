/* Maestra : consentement aux cookies — Microsoft Clarity + Google Tag Manager.
   Rien n'est chargé tant que l'élève n'a pas cliqué « Accepter ».
   Le choix est gardé 6 mois, puis redemandé.
   Tout élément [data-cookies] rouvre le bandeau pour changer d'avis. */
(function () {
  'use strict';
  var ID = 'zut8m1evx5', GTM_ID = 'GTM-5ZQG3WMV', CLE = 'am-cookies', DUREE = 182 * 864e5, memoire = null, charge = false, chargeGtm = false;

  function lire() {
    try {
      var c = JSON.parse(localStorage.getItem(CLE));
      if (c && Date.now() - c.t < DUREE) return c.v;
    } catch (e) {}
    return memoire;
  }
  function ecrire(v) {
    memoire = v;
    try { localStorage.setItem(CLE, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {}
  }

  function clarity() {
    if (charge) return;
    charge = true;
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', ID);
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
  }
  function gtm() {
    if (chargeGtm) return;
    chargeGtm = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(s);
    var n = document.createElement('noscript');
    var i = document.createElement('iframe');
    i.src = 'https://www.googletagmanager.com/ns.html?id=' + GTM_ID;
    i.height = '0'; i.width = '0';
    i.style.display = 'none'; i.style.visibility = 'hidden';
    n.appendChild(i);
    document.body.insertBefore(n, document.body.firstChild);
  }
  function effacer() {
    var h = location.hostname.split('.');
    ['_clck', '_clsk', '_ga', '_gid', '_gat'].forEach(function (n) {
      var fin = n + '=; Max-Age=0; path=/';
      document.cookie = fin;
      for (var i = 0; i < h.length - 1; i++) document.cookie = fin + '; domain=.' + h.slice(i).join('.');
    });
    // _ga_* cookies (GA4 session/client) ont un suffixe variable
    document.cookie.split(';').forEach(function (c) {
      var k = c.split('=')[0].trim();
      if (/^_ga_/.test(k)) {
        var fin = k + '=; Max-Age=0; path=/';
        document.cookie = fin;
        for (var i = 0; i < h.length - 1; i++) document.cookie = fin + '; domain=.' + h.slice(i).join('.');
      }
    });
  }

  function fermer() { var b = document.getElementById('cookies-bandeau'); if (b) b.remove(); }
  function choisir(v) {
    ecrire(v);
    fermer();
    if (v === 'oui') { clarity(); gtm(); return; }
    if (charge) window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    effacer();
    if (charge || chargeGtm) location.reload(); // arrête l'enregistrement en cours
  }
  function ouvrir(focus) {
    fermer();
    var b = document.createElement('section');
    b.id = 'cookies-bandeau';
    b.setAttribute('aria-label', 'Cookies');
    b.innerHTML = '<p>Avec votre accord, Microsoft Clarity et Google Tag Manager (Analytics) mesurent l’utilisation du site (clics, défilement, pages vues) pour l’améliorer. <a href="confidentialite.html#cookies">En savoir plus</a></p>' +
      '<div><button type="button" data-v="non">Refuser</button><button type="button" data-v="oui">Accepter</button></div>';
    b.addEventListener('click', function (e) {
      var v = e.target.getAttribute('data-v');
      if (v) choisir(v);
    });
    document.body.appendChild(b);
    if (focus) b.querySelector('button').focus();
  }

  var css = document.createElement('style');
  css.textContent =
    '#cookies-bandeau{position:fixed;left:24px;bottom:24px;z-index:60;width:min(420px,calc(100vw - 32px));padding:20px;border-radius:12px;background:#141414;color:#f5f2ea;font:400 15px/1.5 "Onest",system-ui,sans-serif;box-shadow:0 12px 40px rgb(0 0 0/.28);border:1px solid #3a3833}' +
    '#cookies-bandeau p{margin:0 0 16px}#cookies-bandeau a{color:#d9bd71;text-decoration:underline;text-underline-offset:3px}' +
    '#cookies-bandeau div{display:grid;grid-template-columns:1fr 1fr;gap:12px}' +
    '#cookies-bandeau button{height:44px;border:0;border-radius:8px;background:#f5f2ea;color:#141414;font:500 15px/1 "Onest",system-ui,sans-serif;cursor:pointer}' +
    '#cookies-bandeau button:hover{background:#d9bd71}#cookies-bandeau :focus-visible{outline:2px solid #d9bd71;outline-offset:2px}' +
    '@media(max-width:767px){#cookies-bandeau{left:16px;bottom:16px;padding:16px;font-size:14px}body:has(.contactbar) #cookies-bandeau{bottom:calc(84px + env(safe-area-inset-bottom))}}';
  document.head.appendChild(css);

  document.addEventListener('click', function (e) {
    var l = e.target.closest && e.target.closest('[data-cookies]');
    if (l) { e.preventDefault(); ouvrir(true); }
  });
  var choix = lire();
  if (choix === 'oui') { clarity(); gtm(); }
  else if (choix !== 'non') ouvrir(false);
})();
