/* Maestra — parcours d'inscription en 6 étapes + écran de résultats.
   Validation étape par étape, barre de progression, envoi via /api/lead. */
(function () {
  'use strict';

  var form = document.querySelector('[data-parcours]');
  if (!form) return;

  var etapes = form.querySelectorAll('.m-step');
  var NB = 6; // 5 questions + résultat
  var courant = 1;

  var barre = document.querySelector('[data-progress-bar]');
  var current = document.querySelector('[data-step-current]');
  var nom = document.querySelector('[data-step-name]');
  var noms = ['Vos coordonnées', 'Votre code', 'Votre NEPH', 'Mois visé', 'Expérience', 'Vos forfaits'];

  // Lit ville / rgpd passés par le hero de l'accueil (sessionStorage), sinon garde les valeurs par défaut
  try {
    var pre = JSON.parse(sessionStorage.getItem('maestra-hero') || 'null');
    if (pre && pre.ville) {
      var vIn = document.getElementById('ville');
      if (vIn) vIn.value = pre.ville;
      var nAff = document.querySelector('[data-ville-nom]');
      if (nAff) nAff.textContent = pre.ville;
    }
  } catch (e) {}

  // Remplit le select "mois visé" avec les 12 prochains mois
  (function moisCible() {
    var sel = document.getElementById('mois-cible');
    if (!sel) return;
    var m = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    var now = new Date();
    for (var i = 1; i <= 12; i++) {
      var d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      var opt = document.createElement('option');
      var label = m[d.getMonth()] + ' ' + d.getFullYear();
      opt.value = label;
      opt.textContent = label;
      sel.appendChild(opt);
    }
  })();

  function afficherEtape(n) {
    etapes.forEach(function (el) { el.classList.remove('is-active'); });
    var cible = form.querySelector('.m-step[data-step="' + n + '"]');
    if (cible) cible.classList.add('is-active');
    courant = n;
    if (current) current.textContent = n;
    if (nom) nom.textContent = noms[n - 1] || '';
    if (barre) barre.style.width = ((n / NB) * 100) + '%';
    // Focus sur le premier champ interactif
    var first = cible && cible.querySelector('input:not([type=hidden]), select, textarea, button[data-next], button[data-submit]');
    if (first && first.focus) setTimeout(function () { first.focus(); }, 60);
    // Scroll en haut
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function valider(n) {
    var etape = form.querySelector('.m-step[data-step="' + n + '"]');
    if (!etape) return true;
    var champs = etape.querySelectorAll('input[required], select[required], textarea[required]');
    for (var i = 0; i < champs.length; i++) {
      var c = champs[i];
      if (c.type === 'radio') {
        var group = etape.querySelectorAll('input[type=radio][name="' + c.name + '"]');
        var ok = false;
        for (var j = 0; j < group.length; j++) if (group[j].checked) { ok = true; break; }
        if (!ok) { secouer(etape); c.focus(); return false; }
      } else if (c.type === 'checkbox') {
        if (!c.checked) { secouer(etape); c.focus(); return false; }
      } else {
        if (!c.value || !c.value.trim()) { secouer(etape); c.focus(); return false; }
      }
    }
    return true;
  }

  function secouer(el) {
    el.classList.remove('is-shake');
    void el.offsetWidth; // reflow
    el.classList.add('is-shake');
  }

  // Collecte toutes les valeurs du formulaire
  function recolter() {
    var d = {};
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') { if (el.checked) d[el.name] = el.value || 'on'; }
      else if (el.type === 'radio') { if (el.checked) d[el.name] = el.value; }
      else { d[el.name] = el.value; }
    });
    return d;
  }

  // Envoi "prospect commencé" après l'étape 1, une seule fois
  function envoyerPartiel() {
    try { if (sessionStorage.getItem('maestra-partiel-envoye') === 'oui') return; } catch (e) {}
    var d = recolter();
    d.etape = 'partiel';

    // Pixel de conversion déclenché au premier Suivant validé : GA4 "generate_lead"
    // + event générique pour Meta Pixel / Google Ads / autres tags via GTM
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'generate_lead',
      form_name: 'inscription',
      form_step: 'partiel',
      lead_type: 'prospect_commence',
      value: 0,
      currency: 'EUR',
      source: d.source || '',
      ville: d.ville || '',
    });
    // Meta Pixel (si chargé via GTM) : event "Lead"
    if (typeof window.fbq === 'function') {
      try { window.fbq('track', 'Lead', { content_name: 'preinscription', value: 0, currency: 'EUR' }); } catch (e3) {}
    }

    fetch('/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(d),
      keepalive: true,
    }).then(function () {
      try { sessionStorage.setItem('maestra-partiel-envoye', 'oui'); } catch (e2) {}
    }).catch(function () { /* silencieux côté client */ });
  }

  // Suivant
  form.addEventListener('click', function (e) {
    var suiv = e.target.closest && e.target.closest('[data-next]');
    if (suiv) {
      if (!valider(courant)) return;
      var ancien = courant;
      afficherEtape(Math.min(courant + 1, NB));
      // Après l'étape 1 validée : capture précoce des coordonnées
      if (ancien === 1) envoyerPartiel();
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'parcours_step', step: ancien });
      return;
    }
    var prec = e.target.closest && e.target.closest('[data-prev]');
    if (prec) {
      afficherEtape(Math.max(courant - 1, 1));
      return;
    }
  });

  // Soumission (étape 6)
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!valider(5)) return;

    var statut = form.querySelector('[data-form-status]');
    var bouton = form.querySelector('[data-submit]');
    if (statut) { statut.textContent = ''; statut.setAttribute('data-type', ''); }
    if (bouton) { bouton.disabled = true; var texteOrig = bouton.textContent; bouton.textContent = 'Envoi…'; }

    var donnees = recolter();
    donnees.etape = 'complet';

    fetch('/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(donnees),
    })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (res) {
        if (res.s === 200 && res.j && res.j.ok) {
          // Affiche les résultats
          var pr = document.querySelector('[data-result-prenom]');
          if (pr) pr.textContent = donnees.prenom || '';
          afficherEtape(6);
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({
            event: 'parcours_complet',
            form_name: 'inscription',
            source: donnees.source || '',
            ville: donnees.ville || '',
            code: donnees.code || '',
            neph: donnees.neph || '',
            mois_cible: donnees.mois_cible || '',
            experience: donnees.experience || '',
          });
        } else {
          if (bouton) { bouton.disabled = false; bouton.textContent = texteOrig; }
          if (statut) {
            statut.setAttribute('data-type', 'err');
            if (res.s === 429) {
              statut.textContent = "Trop d'envois. Réessayez dans quelques minutes, ou appelez-nous au 01 86 04 78 33.";
            } else if (res.s === 400) {
              statut.textContent = 'Un champ est manquant. Vérifiez vos réponses.';
            } else {
              statut.textContent = "L'envoi a échoué. Écrivez-nous sur WhatsApp au 07 59 66 52 12.";
            }
          }
        }
      })
      .catch(function () {
        if (bouton) { bouton.disabled = false; bouton.textContent = texteOrig; }
        if (statut) { statut.setAttribute('data-type', 'err'); statut.textContent = "Pas de connexion. Écrivez-nous sur WhatsApp au 07 59 66 52 12."; }
      });
  });

  // Entrée dans un champ → Suivant au lieu de submit par défaut
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'TEXTAREA') return;
    if (courant < 5) {
      e.preventDefault();
      if (!valider(courant)) return;
      var ancien = courant;
      afficherEtape(courant + 1);
      // Capture précoce aussi via Entrée, pas seulement via clic sur Suivant
      if (ancien === 1) envoyerPartiel();
    }
  });

  // Init
  afficherEtape(1);
})();
