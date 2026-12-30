/* deletework — site v1. Minimal vanilla JS: menu, GA4 events, booking embed, backup form. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.remove('no-js');

  function isPlaceholder(v) { return typeof v !== 'string' || v.trim() === '' || v.indexOf('[') === 0; }
  function track(name, params) {
    if (typeof window.gtag === 'function') {
      try { window.gtag('event', name, params || {}); } catch (e) { /* ignore */ }
    }
  }

  /* Mobile menu */
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      nav.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', function () { setOpen(toggle.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setOpen(false); } });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { setOpen(false); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 820) { setOpen(false); } });
  }

  /* CTA click tracking: every "deletework Now" button carries data-cta */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-cta]');
    if (!a) { return; }
    track('cta_click', {
      cta_text: (a.textContent || '').replace(/\s+/g, ' ').trim(),
      cta_location: a.getAttribute('data-cta'),
      page_path: window.location.pathname,
      link_url: a.getAttribute('href') || ''
    });
  });

  /* Booking: Calendly is inlined on /book. Do not replace an official widget with a raw iframe.
     If a booking URL is present and no widget exists, fall back to an iframe. Direct link falls back to mailto while still a placeholder. */
  var slot = document.querySelector('[data-booking-embed]');
  var direct = document.querySelector('[data-booking-direct]');
  var bookingUrl = slot ? slot.getAttribute('data-booking-embed') : '';
  var hasOfficialWidget = !!(slot && slot.querySelector('.calendly-inline-widget'));
  if (slot && !hasOfficialWidget && !isPlaceholder(bookingUrl)) {
    var frame = document.createElement('iframe');
    frame.src = bookingUrl;
    frame.title = 'Book a 20-minute intro call';
    frame.loading = 'lazy';
    slot.innerHTML = '';
    slot.appendChild(frame);
    slot.classList.add('is-live');
  }
  if (direct && isPlaceholder(direct.getAttribute('href'))) {
    direct.setAttribute('href', 'mailto:start@deletework.com?subject=' + encodeURIComponent('Intro call'));
  }


  /* Calendly data-resize sets the widget height from a page_height message.
     On a wide parent it sometimes reports the short 2-column height (~662px)
     while still painting the stacked month grid, which clips the dates.
     Raise those short reports; trust taller ones (mobile ~1035px, or the
     time-slot picker growing past the initial fallback). */
  var CALENDLY_HEIGHT_FLOOR = 1100;
  window.addEventListener('message', function (e) {
    if (!e.data || e.data.event !== 'calendly.page_height') { return; }
    var widget = document.querySelector('.calendly-inline-widget');
    if (!widget) { return; }
    var reported = parseInt((e.data.payload && e.data.payload.height) || '0', 10);
    if (!reported) { return; }
    var next = reported < 900 ? Math.max(reported, CALENDLY_HEIGHT_FLOOR) : reported;
    requestAnimationFrame(function () { widget.style.height = next + 'px'; });
  });

  /* Backup form */
  var form = document.querySelector('[data-book-form]');
  if (form) {
    var status = form.querySelector('.form-status');
    var submit = form.querySelector('button[type="submit"]');
    var show = function (msg) { status.textContent = msg; status.hidden = false; status.focus(); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (typeof form.reportValidity === 'function' && !form.reportValidity()) { return; }
      var data = new FormData(form);
      if (data.get('website')) { return; } /* honeypot */
      track('book_form_submit', { page_path: window.location.pathname, team_size: data.get('team_size') || '' });
      var endpoint = form.getAttribute('action');
      if (isPlaceholder(endpoint)) {
        var body = 'Name: ' + (data.get('name') || '') + '\nEmail: ' + (data.get('email') || '') +
          '\nCompany: ' + (data.get('company') || '') + '\nTeam size: ' + (data.get('team_size') || '') +
          '\nTools and systems: ' + (data.get('tools') || '');
        var mailto = 'mailto:start@deletework.com?subject=' + encodeURIComponent('Start deletework') + '&body=' + encodeURIComponent(body);
        status.innerHTML = '';
        status.appendChild(document.createTextNode('The form is not connected yet. Your details are ready to send by email: '));
        var link = document.createElement('a');
        link.href = mailto; link.textContent = 'email start@deletework.com'; link.className = 'link';
        status.appendChild(link);
        status.appendChild(document.createTextNode('.'));
        status.hidden = false; status.focus();
        return;
      }
      submit.disabled = true;
      var original = submit.innerHTML;
      submit.textContent = 'Sending';
      var params = new URLSearchParams();
      data.forEach(function (v, k) { params.append(k, v); });
      params.append('page', window.DWTracking ? window.DWTracking.withUtm(window.location.href) : window.location.href);
      fetch(endpoint, { method: 'POST', mode: 'no-cors', body: params })
        .then(function () {
          form.reset();
          show('Received. We will be in touch to set up your intro call.');
        })
        .catch(function () {
          show('That did not go through. Email start@deletework.com and we will set up the call.');
        })
        .then(function () { submit.disabled = false; submit.innerHTML = original; });
    });
  }
})();
