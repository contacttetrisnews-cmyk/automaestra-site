/* Maestra : envoi AJAX du formulaire de rappel vers /api/contact.
   Affiche un état succès / erreur à la place du bouton sans recharger la page. */
(function () {
  'use strict';
  var form = document.querySelector('form.form[data-rappel]');
  if (!form) return;

  var statut = form.querySelector('[data-form-status]');
  var bouton = form.querySelector('button[type="submit"]');

  function dire(msg, type) {
    if (!statut) return;
    statut.textContent = msg;
    statut.setAttribute('data-type', type);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    dire('', '');

    var donnees = {
      prenom: (form.querySelector('[name="prenom"]') || {}).value || '',
      telephone: (form.querySelector('[name="telephone"]') || {}).value || '',
      formule: (form.querySelector('[name="formule"]') || {}).value || '',
      consentement: (form.querySelector('[name="consentement"]') || {}).checked ? 'oui' : '',
      site: (form.querySelector('[name="site"]') || {}).value || '', // honeypot
    };

    bouton.disabled = true;
    var texteInitial = bouton.textContent;
    bouton.textContent = 'Envoi…';

    fetch('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(donnees),
    })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (res) {
        if (res.s === 200 && res.j && res.j.ok) {
          form.reset();
          dire('Merci ! Nous vous rappelons sous une heure en journée, du mardi au samedi.', 'ok');
          bouton.textContent = 'Envoyé ✓';
          // Event dataLayer (GTM) pour marquer la conversion
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ event: 'form_submit_ok', form_name: 'rappel', formule: donnees.formule });
        } else {
          bouton.disabled = false;
          bouton.textContent = texteInitial;
          if (res.s === 429) {
            dire("Trop d'envois depuis votre réseau. Réessayez dans quelques minutes, ou appelez-nous au 01 86 04 78 33.", 'err');
          } else if (res.s === 400) {
            dire('Vérifiez votre prénom, votre numéro et la case de consentement.', 'err');
          } else {
            dire('L\'envoi a échoué. Écrivez-nous sur WhatsApp ou appelez le 01 86 04 78 33.', 'err');
          }
        }
      })
      .catch(function () {
        bouton.disabled = false;
        bouton.textContent = texteInitial;
        dire('Pas de connexion. Écrivez-nous sur WhatsApp ou appelez le 01 86 04 78 33.', 'err');
      });
  });
})();
