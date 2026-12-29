(function () {
  'use strict';
  function init() {
    var nav = document.querySelector('.m-nav');
    if (!nav) return;
    var burger = nav.querySelector('.m-nav__burger');
    var links = nav.querySelector('.m-nav__links');
    if (!burger || !links) return;

    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-controls', 'primary-nav');
    if (!links.id) links.id = 'primary-nav';

    function setOpen(open) {
      nav.classList.toggle('m-nav--open', open);
      document.body.classList.toggle('m-nav-locked', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    }

    burger.addEventListener('click', function (e) {
      e.preventDefault();
      setOpen(!nav.classList.contains('m-nav--open'));
    });

    links.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (a) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('m-nav--open')) setOpen(false);
    });

    var mq = window.matchMedia('(min-width: 880px)');
    var onChange = function (ev) { if (ev.matches) setOpen(false); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
