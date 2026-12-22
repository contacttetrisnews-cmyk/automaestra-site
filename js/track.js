/* Maestra : pousse les événements de contact dans window.dataLayer.
   Pas de cookie, pas de requête réseau : les events restent en mémoire
   et ne partent chez Google que si GTM a été chargé après "Accepter".
   Événements émis :
     - call_click      { contact_method: "phone",    contact_value, link_location }
     - whatsapp_click  { contact_method: "whatsapp", contact_value, link_location }
     - email_click     { contact_method: "email",    contact_value, link_location }
     - form_submit     { form_name: "rappel",        formule }
   link_location = la section où se trouve le lien (hero, forfait, questions, contactbar, rappel, footer…) */
(function () {
  'use strict';
  window.dataLayer = window.dataLayer || [];

  function section(el) {
    var cur = el;
    while (cur && cur !== document.body) {
      if (cur.id) return cur.id;
      if (cur.classList && cur.classList.contains('contactbar')) return 'contactbar';
      if (cur.classList && cur.classList.contains('footer-end')) return 'footer';
      cur = cur.parentElement;
    }
    return 'autre';
  }

  function push(event, extra) {
    var payload = { event: event };
    for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) payload[k] = extra[k];
    window.dataLayer.push(payload);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var loc = section(a);

    if (href.indexOf('tel:') === 0) {
      push('call_click', {
        contact_method: 'phone',
        contact_value: href.slice(4),
        link_location: loc
      });
    } else if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)/i.test(href)) {
      var m = href.match(/wa\.me\/(\d+)/) || href.match(/phone=(\d+)/);
      push('whatsapp_click', {
        contact_method: 'whatsapp',
        contact_value: m ? m[1] : '',
        link_location: loc
      });
    } else if (href.indexOf('mailto:') === 0) {
      push('email_click', {
        contact_method: 'email',
        contact_value: href.slice(7).split('?')[0],
        link_location: loc
      });
    }
  }, true);

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var formule = (form.querySelector('[name="formule"]') || {}).value || '';
    push('form_submit', {
      form_name: 'rappel',
      formule: formule
    });
  }, true);
})();
