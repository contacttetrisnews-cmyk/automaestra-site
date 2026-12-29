(function () {
  'use strict';

  function init() {
    var nav = document.querySelector('.m-nav');
    if (!nav) return;
    var burger = nav.querySelector('.m-nav__burger');
    var links = nav.querySelector('.m-nav__links');
    var cta = nav.querySelector('.m-nav__cta');
    if (!burger || !links) return;

    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-controls', 'primary-nav');
    if (!links.id) links.id = 'primary-nav';

    var ctaParent = cta ? cta.parentNode : null;
    var ctaNext = cta ? cta.nextSibling : null;
    var ctaOriginalStyle = cta ? cta.getAttribute('style') || '' : '';

    function isMobile() {
      return window.matchMedia('(max-width: 879px)').matches;
    }

    function moveCtaIntoMenu() {
      if (!cta) return;
      links.appendChild(cta);
      cta.style.cssText = [
        'display: flex',
        'position: static',
        'margin-top: auto',
        'margin-bottom: 16px',
        'padding: 18px 24px',
        'justify-content: center',
        'align-items: center',
        'background: #C8923B',
        'color: #0D1110',
        'border-radius: 999px',
        'font-family: "Onest", sans-serif',
        'font-size: 16px',
        'font-weight: 500',
        'text-decoration: none',
        'width: auto',
        'height: 56px',
        'box-shadow: 0 8px 24px rgba(0,0,0,0.3)',
        'top: auto',
        'left: auto',
        'right: auto',
        'bottom: auto',
        'transform: none'
      ].join(';');
    }

    function restoreCta() {
      if (!cta) return;
      if (ctaParent) {
        if (ctaNext && ctaNext.parentNode === ctaParent) {
          ctaParent.insertBefore(cta, ctaNext);
        } else {
          ctaParent.appendChild(cta);
        }
      }
      if (ctaOriginalStyle) {
        cta.setAttribute('style', ctaOriginalStyle);
      } else {
        cta.removeAttribute('style');
      }
    }

    function setOpen(open) {
      if (open && isMobile()) {
        moveCtaIntoMenu();
      } else {
        restoreCta();
      }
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
      if (a && a !== cta) setOpen(false);
      if (a === cta) setOpen(false);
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
